// lib/generate.ts (server only: never import this from a client component)
// Three-provider LLM fallback: Gemini, OpenRouter and Groq.
// Everything here must stay on free models / free tiers.

export type ProviderName = "gemini" | "openrouter" | "groq";
export type ChainName = "text" | "image" | "edit";

export type ModelSpec = {
  provider: ProviderName;
  model: string;
  supportsImages: boolean;
};

export type ImageInput = {
  mimeType: string;
  data: string; // base64, no "data:" prefix
};

export type GenerateMessage = {
  role: "user" | "assistant";
  content: string;
  images?: ImageInput[];
};

export type GeneratedApp = {
  assistantMessage: string;
  title?: string;
  files: Record<string, { code: string }>;
  dependencies: Record<string, string>;
};

export type GenerateInput = {
  system: string; // must mention "JSON", which Groq's JSON mode requires
  messages: GenerateMessage[];
  chain?: ChainName;
  onThought?: (text: string) => void;
  onWriting?: () => void;
  onStatus?: (message: string) => void;
  signal?: AbortSignal;
  // Dependency injection for tests.
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  requestTimeoutMs?: number;
  totalTimeoutMs?: number;
};

export type GenerateResult = {
  app: GeneratedApp;
  text: string;
  model: string;
  provider: ProviderName;
};

export const UNAVAILABLE_MESSAGE =
  "All AI models are busy right now. Please try again in a minute.";
export const FATAL_MESSAGE =
  "AI generation is unavailable right now. Please try again later.";

export class LLMUnavailableError extends Error {
  readonly status = 503;
  constructor(message = UNAVAILABLE_MESSAGE) {
    super(message);
    this.name = "LLMUnavailableError";
  }
}

export class LLMFatalError extends Error {
  readonly status: number;
  readonly userMessage: string;
  constructor(message: string, status = 500, userMessage = FATAL_MESSAGE) {
    super(message);
    this.name = "LLMFatalError";
    this.status = status;
    this.userMessage = userMessage;
  }
}

// ─── Model chains ─────────────────────────────────────────────────────────────
// Order matters: the first one that works wins. Keep every chain here so it is
// easy to reorder.

export const MODEL_CHAINS: Record<ChainName, readonly ModelSpec[]> = {
  text: [
    { provider: "gemini", model: "gemini-helium", supportsImages: true },
    {
      provider: "gemini",
      model: "gemini-3.5-flash-lite",
      supportsImages: true,
    },
    { provider: "openrouter", model: "z-ai/glm-5.3:free", supportsImages: false },
    {
      provider: "openrouter",
      model: "particle-ai/particle-1:free",
      supportsImages: true,
    },
    { provider: "groq", model: "openai/gpt-oss-120b", supportsImages: false },
  ],
  image: [
    { provider: "gemini", model: "gemini-helium", supportsImages: true },
    {
      provider: "gemini",
      model: "gemini-3.5-flash-lite",
      supportsImages: true,
    },
    {
      provider: "openrouter",
      model: "nvidia/nemotron-3.5-super-vl:free",
      supportsImages: true,
    },
    {
      provider: "openrouter",
      model: "google/gemma-4-26b-a4b-it:free",
      supportsImages: true,
    },
  ],
  edit: [
    { provider: "groq", model: "openai/gpt-oss-120b", supportsImages: false },
    {
      provider: "gemini",
      model: "gemini-3.5-flash-lite",
      supportsImages: true,
    },
    {
      provider: "openrouter",
      model: "particle-ai/particle-1:free",
      supportsImages: true,
    },
  ],
};

// ─── Provider availability / env ──────────────────────────────────────────────

const KEY_ENV: Record<ProviderName, string> = {
  gemini: "GEMINI_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
  groq: "GROQ_API_KEY",
};

export function getProviderApiKey(provider: ProviderName): string | undefined {
  const value = process.env[KEY_ENV[provider]]?.trim();
  return value || undefined;
}

function isGeminiEnabled(): boolean {
  const flag = process.env.ENABLE_GEMINI?.trim().toLowerCase();
  return flag !== "false" && flag !== "0" && flag !== "off";
}

function isProviderAvailable(provider: ProviderName): boolean {
  if (provider === "gemini" && !isGeminiEnabled()) return false;
  return Boolean(getProviderApiKey(provider));
}

export function getAvailableModels(
  chain: ChainName,
  options?: { images?: boolean },
): ModelSpec[] {
  return MODEL_CHAINS[chain].filter(
    (spec) =>
      isProviderAvailable(spec.provider) &&
      (!options?.images || spec.supportsImages),
  );
}

