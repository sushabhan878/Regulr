'use client';

import { useRef, useState } from 'react';
import { api, ApiError } from '@/lib/admin/client';
import { cdnImage, IMG } from '@/lib/images';
import { Icon } from '@/components/ui/icon';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

type Ticket = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
  uploadUrl: string;
};

const MAX_BYTES = 8 * 1024 * 1024;

/**
 * Upload an image straight from the browser to Cloudinary with a short-lived
 * signed ticket from our API. The file never passes through this app, so it
 * cannot hit a serverless body-size or timeout limit.
 *
 * Upload is the only way in: a pasted URL field invited broken hotlinks and
 * images that vanish when someone else's server changes.
 */
export function ImageField({
  label,
  value,
  onChange,
  folder = 'menu',
  hint,
  aspect = 'aspect-[4/3]',
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder?: 'menu' | 'offers' | 'branding';
  hint?: string;
  aspect?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const uploading = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notConfigured, setNotConfigured] = useState(false);
  const [over, setOver] = useState(false);

  async function upload(file: File) {
    if (uploading.current) return;
    if (!file.type.startsWith('image/')) {
      setError('That is not an image file.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(`That image is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 8 MB.`);
      return;
    }

    uploading.current = true;
    setBusy(true);
    setError(null);
    try {
      const ticket = await api.post<Ticket>(`upload?folder=${folder}`);
      const form = new FormData();
      form.append('file', file);
      form.append('api_key', ticket.apiKey);
      form.append('timestamp', String(ticket.timestamp));
      form.append('folder', ticket.folder);
      form.append('signature', ticket.signature);

      const res = await fetch(ticket.uploadUrl, { method: 'POST', body: form });
      const json = (await res.json().catch(() => null)) as {
        secure_url?: string;
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.secure_url) {
        throw new Error(json?.error?.message ?? 'Cloudinary rejected the upload.');
      }
      onChange(json.secure_url);
    } catch (err) {
      if (err instanceof ApiError && err.status === 501) {
        setNotConfigured(true);
        setError(null);
      } else {
        setError(err instanceof Error ? err.message : 'Upload failed. Try again.');
      }
    } finally {
      uploading.current = false;
      setBusy(false);
    }
  }

  const pick = () => { if (!uploading.current) input.current?.click(); };

  return (
    <div>
      <span className="label">{label}</span>

      <div className="flex items-start gap-3">
        {/* Preview, which is also the drop target and the click target */}
        <div
          role="button"
          tabIndex={0}
          aria-disabled={busy}
          aria-label={value ? 'Replace the image' : 'Upload an image'}
          onClick={pick}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              pick();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void upload(file);
          }}
          className={cn(
            'group relative w-32 shrink-0 cursor-pointer overflow-hidden rounded-control border',
            aspect,
            over
              ? 'border-accent bg-accent-soft'
              : value
                ? 'border-border'
                : 'border-dashed border-border bg-surface-2 hover:border-accent',
          )}
        >
          {value ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cdnImage(value, IMG.preview)} alt="" className="h-full w-full object-cover" />
              <span className="absolute inset-0 hidden items-center justify-center bg-fg/55 text-[13.5px] font-semibold text-bg group-hover:flex">
                Replace
              </span>
            </>
          ) : (
            <span className="flex h-full w-full flex-col items-center justify-center gap-1 px-2 text-center text-muted">
              <Icon name="image" size={20} />
              <span className="text-[12px] leading-tight">Click or drop</span>
            </span>
          )}

          {busy && (
            <span className="absolute inset-0 flex items-center justify-center bg-surface/80 text-accent">
              <Spinner className="h-5 w-5" />
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={pick}
              disabled={busy}
              className="btn-secondary px-3 py-2 text-[14.5px]"
            >
              <Icon name="image" size={15} />
              {busy ? 'Uploading...' : value ? 'Replace' : 'Upload image'}
            </button>
            {value && !busy && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setError(null);
                }}
                className="btn-ghost px-3 py-2 text-[14.5px] text-danger"
              >
                Remove
              </button>
            )}
          </div>

          {notConfigured ? (
            <p className="rounded-control border border-warning/30 bg-warning/10 p-2.5 text-[14px] leading-snug text-fg">
              <strong className="font-semibold">Image uploads need Cloudinary.</strong>{' '}
              Add <code className="font-mono text-[12.5px]">CLOUDINARY_CLOUD_NAME</code>,{' '}
              <code className="font-mono text-[12.5px]">CLOUDINARY_API_KEY</code> and{' '}
              <code className="font-mono text-[12.5px]">CLOUDINARY_API_SECRET</code> to
              your <code className="font-mono text-[12.5px]">.env</code>, then restart the
              server. The free tier is enough for a full menu.
            </p>
          ) : error ? (
            <p className="text-[14px] text-danger">{error}</p>
          ) : (
            hint && <p className="text-[14px] text-muted">{hint}</p>
          )}
        </div>
      </div>

      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
          e.target.value = '';
        }}
      />
    </div>
  );
}
