// The mark and the bearing line for the link previews. ImageResponse draws SVG
// without CSS variables, so the colours come in as props.

const STAR = "M45 3 C46.4 14.8 49.2 18 62 21 C49.2 24 46.4 27.6 45 42 C43.6 27.6 40.8 24 28 21 C40.8 18 43.6 14.8 45 3Z";

export function PreviewMark({ size, ink, accent }: { size: number; ink: string; accent: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64">
      <path d="M12 53 C12.6 35 19 24.5 28.5 21.6" fill="none" stroke={ink} strokeWidth="5" strokeLinecap="round" />
      <circle cx="12" cy="53" r="6.5" fill={ink} />
      <path d={STAR} fill={accent} />
    </svg>
  );
}

/** The bearing line in the lower right, clear of the title above it, running off the right edge. */
export function PreviewArc({ ink, accent, ground }: { ink: string; accent: string; ground: string }) {
  return (
    <svg width="400" height="214" viewBox="0 0 560 300" style={{ position: "absolute", right: 0, bottom: 104 }}>
      <path d="M40 270 C150 70 360 10 560 60" fill="none" stroke={ink} strokeOpacity="0.45" strokeWidth="4" strokeLinecap="round" />
      <circle cx="40" cy="270" r="10" fill={ink} />
      <circle cx="350" cy="58" r="44" fill={ground} />
      <path d={STAR} transform="translate(269 20.2) scale(1.8)" fill={accent} />
    </svg>
  );
}
