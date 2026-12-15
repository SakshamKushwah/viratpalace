import { useState } from 'react';
import { Landmark } from 'lucide-react';

export default function ImageCard({
  imageSrc,
  imageAlt,
  eyebrow,
  title,
  description,
  footer,
  zoomOnHover = false,
  className = '',
}) {
  const [imgError, setImgError] = useState(false);

  return (
    <article
      className={`group bg-light-surface-container rounded-lg border border-light-outline-variant overflow-hidden shadow-ambient flex flex-col justify-between h-full ${className}`}
    >
      <div>
        <div className="aspect-[4/3] w-full overflow-hidden bg-light-surface-container-high relative">
          {imageSrc && !imgError ? (
            <img
              src={imageSrc}
              alt={imageAlt}
              loading="lazy"
              onError={() => setImgError(true)}
              className={`w-full h-full object-cover ${
                zoomOnHover
                  ? 'transition-transform duration-300 ease-surface-enter group-hover:scale-105'
                  : ''
              }`}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-royal-navy/10 text-royal-navy p-4 text-center">
              <Landmark className="w-8 h-8 text-gold-text" aria-hidden="true" />
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Virat Palace Visual
              </span>
            </div>
          )}
        </div>

        <div className={`${footer ? 'p-6' : 'p-5'} flex flex-col gap-2`}>
          {eyebrow ? (
            <span className="font-label text-label-sm text-gold-text uppercase tracking-wider">
              {eyebrow}
            </span>
          ) : null}
          <h3 className="font-title text-title-lg text-light-on-surface">
            {title}
          </h3>
          {description ? (
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              {description}
            </p>
          ) : null}
        </div>
      </div>

      {footer ? (
        <footer className="px-6 pb-6 pt-4 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
          {footer}
        </footer>
      ) : null}
    </article>
  );
}
