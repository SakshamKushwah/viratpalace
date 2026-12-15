import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export default function PageHero({
  eyebrow,
  title,
  description,
  breadcrumbLabel,
  actions,
}) {
  return (
    <section className="bg-light-primary text-light-on-primary border-b border-light-primary-container">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        <div className="max-w-3xl flex flex-col gap-5">
          {breadcrumbLabel ? (
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 font-label text-label-sm text-ivory/80"
            >
              <Link
                to="/"
                className="hover:text-light-secondary transition-colors"
              >
                Home
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-light-secondary" aria-hidden="true" />
              <span className="text-light-secondary" aria-current="page">
                {breadcrumbLabel}
              </span>
            </nav>
          ) : null}

          {eyebrow ? (
            <div className="inline-flex items-center gap-2 self-start px-3.5 py-1.5 rounded-full bg-light-primary-container border border-champagne-gold/60">
              <span
                className="w-2 h-2 rounded-full bg-champagne-gold"
                aria-hidden="true"
              />
              <span className="font-label text-label-sm text-pure-white uppercase tracking-wider">
                {eyebrow}
              </span>
            </div>
          ) : null}

          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-pure-white text-balance">
            {title}
          </h1>

          {description ? (
            <p className="font-body text-body-lg text-ivory max-w-2xl text-pretty">
              {description}
            </p>
          ) : null}

          {actions ? (
            <div className="flex flex-wrap items-center gap-4 pt-2">
              {actions}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
