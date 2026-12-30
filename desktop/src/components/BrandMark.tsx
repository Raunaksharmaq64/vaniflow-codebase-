/**
 * Original geometric VaaniFlow brand mark.
 * Minimal three-bar acoustic wave enclosed in a crisp rounded square.
 * Solid colors only — zero gradients, glow, or decorative blur.
 */
export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="8" fill="var(--vf-accent-fill)" />
      <rect x="8.5" y="13" width="3" height="6" rx="1.5" fill="#FFFFFF" opacity="0.88" />
      <rect x="14.5" y="8" width="3" height="16" rx="1.5" fill="#FFFFFF" />
      <rect x="20.5" y="11" width="3" height="10" rx="1.5" fill="#FFFFFF" opacity="0.88" />
    </svg>
  );
}
