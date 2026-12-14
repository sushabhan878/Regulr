'use client';

import { cdnImage, IMG } from '@/lib/images';
import { Icon } from '@/components/ui/icon';
import { useAppearancePreview } from './appearance-preview';

/**
 * The header's markup. A client component only so that, inside the
 * dashboard's Appearance preview, the logo and cover follow the owner's
 * unsaved choices; everywhere else it renders exactly what the server sent.
 */
export function AppHeaderView({
  name,
  subtitle,
  logoUrl: savedLogo,
  coverUrl: savedCover,
  showCover,
  aside,
}: {
  name: string;
  subtitle: string;
  logoUrl: string | null;
  coverUrl: string | null;
  showCover: boolean;
  aside: React.ReactNode;
}) {
  const preview = useAppearancePreview();
  const logoUrl = preview ? preview.logoUrl : savedLogo;
  const coverUrl = preview ? preview.coverUrl : savedCover;

  return (
    <header className="relative">
      {showCover && coverUrl && (
        <div className="relative h-28 w-full overflow-hidden">
          <img
            src={cdnImage(coverUrl, IMG.hero)}
            alt=""
            className="h-full w-full object-cover"
            loading="eager"
            fetchPriority="high"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/30 to-transparent" />
        </div>
      )}

      <div
        className={
          showCover && coverUrl
            ? 'relative -mt-8 px-4'
            : 'sticky top-0 z-30 border-b border-border bg-bg/90 px-4 py-3 backdrop-blur'
        }
      >
        <div className="flex items-center gap-3">
          {logoUrl ? (
            <img
              src={cdnImage(logoUrl, IMG.logo)}
              alt=""
              className="h-11 w-11 shrink-0 rounded-control border border-border bg-surface object-cover"
            />
          ) : (
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-accent text-accent-fg">
              <Icon name="utensils" size={20} />
            </span>
          )}

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[17px] font-bold leading-tight">{name}</h1>
            <p className="truncate text-[12px] text-muted">{subtitle}</p>
          </div>

          {aside}
        </div>
      </div>
    </header>
  );
}