export function hasAvailableModel(
  chain: ChainName,
  options?: { images?: boolean },
): boolean {
  return getAvailableModels(chain, options).length > 0;
}

export function isFreeOpenRouterModel(model: string): boolean {
  return model.endsWith(":free");
}

function assertFreeOpenRouterModel(model: string): void {
  if (!isFreeOpenRouterModel(model)) {
    throw new LLMFatalError(
      `OpenRouter model "${model}" is not a free model; refusing to call it.`,
      500,
    );
  }
}

// ─── JSON parsing / validation ────────────────────────────────────────────────
// Some free models ignore JSON mode and wrap output in code fences or emit
// invalid escapes. Strip fences, repair, then validate the app shape.

function stripCodeFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/i, "");
}

function repairJson(raw: string): string {
  const trimmed = raw.trim();
  let out = "";
  let inString = false;
  let escaped = false;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];

    if (!inString) {
      if (ch === '"') inString = true;
      out += ch;
      continue;
    }

    if (escaped) {
      escaped = false;
      if ('"\\/bfnrt'.includes(ch)) {
        out += ch;
      } else if (
        ch === "u" &&
        /^[0-9a-fA-F]{4}$/.test(trimmed.slice(i + 1, i + 5))
      ) {
        out += ch;
      } else {
        // Invalid escape — keep the backslash as a literal character.
        out += "\\" + ch;
      }
      continue;
    }

    if (ch === "\\") {
      escaped = true;
      out += ch;
      continue;
    }

    if (ch === '"') {
      inString = false;
      out += ch;
      continue;
    }

    if (ch === "\n") {
      out += "\\n";
      continue;
    }
    if (ch === "\r") {
      out += "\\r";
      continue;
    }
    if (ch === "\t") {
      out += "\\t";
      continue;
    }
    if (ch < " ") {
      out += `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`;
      continue;
    }

    out += ch;
  }

  return out;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateAppShape(value: unknown): GeneratedApp | null {
  if (!isRecord(value)) return null;
  if (typeof value.assistantMessage !== "string") return null;
  if (value.title !== undefined && typeof value.title !== "string") return null;
  if (!isRecord(value.files)) return null;

  const files: Record<string, { code: string }> = {};
  for (const [path, file] of Object.entries(value.files)) {
    if (!isRecord(file) || typeof file.code !== "string") return null;
    files[path] = { code: file.code };
  }
  if (Object.keys(files).length === 0) return null;

  const dependencies: Record<string, string> = {};
  if (value.dependencies !== undefined) {
    if (!isRecord(value.dependencies)) return null;
    for (const [pkg, version] of Object.entries(value.dependencies)) {
      if (typeof version !== "string") return null;
      dependencies[pkg] = version;
    }
  }

  return {
    assistantMessage: value.assistantMessage,
    ...(typeof value.title === "string" ? { title: value.title } : {}),
    files,
    dependencies,
  };
}

export function parseGeneratedApp(raw: string): GeneratedApp | null {
  const stripped = stripCodeFences(raw);
  const candidates = [raw, stripped, repairJson(raw), repairJson(stripped)];

  for (const candidate of candidates) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      const app = validateAppShape(parsed);
      if (app) return app;
    } catch {
      // try next candidate
    }
  }

  // Last resort: some models add prose around the JSON object.
  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  if (start >= 0 && end > start) {
    const sliced = stripped.slice(start, end + 1);
    for (const candidate of [sliced, repairJson(sliced)]) {
      try {
        const parsed: unknown = JSON.parse(candidate);
        const app = validateAppShape(parsed);
        if (app) return app;
      } catch {
        // try next candidate
      }
    }
  }

  return null;
}

// ─── Failure types / helpers ──────────────────────────────────────────────────

type FailureOptions = {
  status?: number;
  invalidOutput?: boolean;
  timeout?: boolean;
  network?: boolean;
};

class ProviderFailure extends Error {
  readonly status?: number;
  readonly invalidOutput: boolean;
  readonly timeout: boolean;
  readonly network: boolean;

  constructor(message: string, options: FailureOptions = {}) {
    super(message);
    this.name = "ProviderFailure";
    this.status = options.status;
    this.invalidOutput = Boolean(options.invalidOutput);
    this.timeout = Boolean(options.timeout);
    this.network = Boolean(options.network);
  }
}

