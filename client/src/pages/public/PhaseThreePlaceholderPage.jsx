import { ArrowLeft, CalendarCheck } from 'lucide-react';
import Button from '../../components/common/Button';
import { VENUE_IDENTITY } from '../../config/venueInfo';

export default function PhaseThreePlaceholderPage({ title }) {
  return (
    <section className="py-20 lg:py-28 bg-light-surface">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-8 lg:p-12 shadow-ambient text-center flex flex-col items-center gap-5">
          <span className="font-label text-label-sm uppercase tracking-widest text-gold-text">
            {VENUE_IDENTITY.name} • {VENUE_IDENTITY.location.city}
          </span>
          <h1 className="font-display text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
            {title}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-xl text-pretty">
            This dedicated page is scheduled for Phase 3 of development. In the
            meantime, you can return to the homepage to explore Virat Palace.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Button to="/" variant="primary" size="md" icon={ArrowLeft}>
              Back to Home
            </Button>
            <Button to="/booking" variant="tertiary" size="md" icon={CalendarCheck}>
              Booking Overview
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
