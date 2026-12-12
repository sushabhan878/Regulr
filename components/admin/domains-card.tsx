'use client';

import { useEffect, useState } from 'react';
import { ApiError, api } from '@/lib/admin/client';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Input, Select } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';

type Surface = 'menu' | 'admin' | 'site';

/** The TXT record an owner must add. Named DnsRecord so it does not
    shadow TypeScript's own Record. */
type DnsRecord = { name: string; type: 'TXT'; value: string };

type DomainRow = {
  id: string;
  hostname: string;
  surface: Surface;
  verified: boolean;
  isPrimary: boolean;
  record: DnsRecord;
};

type Payload = {
  slug: string;
  platformDomain: string | null;
  provided: { menu: string | null; admin: string | null; site: string | null };
  live: { menu: string; admin: string; site: string | null };
  domains: DomainRow[];
};

const SURFACE_LABEL: Record<Surface, string> = {
  menu: 'Guest menu',
  admin: 'Dashboard',
  site: 'Website',
};

const SURFACE_HINT: Record<Surface, string> = {
  menu: 'Guests scanning a QR code land here.',
  admin: 'You and your team sign in here.',
  site: 'Your public website. Often the plain domain, or www.',
};

const SURFACE_ICON: Record<Surface, 'utensils' | 'settings' | 'store'> = {
  menu: 'utensils',
  admin: 'settings',
  site: 'store',
};

/**
 * The two addresses this restaurant answers on, and the owner's own domains.
 *
 * Worth being plain about what is going on here, because it is the part people
 * get wrong: the platform addresses always work and need nothing. A custom
 * domain is extra, needs two DNS records, and does not go live until the TXT
 * record proves the owner actually controls the name.
 */
