import { auth } from "@clerk/nextjs/server";

//import { WorkspaceClient } from "@/components/WorkspaceClient";
//import { getWorkspaceUser, getWorkspaceById } from "@/actions/workspace";

interface WorkspacePageProps {
  searchParams: Promise<{ prompt?: string; id?: string }>;
}

export default async function WorkspacePage({
  searchParams,
}: WorkspacePageProps) {
  await auth.protect();

  const { prompt, id } = await searchParams;
  return <div> workspace</div>;
}
