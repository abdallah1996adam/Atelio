export const GrayTitle = ({ children }: { children: React.ReactNode }) => (
  <span className="text-white/95">{children}</span>
);

export const BlueTitle = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <span className={`atelio-text-gradient font-serif ${className}`}>
    {children}
  </span>
);

export const SectionLabel = ({ children }: { children: React.ReactNode }) => (
  <p className="mb-4 inline-flex items-center gap-2.5 text-[11px] font-semibold tracking-[0.18em] text-sky-300/80 uppercase">
    <span className="h-px w-6 bg-gradient-to-r from-transparent to-sky-300/60" />
    {children}
    <span className="h-px w-6 bg-gradient-to-l from-transparent to-sky-300/60" />
  </p>
);

export const SectionHeading = ({
  gray,
  blue,
}: {
  gray: string;
  blue: string;
}) => (
  <h2 className="font-serif text-[clamp(2rem,4vw,3.1rem)] leading-[1.08] tracking-tight">
    <GrayTitle>{gray}</GrayTitle>
    <br />
    <BlueTitle>{blue}</BlueTitle>
  </h2>
);