export function DomainsCard() {
  const { toast } = useToast();
  const [data, setData] = useState<Payload | null>(null);
  const [adding, setAdding] = useState(false);
  const [checking, setChecking] = useState<string | null>(null);
  const [showing, setShowing] = useState<DomainRow | null>(null);

  const load = () =>
    api
      .get<{ data: Payload }>('domains')
      .then((r) => setData(r.data))
      .catch(() => {});

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copy = (text: string, what: string) => {
    void navigator.clipboard?.writeText(text).then(
      () => toast(`${what} copied.`),
      () => toast('Could not copy.', 'error'),
    );
  };

  async function verify(d: DomainRow) {
    setChecking(d.id);
    try {
      const res = await api.post<{
        status: 'verified' | 'pending';
        message?: string;
      }>(`domains/${d.id}/verify`);
      toast(res.message ?? 'Checked.', res.status === 'verified' ? 'success' : 'error');
      if (res.status === 'verified') await load();
      else setShowing(d);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not check.', 'error');
    } finally {
      setChecking(null);
    }
  }

  async function makePrimary(d: DomainRow) {
    try {
      await api.post(`domains/${d.id}/primary`);
      toast(`${d.hostname} is now the main address. Reprint your QR codes.`);
      await load();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not change it.', 'error');
    }
  }

  async function disconnect(d: DomainRow) {
    if (
      !window.confirm(
        `Disconnect ${d.hostname}? Anyone using it will stop reaching your ${SURFACE_LABEL[d.surface].toLowerCase()}.`,
      )
    ) {
      return;
    }
    try {
      await api.del(`domains/${d.id}`);
      toast('Disconnected.');
      await load();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not disconnect.', 'error');
    }
  }

  return (
    <>
      <section id="addresses" className="card scroll-mt-6 space-y-4 p-4">
        <header className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
            <Icon name="external-link" size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[15.5px] font-bold uppercase tracking-wide">
              Web addresses
            </h2>
            <p className="mt-0.5 text-[14px] text-muted">
              Where guests and your team find you
            </p>
          </div>
        </header>

        {/* What is live right now */}
        <div className="grid gap-2 sm:grid-cols-3">
          {(['menu', 'admin', 'site'] as const).map((surface) => {
            const url = data?.live[surface];
            // The website address only exists once there is a platform domain
            // or the owner has connected one of their own. Showing an empty
            // card would read as something broken.
            if (surface === 'site' && data && !url) return null;
            const custom = data?.domains.some(
              (d) => d.surface === surface && d.verified,
            );
            return (
              <div
                key={surface}
                className="rounded-control border border-border p-3"
              >
                <span className="flex items-center gap-1.5 text-[12.5px] font-semibold uppercase tracking-wide text-muted">
                  <Icon name={SURFACE_ICON[surface]} size={13} />
                  {SURFACE_LABEL[surface]}
                </span>
                <p className="mt-1.5 break-all font-mono text-[13.5px] font-semibold">
                  {url ?? '...'}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  {url && (
                    <button
                      type="button"
                      onClick={() => copy(url, 'Address')}
                      className="btn-ghost px-2 py-1 text-[13px]"
                    >
                      <Icon name="copy" size={13} /> Copy
                    </button>
                  )}
                  {url && (
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-ghost px-2 py-1 text-[13px]"
                    >
                      <Icon name="external-link" size={13} /> Open
                    </a>
                  )}
                  <span className="ml-auto text-[12px] text-muted">
                    {custom ? 'your domain' : 'provided'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* The addresses we always provide */}
        {data?.platformDomain ? (
          <p className="rounded-control bg-surface-2 p-3 text-[13.5px] leading-relaxed text-muted">
            We always keep{' '}
            <code className="font-mono text-[12.5px] text-fg">
              {data.provided.menu}
            </code>{' '}
            ,{' '}
            <code className="font-mono text-[12.5px] text-fg">
              {data.provided.admin}
            </code>{' '}
            and{' '}
            <code className="font-mono text-[12.5px] text-fg">
              {data.provided.site}
            </code>{' '}
            working, even after you connect your own domain. Nothing to set up.
          </p>
        ) : (
          <p className="rounded-control border border-warning/30 bg-warning/10 p-3 text-[13.5px] leading-relaxed">
            <strong className="font-semibold">Running on one address.</strong>{' '}
            Set <code className="font-mono text-[12.5px]">PLATFORM_DOMAIN</code>{' '}
            in the server&rsquo;s environment to give every restaurant its own
            pair of addresses. Until then this deployment serves one restaurant.
          </p>
        )}

        {/* Custom domains */}
        <div className="border-t border-border pt-4">
          <div className="flex items-center gap-2">
            <h3 className="text-[14.5px] font-bold">Your own domain</h3>
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="btn-secondary ml-auto px-3 py-1.5 text-[14px]"
            >
              <Icon name="plus" size={14} /> Connect
            </button>
          </div>

          {data && data.domains.length === 0 && (
            <p className="mt-2 text-[14px] text-muted">
              Have a domain already? Connect it and your menu can live at
              something like{' '}
              <code className="font-mono text-[12.5px]">menu.yourplace.com</code>.
            </p>
          )}

          <ul className="mt-2 divide-y divide-border">
            {(data?.domains ?? []).map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-2 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block break-all font-mono text-[14px] font-semibold">
                    {d.hostname}
                  </span>
                  <span className="block text-[13px] text-muted">
                    {SURFACE_LABEL[d.surface]}
                    {d.isPrimary && d.verified && ' · main address'}
                  </span>
                </span>

                <span
                  className={cn(
                    'shrink-0 rounded-pill px-2 py-0.5 text-[12.5px] font-semibold',
                    d.verified
                      ? 'bg-success/15 text-success'
                      : 'bg-warning/15 text-warning',
                  )}
                >
                  {d.verified ? 'Live' : 'Awaiting DNS'}
                </span>

                {!d.verified && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowing(d)}
                      className="btn-ghost shrink-0 px-2 py-1.5 text-[13.5px]"
                    >
                      Setup
                    </button>
                    <button
                      type="button"
                      onClick={() => void verify(d)}
                      disabled={checking === d.id}
                      className="btn-secondary shrink-0 px-3 py-1.5 text-[13.5px]"
                    >
                      {checking === d.id ? 'Checking...' : 'Check now'}
                    </button>
                  </>
                )}

                {d.verified && !d.isPrimary && (
                  <button
                    type="button"
                    onClick={() => void makePrimary(d)}
                    className="btn-ghost shrink-0 px-2 py-1.5 text-[13.5px]"
                  >
                    Make main
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void disconnect(d)}
                  aria-label={`Disconnect ${d.hostname}`}
                  className="tap shrink-0 rounded-control p-2 text-muted hover:bg-danger/10 hover:text-danger"
                >
                  <Icon name="trash" size={15} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {adding && (
        <AddDomainModal
          onClose={() => setAdding(false)}
          onAdded={(d) => {
            setAdding(false);
            void load();
            setShowing(d);
          }}
        />
      )}

      {showing && (
        <SetupModal
          domain={showing}
          platformHost={data?.provided[showing.surface] ?? null}
          onClose={() => setShowing(null)}
          onCopy={copy}
          onVerify={() => void verify(showing)}
          checking={checking === showing.id}
        />
      )}
    </>
  );
}

/* ------------------------------- connect --------------------------------- */

function AddDomainModal({
  onClose,
  onAdded,
}: {
  onClose: () => void;
  onAdded: (d: DomainRow) => void;
}) {
  const [hostname, setHostname] = useState('');
  const [surface, setSurface] = useState<Surface>('menu');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<{ domain: DomainRow }>('domains', {
        hostname,
        surface,
      });
      onAdded(res.domain);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add it.');
      setBusy(false);
    }
  }

  return (
    <Modal open title="Connect your domain" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3.5">
        <p className="text-[14.5px] leading-relaxed text-muted">
          Use a subdomain you control, not your main website address — pointing
          <code className="mx-1 font-mono text-[12.5px]">yourplace.com</code>
          itself here would take your existing site offline.
        </p>

        <Input
          label="Domain"
          required
          value={hostname}
          onChange={(e) => setHostname(e.target.value)}
          placeholder="menu.yourplace.com"
          hint="Lower case, no http:// and no trailing slash."
        />

        <Select
          label="What it should serve"
          value={surface}
          onChange={(e) => setSurface(e.target.value as Surface)}
          hint={SURFACE_HINT[surface]}
        >
          <option value="menu">Guest menu</option>
          <option value="admin">Dashboard</option>
          <option value="site">Website</option>
        </Select>

        {error && (
          <p className="flex items-start gap-1.5 rounded-control bg-danger/10 p-3 text-[14.5px] text-danger">
            <Icon name="alert" size={15} className="mt-0.5" />
            {error}
          </p>
        )}

        <div className="flex gap-2 pt-1">
          <Button type="submit" loading={busy}>
            Add and show DNS steps
          </Button>
          <Button variant="ghost" type="button" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* -------------------------------- DNS steps ------------------------------ */

function SetupModal({
  domain,
  platformHost,
  onClose,
  onCopy,
  onVerify,
  checking,
}: {
  domain: DomainRow;
  platformHost: string | null;
  onClose: () => void;
  onCopy: (text: string, what: string) => void;
  onVerify: () => void;
  checking: boolean;
}) {
  const target = platformHost ?? 'your-platform-address';

  return (
    <Modal open title={`Set up ${domain.hostname}`} onClose={onClose} width="max-w-xl">
      <div className="space-y-4">
        <p className="text-[14.5px] leading-relaxed text-muted">
          Add these two records at whoever manages your domain&rsquo;s DNS —
          GoDaddy, Cloudflare, Namecheap and so on. The first proves the domain
          is yours; the second sends visitors here.
        </p>

        <Row
          step={1}
          label="Proves you own it"
          type="TXT"
          name={domain.record.name}
          value={domain.record.value}
          onCopy={onCopy}
        />
        <Row
          step={2}
          label="Sends visitors here"
          type="CNAME"
          name={domain.hostname}
          value={target}
          onCopy={onCopy}
          note="Some providers want only the first part of the name, without your domain on the end."
        />

        <p className="rounded-control bg-surface-2 p-3 text-[13.5px] leading-relaxed text-muted">
          DNS changes usually show up within a few minutes, sometimes up to an
          hour. Your provided address keeps working the whole time, so nothing
          goes down while you wait.
        </p>

        <div className="flex gap-2">
          <Button onClick={onVerify} loading={checking}>
            Check DNS now
          </Button>
          <Button variant="ghost" onClick={onClose}>
            I&rsquo;ll do this later
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function Row({
  step,
  label,
  type,
  name,
  value,
  onCopy,
  note,
}: {
  step: number;
  label: string;
  type: string;
  name: string;
  value: string;
  onCopy: (text: string, what: string) => void;
  note?: string;
}) {
  return (
    <div className="rounded-control border border-border p-3">
      <span className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-muted">
        <span className="flex h-5 w-5 items-center justify-center rounded-pill bg-accent text-[11.5px] text-accent-fg">
          {step}
        </span>
        {label}
      </span>

      <dl className="mt-2.5 space-y-2">
        <Cell term="Type" value={type} />
        <Cell term="Name" value={name} onCopy={onCopy} />
        <Cell term="Value" value={value} onCopy={onCopy} />
      </dl>

      {note && <p className="mt-2 text-[12.5px] leading-snug text-muted">{note}</p>}
    </div>
  );
}

function Cell({
  term,
  value,
  onCopy,
}: {
  term: string;
  value: string;
  onCopy?: (text: string, what: string) => void;
}) {
  return (
    <div className="flex items-start gap-2">
      <dt className="w-12 shrink-0 pt-0.5 text-[13px] text-muted">{term}</dt>
      <dd className="min-w-0 flex-1 break-all font-mono text-[13px]">{value}</dd>
      {onCopy && (
        <button
          type="button"
          onClick={() => onCopy(value, term)}
          aria-label={`Copy ${term}`}
          className="tap shrink-0 rounded-control p-1 text-muted hover:text-fg"
        >
          <Icon name="copy" size={14} />
        </button>
      )}
    </div>
  );
}
