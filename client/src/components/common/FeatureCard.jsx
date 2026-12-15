export default function FeatureCard({
  icon: Icon,
  title,
  description,
  variant = 'amenity',
  className = '',
}) {
  if (variant === 'highlight') {
    return (
      <div
        className={`p-4 rounded-lg bg-light-surface-container border border-light-outline-variant flex items-start gap-3 ${className}`}
      >
        {Icon ? (
          <Icon className="w-6 h-6 text-gold-text shrink-0 mt-0.5" aria-hidden="true" />
        ) : null}
        <div className="flex flex-col gap-1">
          <span className="font-body text-title-md text-light-on-surface">
            {title}
          </span>
          <span className="font-body text-body-md text-light-on-surface-variant">
            {description}
          </span>
        </div>
      </div>
    );
  }

  if (variant === 'promise') {
    return (
      <div
        className={`p-6 rounded-lg bg-light-primary-container border border-light-secondary/30 flex flex-col gap-3 ${className}`}
      >
        {Icon ? (
          <Icon className="w-7 h-7 text-light-secondary" aria-hidden="true" />
        ) : null}
        <h3 className="font-title text-title-lg text-pure-white">{title}</h3>
        <p className="font-body text-body-md text-ivory text-pretty">
          {description}
        </p>
      </div>
    );
  }

  return (
    <div
      className={`bg-light-surface-container p-6 rounded-lg border border-light-outline-variant flex items-start gap-4 ${className}`}
    >
      {Icon ? (
        <div className="w-12 h-12 rounded-md bg-light-secondary-container flex items-center justify-center shrink-0">
          <Icon
            className="w-6 h-6 text-light-on-secondary-container"
            aria-hidden="true"
          />
        </div>
      ) : null}
      <div className="flex flex-col gap-1">
        <h3 className="font-body text-title-md text-light-on-surface">{title}</h3>
        <p className="font-body text-body-md text-light-on-surface-variant">
          {description}
        </p>
      </div>
    </div>
  );
}
