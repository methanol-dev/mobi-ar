import { ScanLine } from 'lucide-react';

interface ArButtonProps {
  onClick: () => void;
}

/** The single primary action of the page: open the AR view on this phone. */
export function ArButton({ onClick }: ArButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full min-h-[56px] inline-flex items-center justify-center gap-3 px-6 rounded-2xl bg-brand hover:bg-brand-dark active:scale-[0.99] text-white text-lg font-semibold shadow-lg shadow-brand/25 transition"
    >
      <ScanLine className="w-6 h-6 shrink-0" />
      <span>Xem trong phòng của bạn</span>
    </button>
  );
}
