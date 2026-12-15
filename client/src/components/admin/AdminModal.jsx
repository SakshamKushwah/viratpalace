import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function AdminModal({
  isOpen,
  title,
  subtitle,
  onClose,
  children,
  maxWidthClass = 'max-w-2xl',
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 bg-royal-navy/75 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidthClass} bg-light-surface-container rounded-xl border border-light-outline-variant shadow-ambient my-8 overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-light-primary text-pure-white flex items-center justify-between gap-4 border-b border-champagne-gold/40">
          <div className="min-w-0">
            <h2 className="font-headline text-title-lg text-pure-white truncate">
              {title}
            </h2>
            {subtitle ? (
              <p className="font-body text-body-md text-ivory/85">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-10 h-10 rounded-md bg-light-primary-container border border-champagne-gold/40 text-pure-white hover:bg-champagne-gold hover:text-royal-navy inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 max-h-[78vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
