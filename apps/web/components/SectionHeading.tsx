// Big bold section title with a small violet kicker line above it.
export default function SectionHeading({
  kicker,
  title,
  sub,
}: {
  kicker: string;
  title: string;
  sub?: string;
}) {
  return (
    <div className="mb-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-accent">{kicker}</p>
      <h2 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{title}</h2>
      {sub && <p className="mt-2 max-w-2xl text-white/60">{sub}</p>}
    </div>
  );
}
