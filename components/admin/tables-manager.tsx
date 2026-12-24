'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/admin/client';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty';
import { Icon } from '@/components/ui/icon';
import { Input, Toggle } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { QrCode, downloadQr } from './qr-code';

type Table = {
  id: string;
  number: number;
  label: string | null;
  qrToken: string;
  isActive: boolean;
  orderCount: number;
};

type Form = {
  id: string | null;
  number: string;
  label: string;
  isActive: boolean;
};

export function TablesManager({ baseUrl }: { baseUrl: string }) {
  const { toast } = useToast();
  const [tables, setTables] = useState<Table[] | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [bulk, setBulk] = useState<{ from: string; to: string } | null>(null);
  const [preview, setPreview] = useState<Table | null>(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Fall back to the current origin if NEXT_PUBLIC_APP_URL was not set.
  const origin =
    baseUrl || (typeof window !== 'undefined' ? window.location.origin : '');
  const qrUrl = (t: Table) => `${origin}/?table=${t.qrToken}`;

  const load = useCallback(async () => {
    try {
      setTables(await api.list<Table>('tables', undefined, setTables));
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
        number: Number(form.number),
        label: form.label.trim() || null,
        isActive: form.isActive,
      };
      if (form.id) await api.update('tables', form.id, payload);
      else await api.create('tables', payload);
      toast(form.id ? 'Table updated' : 'Table added');
      setForm(null);
      await load();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fields ?? {});
        toast(
          err.message.includes('duplicate')
            ? 'That table number already exists.'
            : err.message,
          'error',
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function addBulk() {
    if (!bulk) return;
    setBusy(true);
    try {
      const res = await api.post<{ created: number; skipped: number }>(
        'tables/bulk',
        { from: Number(bulk.from), to: Number(bulk.to) },
      );
      toast(
        `Added ${res.created} table${res.created === 1 ? '' : 's'}${
          res.skipped ? `, skipped ${res.skipped} already in use` : ''
        }`,
      );
      setBulk(null);
      await load();
    } catch (err) {
      if (err instanceof ApiError) toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove(table: Table) {
    if (
      !confirm(
        `Delete ${table.label ?? `Table ${table.number}`}?\n\n` +
          'Its printed QR code will stop working. Past orders stay, without a table.',
      )
    )
      return;
    try {
      await api.remove('tables', table.id);
      toast('Table deleted');
      await load();
    } catch (err) {
      if (err instanceof ApiError) toast(err.message, 'error');
    }
  }

  if (tables === null) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading tables"
        className="space-y-4 p-4 sm:p-6"
      >
        <div className="flex flex-wrap gap-2">
          <div className="h-11 w-32 animate-pulse rounded-control bg-border/60" />
          <div className="h-11 w-36 animate-pulse rounded-control bg-border/45" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="card space-y-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-2">
                  <div className="h-5 w-20 animate-pulse rounded-control bg-border/60" />
                  <div className="h-3.5 w-24 animate-pulse rounded-control bg-border/40" />
                </div>
                <div className="h-6 w-14 animate-pulse rounded-pill bg-border/50" />
              </div>
              <div className="mx-auto h-32 w-32 animate-pulse rounded-control bg-border/40" />
              <div className="flex gap-2">
                <div className="h-9 flex-1 animate-pulse rounded-control bg-border/50" />
                <div className="h-9 flex-1 animate-pulse rounded-control bg-border/40" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const used = new Set(tables.map((table) => table.number));
  const maxNumber = 999;
  let next = Math.max(0, ...used) + 1;
  // Once the highest allowed number is taken, reuse the first available gap.
  if (next > maxNumber) {
    next = 1;
    while (used.has(next)) next++;
  }
  const full = next > maxNumber;

  return (
    <div className="flex min-h-[calc(100dvh-60px)] flex-col p-4 sm:p-6 lg:min-h-[calc(100dvh-76px)]">
      <div className="mb-4 flex flex-wrap gap-2">
        <Button
          disabled={full}
          onClick={() => {
            setForm({ id: null, number: String(next), label: '', isActive: true });
            setErrors({});
          }}
        >
          <Icon name="plus" size={16} /> Add table
        </Button>
        <Button
          variant="secondary"
          disabled={full}
          onClick={() => setBulk({ from: String(next), to: String(Math.min(next + 19, maxNumber)) })}
        >
          <Icon name="grid" size={16} /> Add a range
        </Button>
        {full && <span className="self-center text-sm text-muted">All 999 table numbers are in use.</span>}
        {tables.length > 0 && (
          <Link
            href="/admin/tables/print"
            target="_blank"
            className="btn-secondary px-4 py-3 text-[16.5px]"
          >
            <Icon name="download" size={16} /> Print all QR codes
          </Link>
        )}
      </div>

      {tables.length === 0 ? (
        <div className="flex flex-1 items-center justify-center py-12">
          <EmptyState
            icon="qr"
            title="No tables yet"
            body="Add your tables, then print one QR code for each. Scanning it opens the menu with that table already selected."
          />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {tables.map((table) => (
            <article
              key={table.id}
              className={cn('card p-4', !table.isActive && 'bg-surface-2')}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[16.5px] font-bold">
                    {table.label ?? `Table ${table.number}`}
                  </p>
                  <p className="text-[13.5px] text-muted">
                    #{table.number} · {table.orderCount} order
                    {table.orderCount === 1 ? '' : 's'}
                  </p>
                </div>
                {!table.isActive && <Badge tone="warning">Inactive</Badge>}
              </div>

              <button
                onClick={() => setPreview(table)}
                className="mx-auto mt-3 block rounded-control border border-border bg-white p-2"
                aria-label={`Show QR for table ${table.number}`}
              >
                <QrCode table={table} value={qrUrl(table)} size={120} />
              </button>

              <div className="mt-3 flex gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  className="flex-1"
                  onClick={() =>
                    downloadQr(qrUrl(table), table)
                  }
                >
                  <Icon name="download" size={14} /> PNG
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label="Edit table"
                  className="px-2.5"
                  onClick={() => {
                    setForm({
                      id: table.id,
                      number: String(table.number),
                      label: table.label ?? '',
                      isActive: table.isActive,
                    });
                    setErrors({});
                  }}
                >
                  <Icon name="edit" size={14} />
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label="Delete table"
                  className="px-2.5 text-danger"
                  onClick={() => remove(table)}
                >
                  <Icon name="trash" size={14} />
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Single table */}
      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        title={form?.id ? 'Edit table' : 'Add table'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setForm(null)}>
              Cancel
            </Button>
            <Button loading={busy} onClick={save}>
              Save
            </Button>
          </>
        }
      >
        {form && (
          <div className="space-y-4">
            <Input
              label="Table number"
              required
              type="number"
              min="1"
              autoFocus
              value={form.number}
              onChange={(e) => setForm({ ...form, number: e.target.value })}
              error={errors.number}
            />
            <Input
              label="Label"
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              placeholder="Terrace 2"
              hint="Shown to the guest. Defaults to “Table <number>”."
            />
            <Toggle
              label="Active"
              hint="Turn off and its QR stops opening the menu."
              checked={form.isActive}
              onChange={(v) => setForm({ ...form, isActive: v })}
            />
          </div>
        )}
      </Modal>

      {/* Bulk */}
      <Modal
        open={!!bulk}
        onClose={() => setBulk(null)}
        title="Add a range of tables"
        footer={
          <>
            <Button variant="secondary" onClick={() => setBulk(null)}>
              Cancel
            </Button>
            <Button loading={busy} onClick={addBulk}>
              Add tables
            </Button>
          </>
        }
      >
        {bulk && (
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="From"
              type="number"
              min="1"
              value={bulk.from}
              onChange={(e) => setBulk({ ...bulk, from: e.target.value })}
            />
            <Input
              label="To"
              type="number"
              min="1"
              value={bulk.to}
              onChange={(e) => setBulk({ ...bulk, to: e.target.value })}
            />
            <p className="col-span-2 text-[14px] text-muted">
              Numbers already in use are skipped. Up to 200 at a time.
            </p>
          </div>
        )}
      </Modal>

      {/* QR preview */}
      <Modal
        open={!!preview}
        onClose={() => setPreview(null)}
        title={
          preview ? preview.label ?? `Table ${preview.number}` : ''
        }
        footer={
          preview && (
            <Button
              onClick={() =>
                downloadQr(qrUrl(preview), preview)
              }
            >
              <Icon name="download" size={16} /> Download PNG
            </Button>
          )
        }
      >
        {preview && (
          <div className="text-center">
            <div className="mx-auto inline-block rounded-card border border-border bg-white p-4">
              <QrCode table={preview} value={qrUrl(preview)} size={240} />
            </div>
            <p className="mt-3 break-all text-[13.5px] text-muted">
              {qrUrl(preview)}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
