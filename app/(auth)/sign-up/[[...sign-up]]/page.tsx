import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";
import { LoadingSpinner } from "@/components/loading-spinner";
import { AuthShell } from "@/components/auth/AuthShell";
import { clerkAppearance } from "@/components/auth/clerk-appearance";

export default function Page() {
  return (
    <AuthShell
      heading="Build something from one prompt."
      subheading="Create your account and get 10 free generations — no credit card needed."
    >
      <Suspense fallback={<LoadingSpinner />}>
        <SignUp fallbackRedirectUrl="/chat" appearance={clerkAppearance} />
      </Suspense>
    </AuthShell>
  );
}
