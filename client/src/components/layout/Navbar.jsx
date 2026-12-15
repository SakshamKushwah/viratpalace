import { useState, useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { CalendarCheck, Landmark, Menu, X } from 'lucide-react';
import { PRIMARY_NAV_LINKS, VENUE_IDENTITY } from '../../config/venueInfo';
import Button from '../common/Button';

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-40 bg-light-surface-container border-b border-light-outline-variant">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20 gap-4">
          {/* Brand Logo */}
          <Link
            to="/"
            className="flex items-center gap-3 min-w-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary rounded-md"
          >
            <div className="w-10 h-10 rounded-md bg-light-primary flex items-center justify-center border border-light-secondary shrink-0">
              <Landmark className="w-5 h-5 text-light-secondary" aria-hidden="true" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-title-lg text-light-on-surface tracking-wide leading-none uppercase truncate">
                {VENUE_IDENTITY.name}
              </span>
              <span className="font-label text-label-sm text-gold-text tracking-widest uppercase mt-1 truncate">
                {VENUE_IDENTITY.shortTagline}
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-6">
            {PRIMARY_NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  `font-label text-label-lg py-1 transition-colors duration-150 ${
                    isActive
                      ? 'text-light-primary border-b-2 border-light-secondary'
                      : 'text-light-on-surface-variant hover:text-light-primary'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          {/* Primary CTA & Mobile Menu Toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:block">
              <Button
                to="/booking"
                variant="primary"
                size="sm"
                icon={CalendarCheck}
                className="px-5"
              >
                Book Your Date
              </Button>
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-drawer"
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-md border border-light-outline-variant bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary cursor-pointer"
            >
              {mobileOpen ? (
                <X className="w-6 h-6" aria-hidden="true" />
              ) : (
                <Menu className="w-6 h-6" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen ? (
        <div
          id="mobile-nav-drawer"
          className="lg:hidden border-t border-light-outline-variant bg-light-surface-container px-4 py-4"
        >
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-2">
            {PRIMARY_NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  `px-3 py-2.5 rounded-md font-label text-label-lg min-h-[44px] flex items-center ${
                    isActive
                      ? 'bg-light-surface text-light-primary'
                      : 'text-light-on-surface-variant hover:bg-light-surface'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
            <Button
              to="/booking"
              variant="primary"
              size="md"
              icon={CalendarCheck}
              className="mt-2 w-full"
            >
              Book Your Date
            </Button>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
