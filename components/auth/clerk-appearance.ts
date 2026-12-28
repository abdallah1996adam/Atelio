/**
 * Shared Clerk appearance so the hosted widgets match the Atelio studio.
 */
export const clerkAppearance = {
  variables: {
    colorPrimary: "#3b82f6",
    colorBackground: "#0b0c11",
    colorText: "#e5e7eb",
    colorTextSecondary: "rgba(255,255,255,0.45)",
    colorInputBackground: "rgba(255,255,255,0.04)",
    colorInputText: "#ffffff",
    colorNeutral: "#ffffff",
    borderRadius: "0.75rem",
    fontFamily: "var(--font-sans)",
  },
  elements: {
    rootBox: "w-full",
    card: "bg-transparent shadow-none border-0 p-0 w-full",
    headerTitle: "font-serif text-white/95",
    headerSubtitle: "text-white/40",
    socialButtonsBlockButton:
      "border-white/10 bg-white/[0.04] text-white/80 hover:bg-white/[0.08]",
    formButtonPrimary: "bg-white text-black hover:bg-white/90",
    formFieldInput:
      "border-white/10 bg-white/[0.04] text-white placeholder:text-white/25",
    formFieldLabel: "text-white/50",
    footerActionText: "text-white/35",
    footerActionLink: "text-sky-300 hover:text-sky-200",
    dividerText: "text-white/25",
    dividerLine: "bg-white/8",
  },
};
