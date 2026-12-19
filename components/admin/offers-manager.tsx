'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/admin/client';
import { formatMoney, toMajor } from '@/lib/money';
import { AUDIENCE_LABELS } from '@/lib/offers';
import { cn, formatDate } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty';
import { Icon } from '@/components/ui/icon';
import { Input, Select, Textarea, Toggle } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import type { OfferAudience, OfferType } from '@/db/schema';
import { ImageField } from './image-field';

type Offer = {
  id: string;
  title: string;
  description: string | null;
  type: OfferType;
  value: number;
  freeItemId: string | null;
  code: string | null;
  minOrder: number;
  audience: OfferAudience;
  startsAt: string | null;
  endsAt: string | null;
  usageLimit: number;
  perCustomerLimit: number;
  usedCount: number;
  isActive: boolean;
  bannerUrl: string | null;
  isPrize: boolean;
  redemptions: number;
};

type Form = {
  id: string | null;
  title: string;
  description: string;
  type: OfferType;
  value: string;
  freeItemId: string;
  code: string;
  minOrder: string;
  audience: OfferAudience;
  startsAt: string;
  endsAt: string;
  usageLimit: string;
  perCustomerLimit: string;
  isActive: boolean;
  bannerUrl: string;
  isPrize: boolean;
};

const blank = (): Form => ({
  id: null,
  title: '',
  description: '',
  type: 'percent',
  value: '10',
  freeItemId: '',
  code: '',
  minOrder: '0',
  audience: 'all',
  startsAt: '',
  endsAt: '',
  usageLimit: '0',
  perCustomerLimit: '1',
  isActive: true,
  bannerUrl: '',
  isPrize: false,
});

const toDateInput = (iso: string | null) => (iso ? iso.slice(0, 10) : '');

