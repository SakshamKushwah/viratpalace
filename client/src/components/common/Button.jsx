import { Link } from 'react-router-dom';

const VARIANT_CLASSES = {
  primary:
    'bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline-light-primary',
  secondary:
    'bg-light-secondary text-light-on-secondary hover:opacity-90 focus-visible:outline-pure-white',
  tertiary:
    'border border-light-primary bg-light-surface-container text-light-primary hover:bg-light-surface-container-low focus-visible:outline-light-primary',
  outline:
    'border border-light-outline-variant bg-transparent text-light-on-surface hover:bg-light-surface-container-low focus-visible:outline-light-primary',
  'outline-light':
    'border border-pure-white bg-royal-navy/60 text-pure-white hover:bg-royal-navy focus-visible:outline-pure-white',
};

const SIZE_CLASSES = {
  sm: 'px-4 py-2.5 text-label-lg',
  md: 'px-6 py-3 text-label-lg',
  lg: 'px-7 py-3.5 text-label-lg',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  to,
  href,
  type = 'button',
  icon: Icon,
  iconRight: IconRight,
  className = '',
  ...props
}) {
  const baseClasses =
    'inline-flex items-center justify-center gap-2 rounded-md font-label transition-all duration-150 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 min-h-[44px] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
  const combined = `${baseClasses} ${VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary} ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`.trim();

  const content = (
    <>
      {Icon ? <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" /> : null}
      <span>{children}</span>
      {IconRight ? (
        <IconRight className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
      ) : null}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={combined} {...props}>
        {content}
      </Link>
    );
  }

  if (href) {
    return (
      <a href={href} className={combined} {...props}>
        {content}
      </a>
    );
  }

  return (
    <button type={type} className={combined} {...props}>
      {content}
    </button>
  );
}
