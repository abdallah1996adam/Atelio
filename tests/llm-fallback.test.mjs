import test, { afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  generate,
  isFreeOpenRouterModel,
  LLMFatalError,
  LLMUnavailableError,
  MODEL_CHAINS,
  parseGeneratedApp,
  UNAVAILABLE_MESSAGE,
} from "../lib/generate.ts";

const validApp = {
  assistantMessage: "Built a counter app.",
  title: "Counter App",
  files: {
    "/App.js": {
      code: "export default function App(){ return <div>Hello</div>; }",
    },
  },
  dependencies: {},
};

const ENV_KEYS = [
  "GEMINI_API_KEY",
  "OPENROUTER_API_KEY",
  "GROQ_API_KEY",
  "ENABLE_GEMINI",
];

let savedEnv = {};

beforeEach(() => {
  savedEnv = {};
  for (const key of ENV_KEYS) savedEnv[key] = process.env[key];
  process.env.GEMINI_API_KEY = "test-gemini-key";
  process.env.OPENROUTER_API_KEY = "test-openrouter-key";
  process.env.GROQ_API_KEY = "test-groq-key";
  process.env.ENABLE_GEMINI = "true";
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
});

function makeInput(overrides = {}) {
  return {
    system:
      "Return JSON only with assistantMessage, files and dependencies. JSON.",
    messages: [{ role: "user", content: "Build a counter app" }],
    chain: "text",
    sleep: async () => {},
    ...overrides,
  };
}

function makeFetch(handler) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const entry = {
      url: String(url),
      method: init.method,
      headers: init.headers,
      body:
        typeof init.body === "string" ? JSON.parse(init.body) : init.body,
      signal: init.signal,
    };
    calls.push(entry);
    return await handler(entry, calls.length);
  };
  return { fetchImpl, calls };
}

function geminiResponse(
  text,
  { finishReason = "STOP", thoughts = [], status = 200 } = {},
) {
  const payload = {
    candidates: [
      {
        content: {
          parts: [
            ...thoughts.map((thought) => ({ text: thought, thought: true })),
            { text },
          ],
        },
        finishReason,
      },
    ],
  };
  return new Response(`data: ${JSON.stringify(payload)}\n\n`, {
    status,
    headers: { "Content-Type": "text/event-stream" },
  });
}