export function OffersManager({
  currency,
  menuItems,
}: {
  currency: string;
  menuItems: { id: string; name: string }[];
}) {
  const { toast } = useToast();
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setOffers(await api.list<Offer>('offers', undefined, setOffers));
    } catch (err) {
      if (err instanceof ApiError) toast(err.message, 'error');
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    if (!form) return;
    setBusy(true);
    setErrors({});
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        type: form.type,
        value: Number(form.value || 0),
        freeItemId: form.type === 'free_item' ? form.freeItemId : '',
        code: form.code.trim().toUpperCase(),
        minOrder: Number(form.minOrder || 0),
        audience: form.audience,
        startsAt: form.startsAt || null,
        endsAt: form.endsAt || null,
        usageLimit: Number(form.usageLimit || 0),
        perCustomerLimit: Number(form.perCustomerLimit || 0),
        isActive: form.isActive,
        bannerUrl: form.bannerUrl || null,
        isPrize: form.isPrize,
      };
      if (form.id) await api.update('offers', form.id, payload);
      else await api.create('offers', payload);
      toast(form.id ? 'Offer updated' : 'Offer created');
      setForm(null);
      await load();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fields ?? {});
        toast(err.message, 'error');
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove(offer: Offer) {
    if (
      !confirm(
        `Delete "${offer.title}"?${
          offer.redemptions > 0
            ? ` ${offer.redemptions} redemption record${offer.redemptions === 1 ? '' : 's'} will go too.`
            : ''
        }\n\nThis cannot be undone.`,
      )
    )
      return;
    try {
      await api.remove('offers', offer.id);
      toast('Offer deleted');
      await load();
    } catch (err) {
      if (err instanceof ApiError) toast(err.message, 'error');
    }
  }

  async function toggle(offer: Offer) {
    setOffers((cur) =>
      cur?.map((o) => (o.id === offer.id ? { ...o, isActive: !o.isActive } : o)) ??
      null,
    );
    try {
      await api.update('offers', offer.id, {
        title: offer.title,
        description: offer.description,
        type: offer.type,
        value: offer.type === 'flat' ? toMajor(offer.value) : offer.value,
        freeItemId: offer.freeItemId ?? '',
        code: offer.code ?? '',
        minOrder: toMajor(offer.minOrder),
        audience: offer.audience,
        startsAt: offer.startsAt,
        endsAt: offer.endsAt,
        usageLimit: offer.usageLimit,
        perCustomerLimit: offer.perCustomerLimit,
        isActive: !offer.isActive,
        bannerUrl: offer.bannerUrl,
        isPrize: offer.isPrize,
      });
    } catch (err) {
      await load();
      if (err instanceof ApiError) toast(err.message, 'error');
    }
  }

  const edit = (o: Offer) =>
    setForm({
      id: o.id,
      title: o.title,
      description: o.description ?? '',
      type: o.type,
      value: String(o.type === 'flat' ? toMajor(o.value) : o.value),
      freeItemId: o.freeItemId ?? '',
      code: o.code ?? '',
      minOrder: String(toMajor(o.minOrder)),
      audience: o.audience,
      startsAt: toDateInput(o.startsAt),
      endsAt: toDateInput(o.endsAt),
      usageLimit: String(o.usageLimit),
      perCustomerLimit: String(o.perCustomerLimit),
      isActive: o.isActive,
      bannerUrl: o.bannerUrl ?? '',
      isPrize: o.isPrize,
    });

  if (offers === null) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading offers"
        className="space-y-6 p-4 sm:p-6"
      >
        <div className="flex justify-end">
          <div className="h-11 w-32 animate-pulse rounded-control bg-border/60" />
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="card space-y-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="h-5 w-2/5 animate-pulse rounded-control bg-border/60" />
                <div className="h-6 w-16 animate-pulse rounded-pill bg-border/50" />
              </div>
              <div className="h-4 w-4/5 animate-pulse rounded-control bg-border/45" />
              <div className="h-4 w-1/2 animate-pulse rounded-control bg-border/40" />
              <div className="flex gap-2 pt-2">
                <div className="h-9 w-20 animate-pulse rounded-control bg-border/50" />
                <div className="h-9 w-20 animate-pulse rounded-control bg-border/40" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const live = offers.filter((o) => !o.isPrize);
  const prizes = offers.filter((o) => o.isPrize);

  return (
    <div className="flex min-h-[calc(100dvh-60px)] flex-col space-y-6 p-4 sm:p-6 lg:min-h-[calc(100dvh-76px)]">
      <div className="flex justify-end">
        <Button
          onClick={() => {
            setForm(blank());
            setErrors({});
          }}
        >
          <Icon name="plus" size={16} /> New offer
        </Button>
      </div>

      {live.length === 0 && prizes.length === 0 ? (
        <div className="flex flex-1 items-center justify-center py-12">
          <EmptyState
            icon="tag"
            title="No offers yet"
            body="Create a first-visit discount, a birthday treat or a win-back coupon."
          />
        </div>
      ) : (
        <>
          <Group
            title="Offers tab"
            hint="Guests see these in the Offers tab when they are eligible."
            offers={live}
            currency={currency}
            onEdit={edit}
            onToggle={toggle}
            onDelete={remove}
          />
          {prizes.length > 0 && (
            <Group
              title="Spin-to-win prizes"
              hint="Hidden from the Offers tab. Only a guest who wins them on the wheel can use them."
              offers={prizes}
              currency={currency}
              onEdit={edit}
              onToggle={toggle}
              onDelete={remove}
            />
          )}
        </>
      )}

      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        title={form?.id ? 'Edit offer' : 'New offer'}
        width="max-w-xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setForm(null)}>
              Cancel
            </Button>
            <Button loading={busy} onClick={save}>
              Save offer
            </Button>
          </>
        }
      >
        {form && (
          <div className="space-y-4">
            <Input
              label="Title"
              required
              autoFocus
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="20% off your first order"
              error={errors.title}
            />
            <Textarea
              label="Terms shown to the guest"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Valid on your first table order. Minimum ₹300."
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Discount type"
                value={form.type}
                onChange={(e) =>
                  setForm({ ...form, type: e.target.value as OfferType })
                }
              >
                <option value="percent">Percentage off</option>
                <option value="flat">Flat amount off</option>
                <option value="free_item">Free item</option>
              </Select>

              {form.type === 'free_item' ? (
                <Select
                  label="Item given away"
                  required
                  value={form.freeItemId}
                  onChange={(e) => setForm({ ...form, freeItemId: e.target.value })}
                  error={errors.freeItemId}
                >
                  <option value="">Choose an item…</option>
                  {menuItems.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  label={form.type === 'percent' ? 'Percent off' : `Amount off (${currency})`}
                  required
                  type="number"
                  min="0"
                  max={form.type === 'percent' ? '100' : undefined}
                  value={form.value}
                  onChange={(e) => setForm({ ...form, value: e.target.value })}
                  error={errors.value}
                />
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Coupon code"
                value={form.code}
                onChange={(e) =>
                  setForm({ ...form, code: e.target.value.toUpperCase() })
                }
                placeholder="FIRST20"
                hint="Leave blank for an offer the guest just taps to apply."
                error={errors.code}
                className="uppercase"
              />
              <Input
                label={`Minimum order (${currency})`}
                type="number"
                min="0"
                value={form.minOrder}
                onChange={(e) => setForm({ ...form, minOrder: e.target.value })}
                hint="0 means no minimum."
              />
            </div>

            <Select
              label="Who can use it"
              value={form.audience}
              onChange={(e) =>
                setForm({ ...form, audience: e.target.value as OfferAudience })
              }
              hint="Audience is checked against the guest's verified record."
            >
              {(
                ['all', 'new', 'returning', 'birthday', 'win_back'] as OfferAudience[]
              ).map((a) => (
                <option key={a} value={a}>
                  {AUDIENCE_LABELS[a]}
                </option>
              ))}
            </Select>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Starts"
                type="date"
                value={form.startsAt}
                onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
              />
              <Input
                label="Ends"
                type="date"
                value={form.endsAt}
                onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
                error={errors.endsAt}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Total uses allowed"
                type="number"
                min="0"
                value={form.usageLimit}
                onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
                hint="0 = unlimited."
              />
              <Input
                label="Uses per guest"
                type="number"
                min="0"
                value={form.perCustomerLimit}
                onChange={(e) =>
                  setForm({ ...form, perCustomerLimit: e.target.value })
                }
                hint="0 = unlimited."
              />
            </div>

            <ImageField
              label="Banner"
              folder="offers"
              value={form.bannerUrl}
              onChange={(url) => setForm({ ...form, bannerUrl: url })}
              aspect="aspect-[16/9]"
              hint="Optional. Shows above the offer card."
            />

            <div className="space-y-2 rounded-control border border-border p-3">
              <Toggle
                label="Active"
                checked={form.isActive}
                onChange={(v) => setForm({ ...form, isActive: v })}
              />
              <Toggle
                label="Spin-to-win prize"
                hint="Hides it from the Offers tab. Attach it to a wheel segment in Games."
                checked={form.isPrize}
                onChange={(v) => setForm({ ...form, isPrize: v })}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Group({
  title,
  hint,
  offers,
  currency,
  onEdit,
  onToggle,
  onDelete,
}: {
  title: string;
  hint: string;
  offers: Offer[];
  currency: string;
  onEdit: (o: Offer) => void;
  onToggle: (o: Offer) => void;
  onDelete: (o: Offer) => void;
}) {
  if (offers.length === 0) return null;
  return (
    <section>
      <h2 className="text-[14.5px] font-bold uppercase tracking-wide text-muted">
        {title}
      </h2>
      <p className="mb-3 text-[14px] text-muted">{hint}</p>
      <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
        {offers.map((offer) => {
          const expired = offer.endsAt && new Date(offer.endsAt) < new Date();
          const exhausted =
            offer.usageLimit > 0 && offer.usedCount >= offer.usageLimit;
          return (
            <article key={offer.id} className="card flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <span className="rounded-control bg-accent px-2 py-1 text-[13.5px] font-extrabold text-accent-fg">
                  {offer.type === 'percent'
                    ? `${offer.value}% OFF`
                    : offer.type === 'flat'
                      ? `${formatMoney(offer.value, currency)} OFF`
                      : 'FREEBIE'}
                </span>
                <button
                  onClick={() => onToggle(offer)}
                  className={cn(
                    'rounded-pill px-2.5 py-1 text-[12px] font-bold uppercase',
                    offer.isActive
                      ? 'bg-success/10 text-success'
                      : 'bg-surface-2 text-muted',
                  )}
                >
                  {offer.isActive ? 'Active' : 'Paused'}
                </button>
              </div>

              <h3 className="mt-2.5 text-[16px] font-bold leading-snug">
                {offer.title}
              </h3>
              {offer.description && (
                <p className="mt-1 line-clamp-2 text-[14px] text-muted">
                  {offer.description}
                </p>
              )}

              <dl className="mt-3 space-y-1 text-[14px] text-muted">
                <Line label="Audience" value={AUDIENCE_LABELS[offer.audience]} />
                {offer.code && <Line label="Code" value={offer.code} mono />}
                {offer.minOrder > 0 && (
                  <Line
                    label="Minimum"
                    value={formatMoney(offer.minOrder, currency)}
                  />
                )}
                <Line
                  label="Used"
                  value={`${offer.usedCount}${
                    offer.usageLimit > 0 ? ` / ${offer.usageLimit}` : ''
                  }`}
                />
                {offer.endsAt && (
                  <Line label="Ends" value={formatDate(offer.endsAt)} />
                )}
              </dl>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {expired && <Badge tone="danger">Expired</Badge>}
                {exhausted && <Badge tone="warning">Fully claimed</Badge>}
                {offer.isPrize && <Badge tone="accent">Wheel prize</Badge>}
              </div>

              <div className="mt-auto flex gap-2 pt-4">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onEdit(offer)}
                  className="flex-1"
                >
                  <Icon name="edit" size={14} /> Edit
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label={`Delete ${offer.title}`}
                  onClick={() => onDelete(offer)}
                  className="px-2.5 text-danger"
                >
                  <Icon name="trash" size={15} />
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function Line({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex justify-between gap-2">
      <dt>{label}</dt>
      <dd className={cn('font-medium text-fg', mono && 'font-mono tracking-wide')}>
        {value}
      </dd>
    </div>
  );
}