function toProviderFailure(err: unknown): ProviderFailure {
  if (err instanceof ProviderFailure) return err;
  const e = err as { name?: string; message?: string; status?: number };
  if (e?.name === "TimeoutError" || e?.name === "AbortError") {
    return new ProviderFailure(e.message || "request timed out", {
      timeout: true,
    });
  }
  if (typeof e?.status === "number") {
    return new ProviderFailure(e.message || "provider error", {
      status: e.status,
    });
  }
  const message = err instanceof Error ? err.message : String(err);
  return new ProviderFailure(message || "network error", { network: true });
}

function sanitizeForLog(value: string): string {
  return value.replace(/\s+/g, " ").trim().slice(0, 240);
}

function httpFailure(
  provider: ProviderName,
  model: string,
  status: number,
  rawBody: string,
): ProviderFailure {
  return new ProviderFailure(
    `${provider}/${model} HTTP ${status}: ${sanitizeForLog(rawBody)}`,
    { status },
  );
}

type RequestSignal = {
  signal: AbortSignal;
  didTimeout: () => boolean;
  cleanup: () => void;
};

function createRequestSignal(
  parent: AbortSignal | undefined,
  timeoutMs: number,
): RequestSignal {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new DOMException("Request timed out", "TimeoutError"));
  }, Math.max(1, timeoutMs));
  const onParentAbort = () => controller.abort(parent?.reason);
  if (parent) {
    if (parent.aborted) controller.abort(parent.reason);
    else parent.addEventListener("abort", onParentAbort, { once: true });
  }
  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      parent?.removeEventListener("abort", onParentAbort);
    },
  };
}

function mapFetchError(
  err: unknown,
  parent: AbortSignal | undefined,
  requestSignal: RequestSignal,
): unknown {
  if (parent?.aborted) return err;
  if (err instanceof LLMFatalError || err instanceof ProviderFailure) return err;
  if (requestSignal.didTimeout()) {
    return new ProviderFailure("request timed out", { timeout: true });
  }
  if (
    err instanceof Error &&
    (err.name === "AbortError" || err.name === "TimeoutError")
  ) {
    return new ProviderFailure(err.message || "request timed out", {
      timeout: true,
    });
  }
  const message = err instanceof Error ? err.message : String(err);
  return new ProviderFailure(`network error: ${message}`, { network: true });
}

// ─── Gemini ───────────────────────────────────────────────────────────────────

type GeminiChunk = {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string; thought?: boolean }> };
    finishReason?: string;
  }>;
  promptFeedback?: { blockReason?: string };
  error?: { code?: number; message?: string; status?: string };
};

const GEMINI_BAD_FINISH_REASONS = new Set([
  "MAX_TOKENS",
  "SAFETY",
  "RECITATION",
  "BLOCKLIST",
  "PROHIBITED_CONTENT",
  "SPII",
]);

async function consumeGeminiStream(
  res: Response,
  onThought: ((text: string) => void) | undefined,
  onWriting: (() => void) | undefined,
): Promise<string> {
  if (!res.body) {
    throw new ProviderFailure("Gemini returned an empty response body", {
      invalidOutput: true,
    });
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let accumulated = "";
  let writingStarted = false;

  const handleData = (data: string) => {
    if (!data || data === "[DONE]") return;

    let payload: GeminiChunk;
    try {
      payload = JSON.parse(data) as GeminiChunk;
    } catch {
      throw new ProviderFailure("Gemini returned malformed stream JSON", {
        invalidOutput: true,
      });
    }

    if (payload.error) {
      const status =
        typeof payload.error.code === "number"
          ? payload.error.code
          : undefined;
      throw new ProviderFailure(
        `gemini stream error: ${sanitizeForLog(
          payload.error.message ?? payload.error.status ?? "unknown",
        )}`,
        status ? { status } : { invalidOutput: true },
      );
    }

    if (payload.promptFeedback?.blockReason) {
      throw new ProviderFailure(
        `Gemini blocked the prompt (${payload.promptFeedback.blockReason})`,
        { invalidOutput: true },
      );
    }

    const candidate = payload.candidates?.[0];
    if (!candidate) return;

    if (
      candidate.finishReason &&
      GEMINI_BAD_FINISH_REASONS.has(candidate.finishReason)
    ) {
      throw new ProviderFailure(
        `Gemini stopped early (${candidate.finishReason})`,
        { invalidOutput: true },
      );
    }

    for (const part of candidate.content?.parts ?? []) {
      if (!part.text) continue;
      if (part.thought) {
        onThought?.(part.text);
      } else {
        if (!writingStarted) {
          onWriting?.();
          writingStarted = true;
        }
        accumulated += part.text;
      }
    }
  };

  const processBlock = (block: string) => {
    const dataLines = block
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart());
    if (dataLines.length > 0) handleData(dataLines.join("\n"));
  };

  while (true) {
    const { done, value } = await reader.read();
    if (value) {
      buffer += decoder.decode(value, { stream: true });
      buffer = buffer.replace(/\r\n/g, "\n");
    }
    let boundary = buffer.indexOf("\n\n");
    while (boundary !== -1) {
      const block = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      processBlock(block);
      boundary = buffer.indexOf("\n\n");
    }
    if (done) {
      buffer += decoder.decode();
      if (buffer.trim()) processBlock(buffer);
      break;
    }
  }

  if (!accumulated.trim()) {
    throw new ProviderFailure("Gemini returned an empty response", {
      invalidOutput: true,
    });
  }
  return accumulated;
}

