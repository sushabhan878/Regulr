'use client';

import { useEffect, useState } from 'react';
import { ApiError, api } from '@/lib/admin/client';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';

type Account = {
  email: string;
  name: string | null;
  role: 'owner' | 'manager' | 'staff';
  isPlatformAdmin: boolean;
  current: string;
  restaurants: { id: string; name: string; slug: string; role: string }[];
};

type TeamMember = {
  membershipId: string;
  userId: string;
  email: string;
  name: string | null;
  role: 'owner' | 'manager' | 'staff';
  lastLoginAt: string | null;
};

const ROLE_LABEL = {
  owner: 'Owner',
  manager: 'Manager',
  staff: 'Staff',
} as const;

/**
 * A starting password that is easy to read out, not one to invent on the spot.
 *
 * It used to be one of six words and four digits - about 54,000 possibilities,
 * roughly 16 bits, drawn from Math.random(), which is not meant for this. The
 * login limiter made that hard to attack online, but nothing forces the person
 * to change it, so it can quietly become a permanent password; and against a
 * leaked hash, 54,000 candidates is no wait at all. Four words from this list
 * plus four digits is about 35 bits - still a thing you can read down a phone,
 * and some eight billion times more work to guess.
 */
const PASSWORD_WORDS = [
  'amber', 'anise', 'basil', 'birch', 'cedar', 'chilli', 'cinnamon', 'clove',
  'cocoa', 'copper', 'cumin', 'ember', 'fennel', 'ginger', 'harvest', 'hazel',
  'indigo', 'jasmine', 'juniper', 'lentil', 'lychee', 'mango', 'maple', 'millet',
  'nutmeg', 'olive', 'papaya', 'pepper', 'quince', 'saffron', 'sage', 'sesame',
  'sorrel', 'sumac', 'tamarind', 'thyme', 'turmeric', 'vanilla', 'walnut', 'willow',
];

function suggestPassword(): string {
  // Modulo bias over a 32-bit draw is about one part in a hundred million here,
  // which is far below anything that matters for a password of this size.
  const draw = (n: number) => {
    const slot = new Uint32Array(1);
    crypto.getRandomValues(slot);
    return slot[0] % n;
  };
  const words = Array.from(
    { length: 4 },
    () => PASSWORD_WORDS[draw(PASSWORD_WORDS.length)],
  );
  return `${words.join('-')}-${1000 + draw(9000)}`;
}

const ROLE_HELP = {
  owner: 'Everything, including the team and billing.',
  manager: 'Everything except managing the team.',
  staff: 'Can work the order board, but not change the menu or settings.',
} as const;

/**
 * Your own account and, for an owner, everyone else who can sign in.
 *
 * This is what replaced the shared password in the .env file: each person has
 * their own login, and removing someone is removing one row rather than
 * changing a secret that everybody has to be told again.
 */
