import { Link, useLocation } from 'react-router-dom';
import { Calendar, FileText, Scale, ShieldAlert } from 'lucide-react';
import { VENUE_IDENTITY } from '../../config/venueInfo';
import PageHero from '../common/PageHero';
import Badge from '../common/Badge';
import Button from '../common/Button';

const RELATED_POLICIES = [
  {
    label: 'Privacy Policy',
    to: '/privacy-policy',
  },
  {
    label: 'Terms & Conditions',
    to: '/terms-and-conditions',
  },
  {
    label: 'Cancellation & Refund Policy',
    to: '/cancellation-refund-policy',
  },
];

export default function LegalDocumentLayout({
  breadcrumbLabel,
  eyebrow,
  title,
  description,
  lastUpdated = '01 Mar 2026',
  customContent = '',
  reviewBadgeText = 'Pending Owner & Legal Review',
  reviewNoticeTitle,
  reviewNoticeBody,
  sections,
}) {
  const { pathname } = useLocation();
  const trimmedCustomContent = String(customContent || '').trim();
  const hasCustomPolicy = Boolean(trimmedCustomContent);

  return (
    <>
      <PageHero
        breadcrumbLabel={breadcrumbLabel}
        eyebrow={eyebrow}
        title={title}
        description={description}
      />

      <section className="py-12 lg:py-20 bg-light-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
          {/* Document Revision Metadata Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-lg bg-light-surface-container border border-light-outline-variant">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
              {hasCustomPolicy
                ? `Published Venue Policy — ${VENUE_IDENTITY.name}`
                : `Venue Policy Framework (Pending Owner Approval) — ${VENUE_IDENTITY.name}`}
            </span>
            <span
              data-testid="legal-last-updated"
              className="inline-flex items-center gap-2 font-mono text-label-md text-royal-navy font-semibold"
            >
              <Calendar className="w-4 h-4 text-gold-text" aria-hidden="true" />
              Last Updated: {lastUpdated}
            </span>
          </div>

          {/* Owner-Published Custom Policy Text (rendered when configured in Website Settings) */}
          {hasCustomPolicy ? (
            <article
              data-testid="owner-custom-policy-content"
              className="bg-light-surface-container rounded-xl border-2 border-champagne-gold p-6 sm:p-8 shadow-ambient flex flex-col gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-light-outline-variant">
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Owner-Published {title}
                </h2>
                <Badge variant="available">Configured by Owner</Badge>
              </div>
              <div className="font-body text-body-md text-light-on-surface whitespace-pre-line leading-relaxed">
                {trimmedCustomContent}
              </div>
            </article>
          ) : null}

          {/* Top Review & Draft Transparency Notice */}
          <div
            role="note"
            aria-label="Policy review status"
            className="bg-light-secondary-container/75 border border-champagne-gold rounded-xl p-5 sm:p-6 flex items-start gap-3.5"
          >
            <ShieldAlert
              className="w-6 h-6 text-light-on-secondary-container shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-label text-label-lg text-light-on-secondary-container">
                  {reviewNoticeTitle}
                </span>
                <Badge variant="gold">{reviewBadgeText}</Badge>
              </div>
              <p className="font-body text-body-md text-light-on-surface text-pretty">
                {reviewNoticeBody}
              </p>
            </div>
          </div>

          {/* 12-Column Editorial Document Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Sidebar: Section TOC & Related Legal Pages */}
            <aside className="lg:col-span-4 lg:sticky lg:top-28 flex flex-col gap-6">
              <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-6 shadow-ambient flex flex-col gap-4">
                <div className="flex items-center gap-2">
                  <FileText
                    className="w-5 h-5 text-gold-text"
                    aria-hidden="true"
                  />
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    Document Sections
                  </h2>
                </div>

                <nav aria-label={`${title} sections`} className="flex flex-col gap-2">
                  {sections.map((sec, index) => (
                    <a
                      key={sec.id}
                      href={`#${sec.id}`}
                      className="font-body text-body-md text-light-on-surface-variant hover:text-light-primary transition-colors py-1 flex items-baseline gap-2"
                    >
                      <span className="font-mono text-mono-md text-gold-text shrink-0">
                        {String(index + 1).padStart(2, '0')}.
                      </span>
                      <span>{sec.heading}</span>
                    </a>
                  ))}
                </nav>
              </div>

              <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-6 shadow-ambient flex flex-col gap-4">
                <div className="flex items-center gap-2">
                  <Scale
                    className="w-5 h-5 text-gold-text"
                    aria-hidden="true"
                  />
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    Legal &amp; Policy Pages
                  </h2>
                </div>

                <div className="flex flex-col gap-2">
                  {RELATED_POLICIES.map((pol) => {
                    const active = pathname === pol.to;
                    return (
                      <Link
                        key={pol.to}
                        to={pol.to}
                        aria-current={active ? 'page' : undefined}
                        className={`px-3.5 py-2.5 rounded-md font-label text-label-lg transition-colors ${
                          active
                            ? 'bg-light-primary text-pure-white'
                            : 'bg-light-surface text-light-on-surface hover:border-light-primary border border-light-outline-variant'
                        }`}
                      >
                        {pol.label}
                      </Link>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-light-outline-variant flex flex-col gap-2">
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    Need clarification regarding a celebration booking at{' '}
                    {VENUE_IDENTITY.name}?
                  </span>
                  <Button to="/contact" variant="tertiary" size="sm">
                    Contact Venue Team
                  </Button>
                </div>
              </div>
            </aside>

            {/* Right Column: Numbered Policy Clauses */}
            <div className="lg:col-span-8 flex flex-col gap-6">
              {sections.map((sec, index) => (
                <article
                  key={sec.id}
                  id={sec.id}
                  className="scroll-mt-28 bg-light-surface-container rounded-xl border border-light-outline-variant p-6 sm:p-8 shadow-ambient flex flex-col gap-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-light-outline-variant">
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono text-mono-md text-gold-text font-bold">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <h2 className="font-headline text-title-lg sm:text-headline-md text-light-on-surface">
                        {sec.heading}
                      </h2>
                    </div>
                    {sec.statusBadge ? (
                      <Badge variant="pending">{sec.statusBadge}</Badge>
                    ) : null}
                  </div>

                  <div className="flex flex-col gap-3 font-body text-body-md text-light-on-surface-variant text-pretty">
                    {sec.content}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