async function callGemini(
  spec: ModelSpec,
  input: GenerateInput,
  apiKey: string,
  fetchImpl: typeof fetch,
  parentSignal: AbortSignal | undefined,
  timeoutMs: number,
): Promise<string> {
  const requestSignal = createRequestSignal(parentSignal, timeoutMs);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    spec.model,
  )}:streamGenerateContent?alt=sse`;

  const contents = input.messages.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [
      ...(message.images ?? []).map((image) => ({
        inlineData: { mimeType: image.mimeType, data: image.data },
      })),
      { text: message.content },
    ],
  }));

  try {
    for (const useThinking of [true, false]) {
      const res = await fetchImpl(url, {
        method: "POST",
        signal: requestSignal.signal,
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: input.system }] },
          contents,
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.7,
            ...(useThinking
              ? {
                  thinkingConfig: {
                    includeThoughts: true,
                    thinkingLevel: "MINIMAL",
                  },
                }
              : {}),
          },
        }),
      });

      if (!res.ok) {
        const raw = await res.text().catch(() => "");
        if (useThinking && res.status === 400 && /thinking/i.test(raw)) {
          console.warn(
            `[llm] ${spec.provider}/${spec.model} rejected thinking config; retrying without it`,
          );
          continue;
        }
        throw httpFailure(spec.provider, spec.model, res.status, raw);
      }

      return await consumeGeminiStream(res, input.onThought, input.onWriting);
    }
    throw new ProviderFailure("Gemini thinking fallback exhausted", {
      status: 400,
    });
  } catch (err) {
    throw mapFetchError(err, parentSignal, requestSignal);
  } finally {
    requestSignal.cleanup();
  }
}

// ─── OpenRouter / Groq (OpenAI-compatible responses) ─────────────────────────

type OpenAICompatibleResponse = {
  error?: unknown;
  choices?: Array<{
    finish_reason?: string | null;
    message?: { content?: unknown };
  }>;
};

function contentToText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (isRecord(part) && typeof part.text === "string") return part.text;
        return "";
      })
      .join("");
  }
  return "";
}

function errorStatusFromBody(error: unknown): number | undefined {
  if (!isRecord(error)) return undefined;
  if (typeof error.code === "number" && Number.isFinite(error.code)) {
    return error.code;
  }
  if (typeof error.code === "string" && /^\d{3}$/.test(error.code)) {
    return Number(error.code);
  }
  return undefined;
}

function errorMessageFromBody(error: unknown): string {
  if (typeof error === "string") return error;
  if (isRecord(error)) {
    if (typeof error.message === "string") return error.message;
    if (typeof error.status === "string") return error.status;
  }
  return "unknown provider error";
}

function parseOpenAICompatibleBody(
  provider: ProviderName,
  model: string,
  raw: string,
): string {
  let data: OpenAICompatibleResponse;
  try {
    data = JSON.parse(raw) as OpenAICompatibleResponse;
  } catch {
    throw new ProviderFailure(`${provider}/${model} returned non-JSON response`, {
      invalidOutput: true,
    });
  }

  // A response with an error field or no choices is a failure, even with 200.
  if (data.error !== undefined && data.error !== null) {
    const status = errorStatusFromBody(data.error);
    throw new ProviderFailure(
      `${provider}/${model} error: ${sanitizeForLog(
        errorMessageFromBody(data.error),
      )}`,
      status ? { status } : { invalidOutput: true },
    );
  }

  if (!Array.isArray(data.choices) || data.choices.length === 0) {
    throw new ProviderFailure(`${provider}/${model} returned no choices`, {
      invalidOutput: true,
    });
  }

  const choice = data.choices[0];
  if (choice.finish_reason === "length") {
    throw new ProviderFailure(`${provider}/${model} output was cut off`, {
      invalidOutput: true,
    });
  }

  const content = contentToText(choice.message?.content);
  if (!content.trim()) {
    throw new ProviderFailure(`${provider}/${model} returned empty content`, {
      invalidOutput: true,
    });
  }
  return content;
}

async function callOpenRouter(
  spec: ModelSpec,
  input: GenerateInput,
  apiKey: string,
  fetchImpl: typeof fetch,
  parentSignal: AbortSignal | undefined,
  timeoutMs: number,
): Promise<string> {
  assertFreeOpenRouterModel(spec.model);

  const requestSignal = createRequestSignal(parentSignal, timeoutMs);
  const messages = input.messages.map((message) => {
    const images = message.images ?? [];
    if (images.length > 0) {
      return {
        role: "user",
        content: [
          { type: "text", text: message.content },
          ...images.map((image) => ({
            type: "image_url",
            image_url: { url: `data:${image.mimeType};base64,${image.data}` },
          })),
        ],
      };
    }
    return { role: message.role, content: message.content };
  });

  const body: Record<string, unknown> = {
    model: spec.model,
    messages: [{ role: "system", content: input.system }, ...messages],
    response_format: { type: "json_object" },
  };
  if (spec.model === "z-ai/glm-5.3:free") {
    body.reasoning = { effort: "low" };
  }

  try {
    const res = await fetchImpl("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      signal: requestSignal.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const raw = await res.text().catch(() => "");
      throw httpFailure(spec.provider, spec.model, res.status, raw);
    }
    const raw = await res.text();
    const text = parseOpenAICompatibleBody(spec.provider, spec.model, raw);
    input.onWriting?.();
    return text;
  } catch (err) {
    throw mapFetchError(err, parentSignal, requestSignal);
  } finally {
    requestSignal.cleanup();
  }
}

async function callGroq(
  spec: ModelSpec,
  input: GenerateInput,
  apiKey: string,
  fetchImpl: typeof fetch,
  parentSignal: AbortSignal | undefined,
  timeoutMs: number,
): Promise<string> {
  // gpt-oss-120b reads text only: never send screenshot requests to it.
  if (input.messages.some((message) => (message.images?.length ?? 0) > 0)) {
    throw new LLMFatalError(
      "Refusing to send a screenshot request to text-only Groq model openai/gpt-oss-120b.",
      400,
    );
  }

  const requestSignal = createRequestSignal(parentSignal, timeoutMs);
  try {
    const res = await fetchImpl(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        signal: requestSignal.signal,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: spec.model,
          messages: [
            { role: "system", content: input.system },
            ...input.messages.map((message) => ({
              role: message.role,
              content: message.content,
            })),
          ],
          response_format: { type: "json_object" },
          reasoning_effort: "low",
          max_completion_tokens: 6000, // free tier: 8,000 tokens per minute
        }),
      },
    );
    if (!res.ok) {
      const raw = await res.text().catch(() => "");
      throw httpFailure(spec.provider, spec.model, res.status, raw);
    }
    const raw = await res.text();
    const text = parseOpenAICompatibleBody(spec.provider, spec.model, raw);
    input.onWriting?.();
    return text;
  } catch (err) {
    throw mapFetchError(err, parentSignal, requestSignal);
  } finally {
    requestSignal.cleanup();
  }
}

async function runProvider(
  spec: ModelSpec,
  input: GenerateInput,
  apiKey: string,
  fetchImpl: typeof fetch,
  parentSignal: AbortSignal | undefined,
  timeoutMs: number,
): Promise<string> {
  switch (spec.provider) {
    case "gemini":
      return callGemini(spec, input, apiKey, fetchImpl, parentSignal, timeoutMs);
    case "openrouter":
      return callOpenRouter(
        spec,
        input,
        apiKey,
        fetchImpl,
        parentSignal,
        timeoutMs,
      );
    case "groq":
      return callGroq(spec, input, apiKey, fetchImpl, parentSignal, timeoutMs);
  }
}

// ─── Main fallback loop ───────────────────────────────────────────────────────

export async function generate(input: GenerateInput): Promise<GenerateResult> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const sleep =
    input.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  const hasImages = input.messages.some(
    (message) => (message.images?.length ?? 0) > 0,
  );
  // Screenshot requests must use the image chain and never fall through to a
  // text-only model.
  const chainName: ChainName = hasImages ? "image" : input.chain ?? "text";
  const specs = getAvailableModels(chainName, { images: hasImages });

  if (specs.length === 0) {
    console.error(`[llm] no available models for "${chainName}" chain`);
    throw new LLMUnavailableError();
  }

  const deadline = Date.now() + (input.totalTimeoutMs ?? 120_000);
  let lastErrorDescription = "no provider attempted";

  for (let index = 0; index < specs.length; index++) {
    const spec = specs[index];
    if (input.signal?.aborted) {
      throw new DOMException("Generation aborted", "AbortError");
    }

    if (spec.provider === "openrouter") {
      assertFreeOpenRouterModel(spec.model);
    }

    const apiKey = getProviderApiKey(spec.provider);
    if (!apiKey) continue;

    let retried = false;

    while (true) {
      if (input.signal?.aborted) {
        throw new DOMException("Generation aborted", "AbortError");
      }

      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        console.warn("[llm] total 2-minute budget exceeded");
        throw new LLMUnavailableError();
      }
      const timeoutMs = Math.min(input.requestTimeoutMs ?? 60_000, remaining);

      try {
        const text = await runProvider(
          spec,
          input,
          apiKey,
          fetchImpl,
          input.signal,
          timeoutMs,
        );
        const app = parseGeneratedApp(text);
        if (!app) {
          throw new ProviderFailure(
            `${spec.provider}/${spec.model} returned invalid JSON or app shape`,
            { invalidOutput: true },
          );
        }
        console.info(`[llm] answered by ${spec.provider}/${spec.model}`);
        return { app, text, model: spec.model, provider: spec.provider };
      } catch (err) {
        if (input.signal?.aborted) throw err;
        if (err instanceof LLMFatalError) throw err;
        const failure = toProviderFailure(err);
        lastErrorDescription = failure.message;
        const status = failure.status;

        // Bugs / bad keys must stop immediately and be clear in server logs.
        if (status === 400 || status === 401 || status === 403) {
          const keyName = KEY_ENV[spec.provider];
          console.error(
            `[llm] fatal ${spec.provider}/${spec.model} error (HTTP ${status}); check ${keyName} and request config. ${sanitizeForLog(
              failure.message,
            )}`,
          );
          throw new LLMFatalError(
            `${spec.provider}/${spec.model} failed with HTTP ${status}: ${failure.message}`,
            status,
          );
        }

        if (status === 404) {
          console.warn(
            `[llm] model removed or unavailable: ${spec.provider}/${spec.model} (404) — trying next model`,
          );
          break;
        }

        if (status === 429 || status === 413) {
          console.warn(
            `[llm] ${spec.provider}/${spec.model} unavailable (HTTP ${status}) — trying next model`,
          );
          break;
        }

        if (
          status === 500 ||
          status === 502 ||
          status === 503 ||
          status === 504
        ) {
          // Gemini and Groq retry once after 1–2s on 5xx; OpenRouter goes next.
          if (spec.provider !== "openrouter" && !retried) {
            retried = true;
            console.warn(
              `[llm] ${spec.provider}/${spec.model} HTTP ${status} — retrying once`,
            );
            input.onStatus?.("Retrying…");
            const delay = 1000 + Math.random() * 1000;
            if (Date.now() + delay >= deadline) {
              console.warn("[llm] total 2-minute budget exceeded before retry");
              throw new LLMUnavailableError();
            }
            await sleep(delay);
            continue;
          }
          console.warn(
            `[llm] ${spec.provider}/${spec.model} HTTP ${status} — trying next model`,
          );
          break;
        }

        if (failure.invalidOutput) {
          console.warn(
            `[llm] ${spec.provider}/${spec.model} returned invalid or cut-off output — trying next model`,
          );
          break;
        }

        if (failure.timeout || failure.network) {
          console.warn(
            `[llm] ${spec.provider}/${spec.model} ${sanitizeForLog(
              failure.message,
            )} — trying next model`,
          );
          break;
        }

        console.warn(
          `[llm] ${spec.provider}/${spec.model} failed: ${sanitizeForLog(
            failure.message,
          )} — trying next model`,
        );
        break;
      }
    }

    if (index < specs.length - 1) {
      input.onStatus?.("Trying another model…");
    }
  }

  console.error(`[llm] all models failed; last error: ${lastErrorDescription}`);
  throw new LLMUnavailableError();
}
