const BADGE_VARIANTS = {
  gold: 'bg-light-secondary-container text-light-on-secondary-container border border-champagne-gold/40',
  navy: 'bg-light-primary text-pure-white border border-light-primary',
  neutral:
    'bg-light-surface text-light-on-surface-variant border border-light-outline-variant',
  available:
    'bg-status-available/10 text-status-available border border-status-available/30',
  pending:
    'bg-light-surface-container-low text-gold-text border border-light-outline-variant',
};

export default function Badge({
  children,
  variant = 'gold',
  className = '',
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label text-label-sm tracking-wide ${
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.gold
      } ${className}`.trim()}
    >
      {children}
    </span>
  );
}
