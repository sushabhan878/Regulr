import { Icon } from '@/components/ui/icon';

export function TrialLink() {
  return (
    <a
      href="https://wa.me/919732550799?text=Hi%21%20I%27d%20like%20to%20try%20Regulr%20for%207%20days%20at%20my%20restaurant."
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex text-center items-center gap-3 rounded-2xl border border-[#25d366]/40 bg-[#25d366]/10 px-5 py-3 text-[15px] leading-relaxed transition-colors hover:bg-[#25d366]/20"
    >
      <span>
        For an exclusive 7-day trial,{' '}
        <strong className="underline underline-offset-4">DM me on WhatsApp</strong>
      </span>
      <Icon name="arrow-right" size={17} className="shrink-0" />
    </a>
  );
}
