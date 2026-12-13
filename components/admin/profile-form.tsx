'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, ApiError } from '@/lib/admin/client';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Input, Select, Textarea, Toggle } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import type { OpeningHours, Restaurant } from '@/db/schema';

const DAYS: { key: keyof OpeningHours; label: string }[] = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
];

const DEFAULT_DAY = { open: '11:00', close: '23:00', closed: false };

const SOCIALS = ['instagram', 'facebook', 'whatsapp', 'website', 'zomato', 'swiggy'];

export function ProfileForm({ restaurant }: { restaurant: Restaurant }) {
  const router = useRouter();
  const { toast } = useToast();

  const [name, setName] = useState(restaurant.name);
  const [tagline, setTagline] = useState(restaurant.tagline ?? '');
  const [phone, setPhone] = useState(restaurant.phone ?? '');
  const [email, setEmail] = useState(restaurant.email ?? '');
  const [address, setAddress] = useState(restaurant.address ?? '');
  const [currency, setCurrency] = useState(restaurant.currency);
  const [taxPercent, setTaxPercent] = useState(String(restaurant.taxPercent));
  const [hours, setHours] = useState<OpeningHours>(() => {
    const base = {} as OpeningHours;
    for (const d of DAYS) {
      base[d.key] = restaurant.hours?.[d.key] ?? { ...DEFAULT_DAY };
    }
    return base;
  });
  const [social, setSocial] = useState<Record<string, string>>(
    restaurant.social ?? {},
  );
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function setDay(key: keyof OpeningHours, patch: Partial<OpeningHours['mon']>) {
    setHours((cur) => ({ ...cur, [key]: { ...cur[key], ...patch } }));
  }

  async function save() {
    setBusy(true);
    setErrors({});
    try {
      await api.put('restaurant', {
        name: name.trim(),
        tagline: tagline.trim() || null,
        phone: phone.trim() || null,
        email: email.trim(),
        address: address.trim() || null,
        currency,
        taxPercent: Number(taxPercent || 0),
        hours,
        social: Object.fromEntries(
          Object.entries(social).filter(([, v]) => v.trim().length > 0),
        ),
      });
      toast('Profile saved');
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fields ?? {});
        toast(err.message, 'error');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    // A fragment: these sections are laid straight into the Profile page's
    // grid, two to a row on wide screens.
    <>
      <section className="card min-w-0 space-y-4 p-4">
        <h2 className="text-[14.5px] font-bold uppercase tracking-wide text-muted">
          Restaurant
        </h2>

        <Input
          label="Name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />
        <Input
          label="Tagline"
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          placeholder="North Indian comfort food, done properly"
          hint="Shown under the name on the guest app."
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
          />
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="hello@restaurant.com"
            hint="Used on the privacy notice for deletion requests."
            error={errors.email}
          />
        </div>
        <Textarea
          label="Address"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="14 Park Street, Kolkata 700016"
        />
      </section>

      <section className="card min-w-0 p-4">
        <h2 className="mb-3 text-[14.5px] font-bold uppercase tracking-wide text-muted">
          Opening hours
        </h2>
        <ul className="space-y-1.5">
          {DAYS.map((day) => {
            const value = hours[day.key];
            return (
              <li
                key={day.key}
                // From tablet width a grid, so the two time fields share the
                // width that is left and a day stays on one line even in the
                // half-width column on a laptop; on a phone it wraps instead.
                className="flex flex-wrap items-center gap-2 rounded-control border border-border px-3 py-2 sm:grid sm:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)_auto] sm:gap-1.5"
              >
                {/* Short day names only in that half-width column (xl to
                    2xl), where "Wednesday" would squeeze the times. */}
                <span
                  className="w-[86px] text-[14.5px] font-medium xl:w-9 2xl:w-[86px]"
                  title={day.label}
                >
                  <span className="xl:hidden 2xl:inline">{day.label}</span>
                  <span className="hidden xl:inline 2xl:hidden" aria-hidden="true">
                    {day.label.slice(0, 3)}
                  </span>
                </span>
                <input
                  type="time"
                  aria-label={`${day.label} opening time`}
                  value={value.open}
                  disabled={value.closed}
                  onChange={(e) => setDay(day.key, { open: e.target.value })}
                  className="field w-[118px] px-2.5 py-1.5 text-[14.5px] disabled:opacity-40 sm:w-auto sm:min-w-0"
                />
                <span className="text-muted">to</span>
                <input
                  type="time"
                  aria-label={`${day.label} closing time`}
                  value={value.close}
                  disabled={value.closed}
                  onChange={(e) => setDay(day.key, { close: e.target.value })}
                  className="field w-[118px] px-2.5 py-1.5 text-[14.5px] disabled:opacity-40 sm:w-auto sm:min-w-0"
                />
                <div className="ml-auto sm:ml-0 sm:justify-self-end">
                  <Toggle
                    label="Closed"
                    checked={value.closed}
                    onChange={(v) => setDay(day.key, { closed: v })}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card min-w-0 space-y-4 p-4">
        <h2 className="text-[14.5px] font-bold uppercase tracking-wide text-muted">
          Billing
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          >
            <option value="INR">Indian rupee (₹)</option>
            <option value="USD">US dollar ($)</option>
            <option value="EUR">Euro (€)</option>
            <option value="GBP">Pound sterling (£)</option>
            <option value="AED">UAE dirham</option>
          </Select>
          <Input
            label="GST / tax %"
            type="number"
            min="0"
            max="40"
            value={taxPercent}
            onChange={(e) => setTaxPercent(e.target.value)}
            hint="Added to the bill after any discount."
            error={errors.taxPercent}
          />
        </div>
        <p className="flex items-start gap-2 rounded-control bg-surface-2 p-3 text-[14px] text-muted">
          <Icon name="info" size={15} className="mt-0.5" />
          Payment happens at the counter. Prices already entered in the menu are
          not converted when you change the currency.
        </p>
      </section>

      <section className="card min-w-0 p-4">
        <h2 className="mb-3 text-[14.5px] font-bold uppercase tracking-wide text-muted">
          Links
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {SOCIALS.map((key) => (
            <Input
              key={key}
              label={key[0].toUpperCase() + key.slice(1)}
              value={social[key] ?? ''}
              onChange={(e) => setSocial({ ...social, [key]: e.target.value })}
              placeholder="https://..."
            />
          ))}
        </div>
      </section>

      <div className="xl:col-span-2">
        <Button loading={busy} onClick={save}>
          Save profile
        </Button>
      </div>
    </>
  );
}