export function AccountCard({ accountName }: { accountName?: string | null }) {
  const { toast } = useToast();

  const [account, setAccount] = useState<Account | null>(null);
  const [team, setTeam] = useState<TeamMember[] | null>(null);
  const [name, setName] = useState(accountName ?? '');
  const [savingName, setSavingName] = useState(false);

  const [changing, setChanging] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [resetting, setResetting] = useState<TeamMember | null>(null);

  useEffect(() => {
    void api
      .get<{ data: Account }>('account')
      .then((r) => {
        setAccount(r.data);
        setName(r.data.name ?? '');
        if (r.data.role === 'owner') void loadTeam();
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadTeam = () =>
    api
      .get<{ data: TeamMember[] }>('team')
      .then((r) => setTeam(r.data))
      .catch(() => {});

  async function saveName() {
    setSavingName(true);
    try {
      await api.patch('account', { name });
      toast('Name saved.');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not save.', 'error');
    } finally {
      setSavingName(false);
    }
  }

  async function removeMember(m: TeamMember) {
    if (
      !window.confirm(
        `Remove ${m.name || m.email}? They lose access to this restaurant immediately.`,
      )
    ) {
      return;
    }
    try {
      await api.del(`team/${m.membershipId}`);
      toast('Removed.');
      void loadTeam();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not remove.', 'error');
    }
  }

  return (
    <>
      <section
        id="account"
        className={cn(
          'card min-w-0 scroll-mt-6 space-y-4 p-4',
          // Only owners see the Team card beside this one; for everyone else
          // there is nothing to share the row with.
          account && account.role !== 'owner' && 'xl:col-span-2',
        )}
      >
        <header className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
            <Icon name="user" size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[15.5px] font-bold uppercase tracking-wide">Your account</h2>
            <p className="mt-0.5 text-[14px] text-muted">
              {account ? account.email : 'Loading...'}
              {account && (
                <span className="ml-2 rounded-pill bg-surface-2 px-2 py-0.5 text-[12.5px] font-semibold">
                  {ROLE_LABEL[account.role]}
                </span>
              )}
            </p>
          </div>
        </header>

        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <Input
            label="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="How the team knows you"
          />
          <Button
            variant="secondary"
            onClick={saveName}
            loading={savingName}
            disabled={!name.trim()}
            className="sm:w-auto"
          >
            Save
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <button
            type="button"
            onClick={() => setChanging(true)}
            className="btn-secondary px-3 py-2 text-[14.5px]"
          >
            <Icon name="settings" size={15} /> Change password
          </button>
          {account && account.restaurants.length > 1 && (
            <span className="flex items-center gap-1.5 text-[14px] text-muted">
              <Icon name="store" size={15} />
              {account.restaurants.length} restaurants on this login
            </span>
          )}
        </div>
      </section>

      {/* The team. Owners only: a manager cannot grant access. */}
      {account?.role === 'owner' && (
        <section className="card min-w-0 space-y-4 p-4">
          <header className="flex items-start gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
              <Icon name="users" size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[15.5px] font-bold uppercase tracking-wide">Team</h2>
              <p className="mt-0.5 text-[14px] text-muted">
                Who can sign into this restaurant&rsquo;s dashboard
              </p>
            </div>
            <button
              type="button"
              onClick={() => setInviting(true)}
              className="btn-secondary shrink-0 px-3 py-2 text-[14.5px]"
            >
              <Icon name="plus" size={15} /> Add person
            </button>
          </header>

          <ul className="divide-y divide-border">
            {(team ?? []).map((m) => (
              <li key={m.membershipId} className="flex items-center gap-3 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-surface-2 text-[13.5px] font-bold">
                  {(m.name || m.email).slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold leading-tight">
                    {m.name || m.email}
                  </span>
                  <span className="block truncate text-[13.5px] text-muted">
                    {m.name ? m.email : ROLE_HELP[m.role]}
                  </span>
                </span>
                <span
                  className={cn(
                    'shrink-0 rounded-pill px-2 py-0.5 text-[12.5px] font-semibold',
                    m.role === 'owner'
                      ? 'bg-accent-soft text-accent'
                      : 'bg-surface-2 text-muted',
                  )}
                >
                  {ROLE_LABEL[m.role]}
                </span>
                <span className="hidden w-28 shrink-0 text-right text-[13px] text-muted sm:block">
                  {m.lastLoginAt
                    ? new Date(m.lastLoginAt).toLocaleDateString()
                    : 'Never signed in'}
                </span>
                <button
                  type="button"
                  onClick={() => setResetting(m)}
                  aria-label={`Reset the password for ${m.name || m.email}`}
                  title="Reset password"
                  className="tap shrink-0 rounded-control p-2 text-muted hover:bg-surface-2 hover:text-fg"
                >
                  <Icon name="refresh" size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => void removeMember(m)}
                  aria-label={`Remove ${m.name || m.email}`}
                  className="tap shrink-0 rounded-control p-2 text-muted hover:bg-danger/10 hover:text-danger"
                >
                  <Icon name="trash" size={15} />
                </button>
              </li>
            ))}
            {team?.length === 0 && (
              <li className="py-3 text-[14.5px] text-muted">
                Just you, for now.
              </li>
            )}
          </ul>
        </section>
      )}

      {changing && <PasswordModal onClose={() => setChanging(false)} />}
      {resetting && (
        <ResetModal
          member={resetting}
          onClose={() => setResetting(null)}
          onDone={() => {
            setResetting(null);
            void loadTeam();
          }}
        />
      )}
      {inviting && (
        <InviteModal
          onClose={() => setInviting(false)}
          onDone={() => {
            setInviting(false);
            void loadTeam();
          }}
        />
      )}
    </>
  );
}

/* ----------------------------- change password --------------------------- */

function PasswordModal({ onClose }: { onClose: () => void }) {
  const { toast } = useToast();
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirm) {
      setError('The two new passwords do not match.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.post('account/password', { currentPassword, newPassword });
      // The server drops the session on purpose, so signing in again is the
      // proof the new password took.
      toast('Password changed. Please sign in again.');
      window.location.href = '/admin/login';
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not change the password.',
      );
      setBusy(false);
    }
  }

  return (
    <Modal open title="Change password" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3.5">
        <Input
          label="Current password"
          type="password"
          required
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrent(e.target.value)}
        />
        <Input
          label="New password"
          type="password"
          required
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNew(e.target.value)}
          hint="At least 8 characters, with a letter and a number."
        />
        <Input
          label="New password again"
          type="password"
          required
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />

        {error && (
          <p className="flex items-start gap-1.5 rounded-control bg-danger/10 p-3 text-[14.5px] text-danger">
            <Icon name="alert" size={15} className="mt-0.5" />
            {error}
          </p>
        )}

        <div className="flex gap-2 pt-1">
          <Button type="submit" loading={busy}>
            Change password
          </Button>
          <Button variant="ghost" type="button" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* -------------------------------- add person ----------------------------- */

function InviteModal({
  onClose,
  onDone,
}: {
  onClose: () => void;
  onDone: () => void;
}) {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'owner' | 'manager' | 'staff'>('manager');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);


  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<{ message: string }>('team', {
        email,
        name: name || undefined,
        role,
        password,
      });
      toast(res.message);
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add them.');
      setBusy(false);
    }
  }

  return (
    <Modal open title="Add someone to the team" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3.5">
        <Input
          label="Their email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="chef@restaurant.com"
        />
        <Input
          label="Their name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Optional"
        />
        <div>
          <span className="label block">What they can do</span>
          <div
            role="radiogroup"
            aria-label="What they can do"
            className="grid grid-cols-3 gap-2"
          >
            {(['staff', 'manager', 'owner'] as const).map((r) => {
              const active = role === r;
              return (
                <button
                  key={r}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setRole(r)}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-control border px-3 py-2.5 text-[14.5px] font-semibold capitalize transition',
                    active
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-border bg-surface-2 text-muted hover:border-muted/60 hover:text-fg',
                  )}
                >
                  {active && <Icon name="check" size={14} strokeWidth={2.8} />}
                  {r}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[13px] text-muted">{ROLE_HELP[role]}</p>
        </div>

        <div>
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <Input
                label="Starting password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                hint="Share it with them, and ask them to change it after signing in."
              />
            </div>
            <button
              type="button"
              onClick={() => setPassword(suggestPassword())}
              className="btn-secondary mb-[26px] shrink-0 px-3 py-2 text-[14.5px]"
            >
              <Icon name="refresh" size={15} /> Suggest
            </button>
          </div>
        </div>

        {error && (
          <p className="flex items-start gap-1.5 rounded-control bg-danger/10 p-3 text-[14.5px] text-danger">
            <Icon name="alert" size={15} className="mt-0.5" />
            {error}
          </p>
        )}

        <div className="flex gap-2 pt-1">
          <Button type="submit" loading={busy}>
            Add to team
          </Button>
          <Button variant="ghost" type="button" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------------------------- reset for someone -------------------------- */

/**
 * An owner sends a reset link to a team member.
 */
function ResetModal({
  member,
  onClose,
  onDone,
}: {
  member: TeamMember;
  onClose: () => void;
  onDone: () => void;
}) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<{ message: string }>(
        `team/${member.membershipId}/password`,
        {},
      );
      toast(res.message);
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reset it.');
      setBusy(false);
    }
  }

  return (
    <Modal open title={`Reset password for ${member.name || member.email}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3.5">
        <p className="text-[14.5px] text-muted">
          Send a one-time link to {member.email}. They can choose a new password from their inbox.
        </p>

        {error && (
          <p className="flex items-start gap-1.5 rounded-control bg-danger/10 p-3 text-[14.5px] text-danger">
            <Icon name="alert" size={15} className="mt-0.5" />
            {error}
          </p>
        )}

        <div className="flex gap-2 pt-1">
          <Button type="submit" loading={busy}>
            Send reset link
          </Button>
          <Button variant="ghost" type="button" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}
