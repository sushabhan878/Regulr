'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/admin/client';
import { formatMoney } from '@/lib/money';
import { formatDate, timeAgo } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { isBirthdayWeek } from '@/lib/offers';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty';
import { Icon } from '@/components/ui/icon';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';

type Customer = {
  id: string;
  name: string;
  mobile: string;
  email: string | null;
  dob: string | null;
  mobileVerifiedAt: string | null;
  visitCount: number;
  totalSpent: number;
  lastVisitAt: string | null;
  createdAt: string;
};

/**
 * Read when the filter runs, not when the module loads.
 *
 * As a module constant this was the month the tab was first opened. A
 * dashboard left open on the counter past midnight on the 31st went on
 * offering "birthdays this month" for the month that had just ended, which is
 * a wrong answer rather than a stale one.
 */
const birthdayMonth = () => String(new Date().getMonth() + 1);

export function CustomersTable({ currency }: { currency: string }) {
  const { toast } = useToast();
  const [rows, setRows] = useState<Customer[] | null>(null);
  const [query, setQuery] = useState('');
  const [birthdaysOnly, setBirthdaysOnly] = useState(false);

  const load = useCallback(async () => {
    try {
      const params = {
        q: query.trim() || undefined,
        birthdayMonth: birthdaysOnly ? birthdayMonth() : undefined,
      };
      setRows(await api.list<Customer>('customers', params, setRows));
    } catch (err) {
      if (err instanceof ApiError) toast(err.message, 'error');
    }
  }, [query, birthdaysOnly, toast]);

  useEffect(() => {
    // Wait for a pause in typing before searching, but not for the first,
    // unfiltered load: that one should start the moment the screen opens.
    const t = setTimeout(load, query.trim() ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, query]);

  async function erase(customer: Customer) {
    if (
      !confirm(
        `Delete ${customer.name} (+${customer.mobile}) and remove their personal details from orders?\n\n` +
          'Sales records will keep their items and amounts. Deletion is permanent.',
      )
    )
      return;
    try {
      await api.remove('customers', customer.id);
      toast('Customer record deleted');
      await load();
    } catch (err) {
      if (err instanceof ApiError) toast(err.message, 'error');
    }
  }

  const totalSpend = rows?.reduce((s, c) => s + c.totalSpent, 0) ?? 0;

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
            <Icon name="search" size={16} />
          </span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, mobile or email"
            aria-label="Search customers"
            className="field py-2.5 pl-10"
          />
        </div>

        <button
          onClick={() => setBirthdaysOnly((v) => !v)}
          className={cn('chip tap', birthdaysOnly && 'chip-active')}
        >
          <Icon name="cake" size={14} className="mr-1 inline" />
          Birthdays this month
        </button>

        <a
          href="/api/admin/customers/export"
          className="btn-secondary px-3 py-2.5 text-[14.5px]"
          download
        >
          <Icon name="download" size={15} /> Export CSV
        </a>
      </div>

      {rows === null ? (
        <div className="flex justify-center py-16 text-muted">
          <Spinner />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon="users"
          title={query || birthdaysOnly ? 'No match' : 'No customers yet'}
          body={
            query || birthdaysOnly
              ? 'Try a different search.'
              : 'Every verified guest who orders shows up here automatically.'
          }
        />
      ) : (
        <>
          <p className="mb-2 text-[14px] text-muted">
            {rows.length} customer{rows.length === 1 ? '' : 's'} ·{' '}
            {formatMoney(totalSpend, currency)} lifetime value
          </p>

          <div className="card overflow-x-auto">
            <table className="w-full min-w-[720px] text-[15px]">
              <thead>
                <tr className="border-b border-border text-left text-[12px] uppercase tracking-wide text-muted">
                  <Th>Guest</Th>
                  <Th>Contact</Th>
                  <Th>Birthday</Th>
                  <Th className="text-right">Visits</Th>
                  <Th className="text-right">Spent</Th>
                  <Th>Last visit</Th>
                  <Th />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((c) => (
                  <tr key={c.id} className="hover:bg-surface-2">
                    <Td>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{c.name}</span>
                        {isBirthdayWeek(c.dob) && (
                          <Badge tone="accent" icon="cake">
                            This week
                          </Badge>
                        )}
                        {!c.mobileVerifiedAt && (
                          <Badge tone="warning">Unverified</Badge>
                        )}
                      </div>
                    </Td>
                    <Td>
                      <a
                        href={`tel:+${c.mobile}`}
                        className="tabular-nums text-accent"
                      >
                        +{c.mobile}
                      </a>
                      {c.email && (
                        <a href={`mailto:${c.email}`} className="block max-w-[220px] truncate text-[12.5px] text-muted hover:text-fg">
                          {c.email}
                        </a>
                      )}
                    </Td>
                    <Td className="text-muted">
                      {c.dob
                        ? new Date(c.dob).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                          })
                        : '—'}
                    </Td>
                    <Td className="text-right font-medium tabular-nums">
                      {c.visitCount}
                    </Td>
                    <Td className="text-right font-medium tabular-nums">
                      {formatMoney(c.totalSpent, currency)}
                    </Td>
                    <Td className="text-muted">
                      {c.lastVisitAt ? timeAgo(c.lastVisitAt) : formatDate(c.createdAt)}
                    </Td>
                    <Td className="text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        aria-label={`Delete ${c.name}`}
                        onClick={() => erase(c)}
                        className="px-2 text-danger"
                      >
                        <Icon name="trash" size={14} />
                      </Button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-3 text-[13.5px] text-muted">
            Deleting a customer also removes their orders. Keep that for genuine
            data-deletion requests under the DPDP Act.
          </p>
        </>
      )}
    </div>
  );
}

function Th({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return <th className={cn('px-3 py-2.5 font-semibold', className)}>{children}</th>;
}

function Td({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return <td className={cn('px-3 py-2.5', className)}>{children}</td>;
}
