import { WorkspaceClient } from "@/components/WorkspaceClient";
import { getWorkspaceUser, getWorkspaceById } from "@/actions/workspace";

interface WorkspacePageProps {
  searchParams: Promise<{ prompt?: string; id?: string; image?: string }>;
}

export default async function WorkspacePage({
  searchParams,
}: WorkspacePageProps) {
  const { prompt, id, image } = await searchParams;

  const user = await getWorkspaceUser();

  let workspace = null;
  if (id) {
    workspace = await getWorkspaceById(id, user.id);
  }

  // Key on the incoming prompt so a new prompt always remounts the client with
  // fresh state instead of showing the previous conversation.
  const clientKey = id ?? (prompt ? `prompt:${prompt}:${image ?? ""}` : "new");

  return (
    <WorkspaceClient
      key={clientKey}
      initialPrompt={prompt ?? null}
      initialImageUrl={image ?? null}
      workspace={workspace}
      userCredits={user.credits}
      userId={user.id}
      userPlan={user.plan}
    />
  );
}
