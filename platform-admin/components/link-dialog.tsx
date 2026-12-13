'use client';

import { Button, Modal, useToast } from './ui';

export type OwnerLink = { name: string; email: string | null; url: string };

/** Shows a one-time set-password link, with ready-to-send text. */
export function LinkDialog({ link, onClose }: { link: OwnerLink | null; onClose: () => void }) {
  const toast = useToast();
  if (!link) return null;

  const message =
    `Your ${link.name} dashboard is ready.\n\n` +
    `Set your password here (the link works once, for 48 hours):\n${link.url}\n\n` +
    (link.email ? `Then sign in with ${link.email}.` : '');

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${what} copied.`);
    } catch {
      toast('Could not copy. Select the text and copy it by hand.', 'bad');
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Send this link to the owner"
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <a
            className="inline-flex items-center rounded-control px-4 py-2.5 text-[15px] font-semibold text-accent hover:bg-accent-soft"
            href={`https://wa.me/?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noreferrer"
          >
            Share on WhatsApp
          </a>
          <Button variant="secondary" onClick={() => void copy(message, 'Message')}>
            Copy message
          </Button>
          <Button onClick={() => void copy(link.url, 'Link')}>Copy link</Button>
        </div>
      }
    >
      <p className="text-[14.5px]">
        Shown once. It lets {link.email ?? 'the owner'} choose a password for <b>{link.name}</b>. It works one time and
        expires in 48 hours. Any older link for them has stopped working.
      </p>
      <p className="mt-3 break-all rounded-control bg-canvas p-3 font-mono text-[13px]">{link.url}</p>
    </Modal>
  );
}
