/** A round checkbox whose tick draws itself in. */
export function Tick({ checked, onChange, label }: { checked: boolean; onChange: () => void; label?: string }) {
  return (
    <span className="relative inline-flex size-[22px] shrink-0">
      <input type="checkbox" checked={checked} onChange={onChange} aria-label={label} className="peer size-full cursor-pointer appearance-none rounded-full border-[1.5px] border-stone transition-colors duration-150 checked:border-accent checked:bg-accent hover:border-ink checked:hover:border-accent" />
      <svg viewBox="0 0 22 22" className="pointer-events-none absolute inset-0 [stroke-dasharray:1] [stroke-dashoffset:1] transition-[stroke-dashoffset] duration-(--spring-ms) ease-spring peer-checked:[stroke-dashoffset:0]" aria-hidden>
        <path d="M6.5 11.4l3.1 3 5.9-6.4" pathLength={1} fill="none" stroke="var(--accent-on)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={checked ? "" : "opacity-0"} />
      </svg>
    </span>
  );
}
