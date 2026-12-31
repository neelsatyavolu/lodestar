/** Skywake's mark: a place, the line out of it, and the star at the end of it. The same gesture as the bearing line. */
export function Mark({ size = 26, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <path d="M12 53 C12.6 35 19 24.5 28.5 21.6" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
      <circle cx="12" cy="53" r="6.5" fill="currentColor" />
      <path d={STAR} fill="var(--accent)" />
    </svg>
  );
}

/** The star on its own, centred on 45,21 of the mark's 64-unit square. */
const STAR = "M45 3 C46.4 14.8 49.2 18 62 21 C49.2 24 46.4 27.6 45 42 C43.6 27.6 40.8 24 28 21 C40.8 18 43.6 14.8 45 3Z";

/** The star alone, for the bearing line: centred on 0,0 and about 20 units across. */
export const STAR_PATH = "M0 -11 C0.8 -3.8 2.5 -1.8 10 0 C2.5 1.8 0.8 3.8 0 11 C-0.8 3.8 -2.5 1.8 -10 0 C-2.5 -1.8 -0.8 -3.8 0 -11Z";
