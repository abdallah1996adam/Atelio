import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";
import { LoadingSpinner } from "@/components/loading-spinner";
import { AuthShell } from "@/components/auth/AuthShell";
import { clerkAppearance } from "@/components/auth/clerk-appearance";

export default function Page() {
  return (
    <AuthShell
      heading="Welcome back to your studio."
      subheading="Sign in to pick up your projects, refine a build or start something new."
    >
      <Suspense fallback={<LoadingSpinner />}>
        <SignIn fallbackRedirectUrl="/chat" appearance={clerkAppearance} />
      </Suspense>
    </AuthShell>
  );
}
