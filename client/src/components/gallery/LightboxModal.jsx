import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import Badge from '../common/Badge';

export default function LightboxModal({
  items,
  activeIndex,
  onClose,
  onPrev,
  onNext,
}) {
  const touchStartX = useRef(null);
  const closeButtonRef = useRef(null);

  const isOpen =
    Array.isArray(items) &&
    items.length > 0 &&
    activeIndex !== null &&
    activeIndex >= 0 &&
    activeIndex < items.length;

  useEffect(() => {
    if (!isOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowLeft' && items.length > 1) {
        onPrev();
      } else if (event.key === 'ArrowRight' && items.length > 1) {
        onNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, items?.length, onClose, onPrev, onNext]);

  if (!isOpen) return null;

  const currentItem = items[activeIndex];
  const hasMultiple = items.length > 1;

  const handleTouchStart = (event) => {
    touchStartX.current = event.changedTouches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (event) => {
    if (touchStartX.current === null || !hasMultiple) return;
    const deltaX = (event.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
    if (deltaX > 45) {
      onPrev();
    } else if (deltaX < -45) {
      onNext();
    }
    touchStartX.current = null;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${currentItem.title} — Photo preview`}
      className="fixed inset-0 z-50 bg-royal-navy/95 flex flex-col justify-between p-4 sm:p-6"
      onClick={onClose}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Top Bar */}
      <div
        className="max-w-7xl w-full mx-auto flex items-center justify-between gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Badge variant="gold">{currentItem.category}</Badge>
          <span className="font-mono text-mono-md text-ivory">
            {activeIndex + 1} / {items.length}
          </span>
        </div>

        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Close photo preview"
          className="inline-flex items-center justify-center w-11 h-11 rounded-md bg-light-primary-container border border-champagne-gold/50 text-pure-white hover:bg-champagne-gold hover:text-royal-navy transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-pure-white"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Main Image Stage */}
      <div
        className="relative flex-1 flex items-center justify-center max-w-6xl w-full mx-auto my-4 min-h-0"
        onClick={(e) => e.stopPropagation()}
      >
        {hasMultiple ? (
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous photo"
            className="hidden sm:inline-flex items-center justify-center w-12 h-12 rounded-full bg-light-primary-container/90 border border-champagne-gold/50 text-pure-white hover:bg-champagne-gold hover:text-royal-navy transition-colors duration-150 mr-4 shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-pure-white"
          >
            <ChevronLeft className="w-6 h-6" aria-hidden="true" />
          </button>
        ) : null}

        <div className="flex-1 flex items-center justify-center h-full min-w-0">
          <img
            src={currentItem.imageSrc}
            alt={currentItem.imageAlt}
            className="max-h-[68vh] max-w-full w-auto h-auto object-contain rounded-lg border border-champagne-gold/30 bg-light-surface-container"
          />
        </div>

        {hasMultiple ? (
          <button
            type="button"
            onClick={onNext}
            aria-label="Next photo"
            className="hidden sm:inline-flex items-center justify-center w-12 h-12 rounded-full bg-light-primary-container/90 border border-champagne-gold/50 text-pure-white hover:bg-champagne-gold hover:text-royal-navy transition-colors duration-150 ml-4 shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-pure-white"
          >
            <ChevronRight className="w-6 h-6" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Caption & Mobile Controls */}
      <div
        className="max-w-3xl w-full mx-auto text-center flex flex-col items-center gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-title text-title-lg text-pure-white">
          {currentItem.title}
        </h3>
        {currentItem.caption ? (
          <p className="font-body text-body-md text-ivory/90 text-pretty">
            {currentItem.caption}
          </p>
        ) : null}

        {hasMultiple ? (
          <div className="flex sm:hidden items-center gap-4 pt-1">
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous photo"
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-md bg-light-primary-container border border-champagne-gold/40 text-pure-white font-label text-label-lg cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Next photo"
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-md bg-light-primary-container border border-champagne-gold/40 text-pure-white font-label text-label-lg cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
