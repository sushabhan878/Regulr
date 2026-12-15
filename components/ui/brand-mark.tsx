import { cn } from '@/lib/utils';
import { Icon } from './icon';

/**
 * The Regulr mark: the orange tile with the QR glyph.
 *
 * It is the logo of every Regulr surface (landing page, dashboards, sign-in)
 * and the stand-in on a restaurant's menu and website until the restaurant
 * uploads a logo of its own. Styled inline so it looks the same under every
 * theme and needs no stylesheet.
 */
export function BrandMark({
  size = 32,
  glow = true,
  className,
}: {
  size?: number;
  /** The soft orange shadow under the tile. Off on light, busy backgrounds. */
  glow?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-flex shrink-0 items-center justify-center', className)}
      style={{
        height: size,
        width: size,
        borderRadius: Math.round(size * 0.31),
        color: '#1a0b02',
        background: 'linear-gradient(140deg, #ffb830, #ff5a1a)',
        boxShadow: glow
          ? 'inset 0 1px 0 rgb(255 255 255 / 0.5), 0 6px 20px -6px rgb(255 98 36 / 0.8)'
          : 'inset 0 1px 0 rgb(255 255 255 / 0.5)',
      }}
    >
      <Icon name="qr" size={Math.round(size * 0.53)} strokeWidth={2.4} />
    </span>
  );
}
