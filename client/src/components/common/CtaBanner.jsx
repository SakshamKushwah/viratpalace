import { Calendar, PhoneCall } from 'lucide-react';
import Button from './Button';

export default function CtaBanner({
  eyebrow = 'Begin Your Celebration',
  title = 'Ready to Reserve Your Auspicious Dates?',
  description = 'View real-time green, red, and amber date availability on our booking calendar, or schedule a personal walkthrough with the Virat Palace team.',
  primaryLabel = 'Check Availability & Book',
  primaryTo = '/booking',
  secondaryLabel = 'Schedule a Visit',
  secondaryTo = '/schedule-meeting',
}) {
  return (
    <section className="py-14 bg-light-surface-container-low border-t border-light-outline-variant">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-8 lg:p-12 shadow-ambient flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="flex flex-col gap-3 max-w-2xl">
            <span className="font-label text-label-sm text-gold-text uppercase tracking-widest">
              {eyebrow}
            </span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
              {title}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              {description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <Button variant="primary" size="lg" to={primaryTo} icon={Calendar}>
              {primaryLabel}
            </Button>
            <Button variant="tertiary" size="lg" to={secondaryTo} icon={PhoneCall}>
              {secondaryLabel}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
