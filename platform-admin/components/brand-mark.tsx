/**
 * The Regulr mark: the orange tile with the QR glyph. The same logo the
 * landing page and the restaurant dashboards use (components/ui/brand-mark.tsx
 * in the main app); this console is a separate app, so it has its own copy.
 */
export function BrandMark({ size = 32 }: { size?: number }) {
  const icon = Math.round(size * 0.53);
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center"
      style={{
        height: size,
        width: size,
        borderRadius: Math.round(size * 0.31),
        color: '#1a0b02',
        background: 'linear-gradient(140deg, #ffb830, #ff5a1a)',
        boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.5), 0 6px 20px -6px rgb(255 98 36 / 0.8)',
      }}
    >
      <svg width={icon} height={icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 3h7v7H3z" />
        <path d="M14 3h7v7h-7z" />
        <path d="M3 14h7v7H3z" />
        <path d="M14 14h3v3h-3z" />
        <path d="M18 18h3v3h-3z" />
      </svg>
    </span>
  );
}
