'use client';

import { SpinNotice } from './spin-notice';
import { useRouter } from 'next/navigation';
import { formatMoney } from '@/lib/money';
import { cdnImage, IMG } from '@/lib/images';
import { formatDate } from '@/lib/utils';
import { AUDIENCE_LABELS, offerBadge, type PublicOffer } from '@/lib/offers';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { EmptyState } from '@/components/ui/empty';
import { useToast } from '@/components/ui/toast';
import { useCart } from './cart-provider';

export function OffersList({
  offers,
  currency,
  hasGuest, fromCheckout, lockedTitle, lockedId,
}: {
  offers: PublicOffer[];
  currency: string;
  hasGuest: boolean;
  fromCheckout: boolean;
  lockedTitle: string | null;
  lockedId: string | null;
}) {
  const router = useRouter();
  const { setOffer, count } = useCart();
  const { toast } = useToast();

  const notice = (
    <>
      {fromCheckout && <button className="text-sm font-bold text-accent" onClick={() => router.push('/checkout')}>← Back to checkout</button>}
      <SpinNotice appliedId={lockedId} locked={!!lockedTitle} />
      {lockedTitle && <p className="rounded-control bg-accent-soft p-3 text-sm font-semibold">{lockedTitle} is already applied. Only one offer is allowed per bill.</p>}
    </>
  );
  if (offers.length === 0) {
    return (
      <div className="space-y-4 p-4">
      {notice}
      <EmptyState
        icon="tag"
        title="No offers right now"
        body="New offers show up here as soon as the restaurant publishes them."
      />
      </div>
    );
  }

  const apply = (offer: PublicOffer) => {
    setOffer({ id: offer.id, code: offer.code, title: offer.title });
    toast(`${offer.title} will be applied at checkout`);
    router.push(fromCheckout ? '/checkout' : count > 0 ? '/cart' : '/');
  };

  const personal = offers.filter((o) => o.personal && o.eligible);
  const rest = offers.filter((o) => !(o.personal && o.eligible));

  return (
    <div className="guest-enter space-y-5 px-4 py-6">
      <h1 className="text-2xl font-bold tracking-tight">Offers</h1>
      {notice}
      {!hasGuest && (
        <p className="flex items-start gap-2 rounded-control bg-accent-soft p-3 text-[13px] text-accent">
          <Icon name="info" size={15} className="mt-0.5" />
          Verify your number once at checkout and your personal offers — birthday,
          returning guest, win-back — show up here automatically.
        </p>
      )}

      {personal.length > 0 && (
        <section>
          <h2 className="mb-2.5 flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wide text-muted">
            <Icon name="spark" size={14} /> Just for you
          </h2>
          <div className="space-y-3">
            {personal.map((o) => (
              <OfferCard key={o.id} offer={o} currency={currency} onApply={lockedTitle ? undefined : apply} />
            ))}
          </div>
        </section>
      )}

      {rest.length > 0 && (
        <section>
          <h2 className="mb-2.5 text-[13px] font-bold uppercase tracking-wide text-muted">
            {personal.length > 0 ? 'More offers' : 'Offers'}
          </h2>
          <div className="space-y-3">
            {rest.map((o) => (
              <OfferCard key={o.id} offer={o} currency={currency} onApply={lockedTitle ? undefined : apply} />
            ))}
          </div>
        </section>
      )}

      <p className="pt-1 text-center text-[12px] text-muted">
        One offer per order. Offers cannot be combined.
      </p>
    </div>
  );
}

const REASON_TEXT = (offer: PublicOffer, currency: string) => {
  switch (offer.reason) {
    case 'min_order':
      return `Add more to reach ${formatMoney(offer.minOrder, currency)}`;
    case 'audience':
      return `For: ${AUDIENCE_LABELS[offer.audience]}`;
    case 'per_customer_limit':
      return 'Already used';
    case 'usage_limit':
      return 'Fully claimed';
    case 'expired':
      return 'Expired';
    case 'not_started':
      return 'Starts soon';
    default:
      return 'Not available now';
  }
};

function OfferCard({
  offer,
  currency,
  onApply,
}: {
  offer: PublicOffer;
  currency: string;
  onApply?: (o: PublicOffer) => void;
}) {
  return (
    <article className={`card overflow-hidden ${offer.eligible ? '' : 'opacity-70'}`}>
      {offer.bannerUrl && (
        <img
          src={cdnImage(offer.bannerUrl, IMG.full)}
          alt=""
          className="h-28 w-full object-cover"
          loading="lazy"
        />
      )}

      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-block rounded-control bg-accent px-2 py-1 text-[12px] font-extrabold tracking-wide text-accent-fg">
              {offerBadge(offer, currency)}
            </span>
            <h3 className="mt-2 text-[15px] font-bold leading-snug">{offer.title}</h3>
          </div>
          {offer.personal && (
            <Badge tone="accent" icon="spark">
              {AUDIENCE_LABELS[offer.audience]}
            </Badge>
          )}
        </div>

        {offer.description && (
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
            {offer.description}
          </p>
        )}

        <ul className="mt-2.5 space-y-1 text-[12.5px] text-muted">
          {offer.minOrder > 0 && (
            <li className="flex items-center gap-1.5">
              <Icon name="wallet" size={13} />
              Minimum order {formatMoney(offer.minOrder, currency)}
            </li>
          )}
          {offer.freeItemName && (
            <li className="flex items-center gap-1.5">
              <Icon name="gift" size={13} /> Free {offer.freeItemName}
            </li>
          )}
          {offer.endsAt && (
            <li className="flex items-center gap-1.5">
              <Icon name="clock" size={13} /> Valid until {formatDate(offer.endsAt)}
            </li>
          )}
        </ul>

        <div className="mt-3.5 flex items-center gap-2">
          {!onApply ? <span className="flex-1 text-xs text-muted">One offer per bill</span> : offer.eligible ? (
            <Button size="sm" onClick={() => onApply(offer)} className="flex-1">
              Apply to my order
            </Button>
          ) : (
            <p className="flex-1 text-[12.5px] font-semibold text-muted">
              {REASON_TEXT(offer, currency)}
            </p>
          )}
          {onApply && offer.code && <CopyCode code={offer.code} />}
        </div>
      </div>
    </article>
  );
}

function CopyCode({ code }: { code: string }) {
  const { toast } = useToast();
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          toast(`Code ${code} copied`);
        } catch {
          toast(`Code: ${code}`, 'info');
        }
      }}
      className="tap flex items-center gap-1.5 rounded-control border border-dashed border-border px-2.5 py-2 text-[12px] font-bold uppercase tracking-wide"
    >
      <Icon name="copy" size={13} /> {code}
    </button>
  );
}
