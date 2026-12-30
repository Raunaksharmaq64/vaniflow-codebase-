/**
 * Precision static geometric SVG fallback for the VaaniFlow acoustic sculpture.
 * Used when WebGL is unavailable, context is lost, graphics quality is "disabled",
 * or while the lazy-loaded Three.js chunk finishes initializing.
 */
export function VaaniSculptureFallback({
  label = 'VaaniFlow acoustic resonator',
  compact = false,
}: {
  label?: string;
  compact?: boolean;
}) {
  const size = compact ? 168 : 228;
  return (
    <div
      className="flex items-center justify-center"
      role="img"
      aria-label={label}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 240 240"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="max-w-full"
      >
        {/* Outer precision dial ring */}
        <circle
          cx="120"
          cy="120"
          r="98"
          stroke="var(--vf-border-strong)"
          strokeWidth="1"
          strokeDasharray="2 7"
        />
        <circle
          cx="120"
          cy="120"
          r="80"
          stroke="var(--vf-border)"
          strokeWidth="1.25"
        />
        <circle
          cx="120"
          cy="120"
          r="60"
          stroke="var(--vf-accent)"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        <circle
          cx="120"
          cy="120"
          r="40"
          fill="var(--vf-surface-elevated)"
          stroke="var(--vf-border-strong)"
          strokeWidth="1.25"
        />
        {/* Core 3-bar VaaniFlow acoustic signature */}
        <rect x="103" y="111" width="6" height="18" rx="3" fill="var(--vf-accent)" opacity="0.72" />
        <rect x="117" y="96" width="6" height="48" rx="3" fill="var(--vf-accent)" />
        <rect x="131" y="106" width="6" height="28" rx="3" fill="var(--vf-accent)" opacity="0.72" />
      </svg>
    </div>
  );
}
