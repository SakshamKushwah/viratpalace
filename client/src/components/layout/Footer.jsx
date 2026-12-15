import { Link } from 'react-router-dom';
import { Landmark } from 'lucide-react';
import { CONFIG_PENDING, VENUE_IDENTITY } from '../../config/venueInfo';
import ContactInfo from '../common/ContactInfo';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-light-primary text-light-on-primary pt-16 pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-light-primary-container">
          {/* Brand Column */}
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-light-primary-container flex items-center justify-center border border-light-secondary">
                <Landmark className="w-5 h-5 text-light-secondary" aria-hidden="true" />
              </div>
              <span className="font-headline text-title-lg text-pure-white tracking-wide uppercase">
                {VENUE_IDENTITY.name}
              </span>
            </div>
            <p className="font-body text-body-md text-ivory text-pretty">
              {VENUE_IDENTITY.tagline} A premier Indian marriage home and event venue in{' '}
              {VENUE_IDENTITY.location.locality}, {VENUE_IDENTITY.location.city}.
            </p>
          </div>

          {/* Explore */}
          <div className="flex flex-col gap-3">
            <h3 className="font-body text-title-md text-light-secondary">Explore</h3>
            <nav aria-label="Footer Navigation" className="flex flex-col gap-2">
              <Link to="/" className="font-body text-body-md text-ivory hover:text-light-secondary transition-colors">
                Home
              </Link>
              <Link to="/about" className="font-body text-body-md text-ivory hover:text-light-secondary transition-colors">
                About Virat Palace
              </Link>
              <Link to="/gallery" className="font-body text-body-md text-ivory hover:text-light-secondary transition-colors">
                Photo Gallery
              </Link>
              <Link to="/facilities" className="font-body text-body-md text-ivory hover:text-light-secondary transition-colors">
                Facilities &amp; Amenities
              </Link>
              <Link to="/events-pricing" className="font-body text-body-md text-ivory hover:text-light-secondary transition-colors">
                Events &amp; Pricing
              </Link>
            </nav>
          </div>

          {/* Reservations */}
          <div className="flex flex-col gap-3">
            <h3 className="font-body text-title-md text-light-secondary">Reservations</h3>
            <div className="flex flex-col gap-2">
              <Link to="/booking" className="font-body text-body-md text-ivory hover:text-light-secondary transition-colors">
                Booking &amp; Availability
              </Link>
              <Link to="/schedule-meeting" className="font-body text-body-md text-ivory hover:text-light-secondary transition-colors">
                Schedule a Meeting
              </Link>
              <Link to="/owner-profile" className="font-body text-body-md text-ivory hover:text-light-secondary transition-colors">
                Owner Profile
              </Link>
              <span className="font-body text-body-md text-ivory/85 pt-2">
                Visiting Hours:{' '}
                <span className="italic">
                  {VENUE_IDENTITY.contact.visitingHours || CONFIG_PENDING}
                </span>
              </span>
            </div>
          </div>

          {/* Contact Information */}
          <div className="flex flex-col gap-3">
            <h3 className="font-body text-title-md text-light-secondary">Contact Us</h3>
            <ContactInfo theme="dark" />
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-ivory">
          <span className="font-label text-label-sm">
            © {currentYear} {VENUE_IDENTITY.name}. All rights reserved.
          </span>
          <div className="flex flex-wrap items-center justify-center gap-4 font-label text-label-sm">
            <Link to="/privacy-policy" className="hover:text-light-secondary transition-colors">
              Privacy Policy
            </Link>
            <Link to="/terms-and-conditions" className="hover:text-light-secondary transition-colors">
              Terms &amp; Conditions
            </Link>
            <Link to="/cancellation-refund-policy" className="hover:text-light-secondary transition-colors">
              Cancellation &amp; Refund Policy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
