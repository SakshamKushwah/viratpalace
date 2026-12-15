import { useLocation } from 'react-router-dom';
import { Home, Images, Landmark, PhoneCall } from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import { VENUE_IDENTITY } from '../../config/venueInfo';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';

export default function NotFoundPage() {
  const { pathname } = useLocation();

  useDocumentMeta({
    title: '404 — Page Not Found',
    description:
      'The requested page could not be found on the Virat Palace website.',
  });

  return (
    <section className="py-16 lg:py-28 bg-light-surface">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-light-surface-container rounded-xl border border-light-outline-variant overflow-hidden shadow-ambient">
          {/* Royal Navy Crest Header */}
          <div className="bg-light-primary text-pure-white px-6 py-10 sm:px-10 flex flex-col items-center text-center gap-4 border-b border-champagne-gold/50">
            <div className="w-16 h-16 rounded-full bg-light-primary-container border-2 border-champagne-gold flex items-center justify-center">
              <Landmark
                className="w-8 h-8 text-champagne-gold"
                aria-hidden="true"
              />
            </div>
            <Badge variant="gold">Error 404 • Page Not Found</Badge>
            <h1 className="font-display text-display-lg-mobile md:text-headline-lg text-pure-white text-balance">
              We Could Not Find That Page
            </h1>
          </div>

          {/* Ivory / Pure White Guidance Body */}
          <div className="p-6 sm:p-10 text-center flex flex-col items-center gap-5">
            <p className="font-body text-body-lg text-light-on-surface-variant max-w-xl text-pretty">
              The address you visited may have been mistyped, moved, or is no
              longer available at <strong>{VENUE_IDENTITY.name}</strong> (
              {VENUE_IDENTITY.location.locality}, {VENUE_IDENTITY.location.city}
              ).
            </p>

            <div className="px-4 py-2 rounded-md bg-light-surface border border-light-outline-variant max-w-full overflow-x-auto">
              <span className="font-mono text-mono-md text-gold-text break-all">
                Requested path: {pathname}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-3">
              <Button to="/" variant="primary" size="lg" icon={Home}>
                Return Home
              </Button>
              <Button to="/gallery" variant="secondary" size="lg" icon={Images}>
                View Photo Gallery
              </Button>
              <Button to="/contact" variant="tertiary" size="lg" icon={PhoneCall}>
                Contact Us
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
