import { ScanLine } from 'lucide-react';

interface ArButtonProps {
  onClick: () => void;
}

/**
 * The single primary action of the page: open the AR view on this phone.
 *
 * Colours are inline on purpose: this button was reported invisible (white on white) on a phone
 * while still being tappable. Inline styles keep it visible even if utility classes fail to apply.
 * Keep the value in sync with `brand` in tailwind.config.js.
 */
export function ArButton({ onClick }: ArButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ backgroundColor: '#0F7A5A', color: '#FFFFFF' }}
      className="w-full min-h-[56px] flex items-center justify-center gap-3 px-6 rounded-2xl text-lg font-semibold"
    >
      <ScanLine className="w-6 h-6 shrink-0" />
      <span>Xem trong phòng của bạn</span>
    </button>
  );
}
