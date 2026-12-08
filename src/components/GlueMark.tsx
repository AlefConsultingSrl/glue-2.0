function starPath(): string {
  const cx = 50;
  const cy = 50;
  const pts: string[] = [];
  for (let i = 0; i < 32; i++) {
    const angle = (i * Math.PI) / 16 - Math.PI / 2;
    let r = 7;
    if (i % 2 === 0) {
      const tip = i / 2;
      const mod = tip % 4;
      r = mod === 0 ? 46 : mod === 2 ? 32 : 20;
    }
    pts.push(`${cx + Math.cos(angle) * r},${cy + Math.sin(angle) * r}`);
  }
  return `M ${pts.join(" L ")} Z`;
}

const STAR_D = starPath();

type GlueMarkProps = {
  title?: string;
  subtitle?: string;
  compact?: boolean;
};

function GlueMark({ title = "Glue", subtitle, compact = false }: GlueMarkProps) {
  return (
    <div className={compact ? "flex items-center gap-3" : "text-center"}>
      <svg
        viewBox="0 0 100 100"
        className={
          compact
            ? "h-8 w-8 shrink-0 text-foreground/90"
            : "mx-auto mb-5 h-10 w-10 text-foreground/90 sm:mb-6 sm:h-12 sm:w-12"
        }
        aria-hidden
        fill="none"
      >
        <path
          d={STAR_D}
          stroke="currentColor"
          strokeWidth={0.6}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      <div>
        <h1
          className={
            compact
              ? "text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
              : "text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
          }
        >
          {title}
        </h1>
        {subtitle ? (
          <p
            className={
              compact
                ? "mt-0.5 text-[13px] text-muted-foreground"
                : "mt-1 text-[13px] font-medium text-muted-foreground sm:text-sm"
            }
          >
            {subtitle}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export default GlueMark;
