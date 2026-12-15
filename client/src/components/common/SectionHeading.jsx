import { Link } from 'react-router-dom';

export default function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  theme = 'light',
  actionLabel,
  actionTo,
  actionIcon: ActionIcon,
  className = '',
}) {
  const isCentered = align === 'center';
  const isDark = theme === 'dark';

  const eyebrowClass = isDark ? 'text-light-secondary' : 'text-gold-text';
  const titleClass = isDark ? 'text-pure-white' : 'text-light-on-surface';
  const descClass = isDark ? 'text-ivory' : 'text-light-on-surface-variant';

  if (actionLabel && actionTo) {
    return (
      <div
        className={`flex flex-col md:flex-row md:items-end justify-between gap-4 ${className}`}
      >
        <div className="flex flex-col gap-2 max-w-2xl">
          {eyebrow ? (
            <span
              className={`font-label text-label-sm uppercase tracking-widest ${eyebrowClass}`}
            >
              {eyebrow}
            </span>
          ) : null}
          <h2
            className={`font-headline text-headline-lg-mobile md:text-headline-lg text-balance ${titleClass}`}
          >
            {title}
          </h2>
          {description ? (
            <p className={`font-body text-body-md text-pretty ${descClass}`}>
              {description}
            </p>
          ) : null}
        </div>

        <Link
          to={actionTo}
          className={`inline-flex items-center gap-2 font-label text-label-lg transition-colors duration-150 self-start md:self-auto min-h-[44px] ${
            isDark
              ? 'text-light-secondary hover:text-pure-white'
              : 'text-light-primary hover:text-gold-text'
          }`}
        >
          <span>{actionLabel}</span>
          {ActionIcon ? (
            <ActionIcon className="w-[18px] h-[18px]" aria-hidden="true" />
          ) : null}
        </Link>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col gap-3 ${
        isCentered ? 'text-center max-w-2xl mx-auto items-center' : 'max-w-2xl'
      } ${className}`}
    >
      {eyebrow ? (
        <span
          className={`font-label text-label-sm uppercase tracking-widest ${eyebrowClass}`}
        >
          {eyebrow}
        </span>
      ) : null}
      <h2
        className={`font-headline text-headline-lg-mobile md:text-headline-lg text-balance ${titleClass}`}
      >
        {title}
      </h2>
      {description ? (
        <p className={`font-body text-body-md text-pretty ${descClass}`}>
          {description}
        </p>
      ) : null}
    </div>
  );
}