function openAiResponse(content, { finishReason = "stop", raw } = {}) {
  const body =
    raw ??
    JSON.stringify({
      choices: [{ finish_reason: finishReason, message: { content } }],
    });
  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

test("Gemini 503 retries once then falls through to the next model", async () => {
  const { fetchImpl, calls } = makeFetch(({ url }) => {
    if (url.includes("gemini-helium")) {
      return new Response(
        JSON.stringify({ error: { code: 503, message: "unavailable" } }),
        { status: 503 },
      );
    }
    if (url.includes("gemini-3.5-flash-lite")) {
      return geminiResponse(JSON.stringify(validApp));
    }
    throw new Error(`unexpected call: ${url}`);
  });

  const sleeps = [];
  const result = await generate(
    makeInput({
      fetchImpl,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    }),
  );

  assert.equal(result.provider, "gemini");
  assert.equal(result.model, "gemini-3.5-flash-lite");
  assert.equal(result.app.title, "Counter App");
  assert.equal(
    calls.filter((call) => call.url.includes("gemini-helium")).length,
    2,
  );
  assert.equal(
    calls.filter((call) => call.url.includes("gemini-3.5-flash-lite")).length,
    1,
  );
  assert.equal(sleeps.length, 1);
  assert.ok(sleeps[0] >= 1000 && sleeps[0] <= 2000);
});

test("OpenRouter 5xx moves to the next model without retrying", async () => {
  process.env.ENABLE_GEMINI = "false";

  const { fetchImpl, calls } = makeFetch(({ url }) => {
    if (url.includes("openrouter.ai")) {
      const body = JSON.stringify({ error: { message: "upstream 502" } });
      if (calls.length === 1) return new Response(body, { status: 502 });
      return openAiResponse(JSON.stringify(validApp));
    }
    throw new Error(`unexpected call: ${url}`);
  });

  const result = await generate(makeInput({ fetchImpl }));
  assert.equal(result.provider, "openrouter");
  assert.equal(result.model, "particle-ai/particle-1:free");
  assert.equal(calls.length, 2);
  assert.equal(calls[0].body.model, "z-ai/glm-5.3:free");
  assert.deepEqual(calls[0].body.reasoning, { effort: "low" });
  assert.equal(calls[1].body.model, "particle-ai/particle-1:free");
});

test("screenshot requests use the vision chain and never call gpt-oss-120b", async () => {
  const { fetchImpl, calls } = makeFetch(({ url }) => {
    if (url.includes("api.groq.com")) {
      throw new Error("Groq must never receive a screenshot request");
    }
    if (url.includes("openrouter.ai")) {
      return openAiResponse(JSON.stringify(validApp));
    }
    if (url.includes("generativelanguage.googleapis.com")) {
      return new Response("quota", { status: 429 });
    }
    throw new Error(`unexpected call: ${url}`);
  });

  const result = await generate(
    makeInput({
      // Even if text chain is requested, an image must force the image chain.
      chain: "text",
      messages: [
        {
          role: "user",
          content: "Build this screenshot",
          images: [{ mimeType: "image/png", data: "AAAA" }],
        },
      ],
      fetchImpl,
    }),
  );

  assert.equal(result.provider, "openrouter");
  assert.equal(result.model, "nvidia/nemotron-3.5-super-vl:free");
  assert.ok(calls.every((call) => !call.url.includes("api.groq.com")));

  const openRouterCall = calls.find((call) =>
    call.url.includes("openrouter.ai"),
  );
  assert.ok(openRouterCall);
  const userMessage = openRouterCall.body.messages.find(
    (message) => message.role === "user",
  );
  assert.ok(Array.isArray(userMessage.content));
  const imagePart = userMessage.content.find(
    (part) => part.type === "image_url",
  );
  assert.equal(imagePart.image_url.url, "data:image/png;base64,AAAA");
});

test("screenshot request fails instead of falling back to text-only Groq", async () => {
  delete process.env.GEMINI_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  process.env.GROQ_API_KEY = "test-groq-key";

  const { fetchImpl, calls } = makeFetch(() => {
    throw new Error("no provider should be called");
  });

  await assert.rejects(
    generate(
      makeInput({
        chain: "edit",
        messages: [
          {
            role: "user",
            content: "Fix the screenshot layout",
            images: [{ mimeType: "image/png", data: "AAAA" }],
          },
        ],
        fetchImpl,
      }),
    ),
    (err) => err instanceof LLMUnavailableError && err.status === 503,
  );
  assert.equal(calls.length, 0);
});

test("a 401 stops immediately with a clear server log", async () => {
  const { fetchImpl, calls } = makeFetch(
    () => new Response("bad api key", { status: 401 }),
  );
  const logs = [];
  const originalError = console.error;
  console.error = (...args) => {
    logs.push(args.join(" "));
  };

  try {
    await assert.rejects(
      generate(makeInput({ fetchImpl })),
      (err) => err instanceof LLMFatalError && err.status === 401,
    );
  } finally {
    console.error = originalError;
  }

  assert.equal(calls.length, 1);
  const output = logs.join("\n");
  assert.match(output, /fatal gemini\/gemini-helium error \(HTTP 401\)/);
  assert.match(output, /GEMINI_API_KEY/);
});

test("invalid JSON from one model moves to the next", async () => {
  const { fetchImpl, calls } = makeFetch(({ url }) => {
    if (url.includes("gemini-helium")) return geminiResponse("not json at all");
    if (url.includes("gemini-3.5-flash-lite")) {
      return geminiResponse(JSON.stringify(validApp));
    }
    throw new Error(`unexpected call: ${url}`);
  });

  const result = await generate(makeInput({ fetchImpl }));
  assert.equal(result.model, "gemini-3.5-flash-lite");
  assert.equal(
    calls.filter((call) => call.url.includes("gemini-helium")).length,
    1,
  );
  assert.equal(
    calls.filter((call) => call.url.includes("gemini-3.5-flash-lite")).length,
    1,
  );
});

test("cut-off output (finish_reason=length) moves to the next model", async () => {
  const { fetchImpl, calls } = makeFetch(({ url }) => {
    if (url.includes("gemini-helium")) {
      return geminiResponse(JSON.stringify(validApp), {
        finishReason: "MAX_TOKENS",
      });
    }
    if (url.includes("gemini-3.5-flash-lite")) {
      return geminiResponse(JSON.stringify(validApp));
    }
    throw new Error(`unexpected call: ${url}`);
  });

  const result = await generate(makeInput({ fetchImpl }));
  assert.equal(result.model, "gemini-3.5-flash-lite");
  assert.equal(
    calls.filter((call) => call.url.includes("gemini-helium")).length,
    1,
  );
});

test("ENABLE_GEMINI=false makes no Gemini calls", async () => {
  process.env.ENABLE_GEMINI = "false";

  const { fetchImpl, calls } = makeFetch(({ url }) => {
    assert.ok(
      !url.includes("generativelanguage.googleapis.com"),
      `unexpected Gemini call: ${url}`,
    );
    if (url.includes("openrouter.ai")) {
      return openAiResponse(JSON.stringify(validApp));
    }
    throw new Error(`unexpected call: ${url}`);
  });

  const result = await generate(makeInput({ fetchImpl }));
  assert.equal(result.provider, "openrouter");
  assert.equal(result.model, "z-ai/glm-5.3:free");
  assert.equal(calls.length, 1);
  assert.ok(
    calls.every(
      (call) => !call.url.includes("generativelanguage.googleapis.com"),
    ),
  );
});

test("OpenRouter 200 responses with error or no choices are failures", async () => {
  process.env.ENABLE_GEMINI = "false";

  const { fetchImpl, calls } = makeFetch(({ url }, callNumber) => {
    if (url.includes("openrouter.ai")) {
      if (callNumber === 1) {
        return new Response(
          JSON.stringify({ error: { message: "bad upstream" } }),
          { status: 200 },
        );
      }
      if (callNumber === 2) {
        return new Response(JSON.stringify({ choices: [] }), { status: 200 });
      }
    }
    if (url.includes("api.groq.com")) {
      return openAiResponse(JSON.stringify(validApp));
    }
    throw new Error(`unexpected call: ${url}`);
  });

  const result = await generate(makeInput({ fetchImpl }));
  assert.equal(result.provider, "groq");
  assert.equal(result.model, "openai/gpt-oss-120b");
  assert.equal(calls.length, 3);
});

test("timeout/network errors move to the next model without retrying", async () => {
  const { fetchImpl, calls } = makeFetch(({ url, signal }) => {
    if (url.includes("gemini-helium")) {
      return new Promise((_, reject) => {
        signal.addEventListener("abort", () => {
          reject(signal.reason ?? new Error("aborted"));
        });
      });
    }
    if (url.includes("gemini-3.5-flash-lite")) {
      return geminiResponse(JSON.stringify(validApp));
    }
    throw new Error(`unexpected call: ${url}`);
  });

  let slept = false;
  const result = await generate(
    makeInput({
      fetchImpl,
      requestTimeoutMs: 20,
      sleep: async () => {
        slept = true;
      },
    }),
  );

  assert.equal(result.model, "gemini-3.5-flash-lite");
  assert.equal(slept, false);
  assert.equal(
    calls.filter((call) => call.url.includes("gemini-helium")).length,
    1,
  );
});

test("all providers failing throws a friendly 503 error without raw provider JSON", async () => {
  process.env.ENABLE_GEMINI = "false";

  const { fetchImpl, calls } = makeFetch(({ url }) => {
    if (url.includes("openrouter.ai")) {
      return new Response(
        JSON.stringify({ error: { message: "upstream exploded secret" } }),
        { status: 502 },
      );
    }
    if (url.includes("api.groq.com")) {
      return new Response("rate limited", { status: 429 });
    }
    throw new Error(`unexpected call: ${url}`);
  });

  await assert.rejects(
    generate(makeInput({ fetchImpl })),
    (err) =>
      err instanceof LLMUnavailableError &&
      err.status === 503 &&
      err.message === UNAVAILABLE_MESSAGE &&
      !err.message.includes("exploded"),
  );
  assert.equal(calls.length, 3);
});

test("markdown fences and invalid JSON escapes are repaired", () => {
  const fenced = `\`\`\`json
{
  "assistantMessage": "Done",
  "files": { "/App.js": { "code": "const re = /\\s+/;" } },
  "dependencies": {}
}
\`\`\``;
  const app = parseGeneratedApp(fenced);
  assert.ok(app);
  assert.equal(app.files["/App.js"].code, "const re = /\\s+/;");
});

test("chains match the documented order", () => {
  assert.deepEqual(
    MODEL_CHAINS.text.map((spec) => spec.model),
    [
      "gemini-helium",
      "gemini-3.5-flash-lite",
      "z-ai/glm-5.3:free",
      "particle-ai/particle-1:free",
      "openai/gpt-oss-120b",
    ],
  );
  assert.deepEqual(
    MODEL_CHAINS.image.map((spec) => spec.model),
    [
      "gemini-helium",
      "gemini-3.5-flash-lite",
      "nvidia/nemotron-3.5-super-vl:free",
      "google/gemma-4-26b-a4b-it:free",
    ],
  );
  assert.deepEqual(
    MODEL_CHAINS.edit.map((spec) => spec.model),
    [
      "openai/gpt-oss-120b",
      "gemini-3.5-flash-lite",
      "particle-ai/particle-1:free",
    ],
  );
});

test("404 logs a warning and moves to the next model", async () => {
  const { fetchImpl, calls } = makeFetch(({ url }) => {
    if (url.includes("gemini-helium")) {
      return new Response("model not found", { status: 404 });
    }
    if (url.includes("gemini-3.5-flash-lite")) {
      return geminiResponse(JSON.stringify(validApp));
    }
    throw new Error(`unexpected call: ${url}`);
  });

  const logs = [];
  const originalWarn = console.warn;
  console.warn = (...args) => logs.push(args.join(" "));
  try {
    const result = await generate(makeInput({ fetchImpl }));
    assert.equal(result.model, "gemini-3.5-flash-lite");
  } finally {
    console.warn = originalWarn;
  }
  assert.equal(calls.length, 2);
  assert.match(logs.join("\n"), /404/);
  assert.match(logs.join("\n"), /gemini-helium/);
});

test("partial stream output from a failed model is discarded", async () => {
  const { fetchImpl } = makeFetch(({ url }) => {
    if (url.includes("gemini-helium")) {
      // First chunk has valid text, then the stream fails.
      const encoder = new TextEncoder();
      const body = new ReadableStream({
        start(controller) {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                candidates: [
                  { content: { parts: [{ text: '{"files":' }] } },
                ],
              })}\n\n`,
            ),
          );
          controller.error(new Error("socket closed"));
        },
      });
      return new Response(body, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      });
    }
    if (url.includes("gemini-3.5-flash-lite")) {
      return geminiResponse(JSON.stringify(validApp));
    }
    throw new Error(`unexpected call: ${url}`);
  });

  const result = await generate(makeInput({ fetchImpl }));
  assert.equal(result.model, "gemini-3.5-flash-lite");
  assert.deepEqual(result.app, validApp);
  assert.equal(result.app.assistantMessage, "Built a counter app.");
});

test("all OpenRouter chain entries are free models", () => {
  for (const chain of Object.values(MODEL_CHAINS)) {
    for (const spec of chain) {
      if (spec.provider === "openrouter") {
        assert.ok(
          isFreeOpenRouterModel(spec.model),
          `${spec.model} must end in :free`,
        );
      }
    }
  }
  assert.equal(isFreeOpenRouterModel("z-ai/glm-5.3:free"), true);
  assert.equal(isFreeOpenRouterModel("z-ai/glm-5.3"), false);
});
