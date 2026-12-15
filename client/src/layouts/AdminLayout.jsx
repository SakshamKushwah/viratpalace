import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  CalendarRange,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  Images,
  IndianRupee,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Sofa,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/common/Badge';

const ADMIN_NAV_ITEMS = [
  { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Bookings', to: '/admin/bookings', icon: ClipboardList },
  { label: 'Calendar & Availability', to: '/admin/calendar', icon: CalendarDays },
  { label: 'Gallery Management', to: '/admin/gallery', icon: Images },
  { label: 'Facilities & Inventory', to: '/admin/facilities', icon: Sofa },
  { label: 'Events & Pricing', to: '/admin/events-pricing', icon: IndianRupee },
  { label: 'Meeting Requests', to: '/admin/meetings', icon: CalendarRange },
  { label: 'Customers', to: '/admin/customers', icon: Users },
  { label: 'Website Settings', to: '/admin/settings', icon: Settings },
];

export default function AdminLayout() {
  const { owner, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef(null);

  useEffect(() => {
    setDrawerOpen(false);
    setAccountMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!accountMenuOpen) return undefined;
    const handleOutside = (e) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target)) {
        setAccountMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [accountMenuOpen]);

  const currentNavItem =
    ADMIN_NAV_ITEMS.find((item) =>
      item.end
        ? location.pathname === item.to
        : location.pathname.startsWith(item.to)
    ) || ADMIN_NAV_ITEMS[0];

  const handleSignOut = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  const renderSidebarLinks = () => (
    <nav aria-label="Owner Dashboard Navigation" className="flex flex-col gap-1.5 px-3 py-4 flex-1">
      {ADMIN_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-md font-label text-label-lg transition-colors duration-150 ${
                isActive
                  ? 'bg-champagne-gold text-royal-navy font-bold'
                  : 'text-ivory hover:bg-light-primary-container hover:text-pure-white'
              }`
            }
          >
            <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="truncate">{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex">
      {/* Desktop Royal Navy Sidebar */}
      <aside className="hidden lg:flex lg:w-68 xl:w-72 shrink-0 flex-col bg-light-primary text-pure-white border-r border-light-primary-container sticky top-0 h-screen">
        <div className="h-20 px-5 flex items-center gap-3 border-b border-light-primary-container">
          <div className="w-10 h-10 rounded-md bg-light-primary-container border border-champagne-gold flex items-center justify-center shrink-0">
            <Landmark className="w-5 h-5 text-champagne-gold" aria-hidden="true" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-headline text-title-lg text-pure-white tracking-wide leading-none truncate">
              VIRAT PALACE
            </span>
            <span className="font-label text-label-sm text-champagne-gold uppercase tracking-widest mt-1 truncate">
              Owner Console
            </span>
          </div>
        </div>

        {renderSidebarLinks()}

        <div className="p-4 border-t border-light-primary-container">
          <Link
            to="/"
            className="flex items-center justify-between gap-2 px-3.5 py-2.5 min-h-[44px] rounded-md bg-light-primary-container border border-champagne-gold/30 text-ivory hover:border-champagne-gold font-label text-label-lg transition-colors"
          >
            <span>View Public Website</span>
            <ExternalLink className="w-4 h-4 text-champagne-gold" aria-hidden="true" />
          </Link>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {drawerOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-royal-navy/75 flex"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] bg-light-primary text-pure-white h-full flex flex-col shadow-ambient"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-20 px-4 flex items-center justify-between gap-3 border-b border-light-primary-container">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-md bg-light-primary-container border border-champagne-gold flex items-center justify-center shrink-0">
                  <Landmark className="w-5 h-5 text-champagne-gold" aria-hidden="true" />
                </div>
                <span className="font-headline text-title-lg text-pure-white truncate">
                  VIRAT PALACE
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close dashboard navigation"
                className="w-11 h-11 rounded-md bg-light-primary-container text-pure-white inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {renderSidebarLinks()}

            <div className="p-4 border-t border-light-primary-container">
              <Link
                to="/"
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 min-h-[44px] rounded-md bg-light-primary-container border border-champagne-gold/30 text-ivory font-label text-label-lg"
              >
                <span>View Public Website</span>
                <ExternalLink className="w-4 h-4 text-champagne-gold" aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar with Account Menu */}
        <header className="sticky top-0 z-30 h-20 bg-light-surface-container border-b border-light-outline-variant px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open dashboard navigation"
              className="lg:hidden w-11 h-11 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="font-headline text-title-lg sm:text-headline-md text-light-on-surface truncate">
                {currentNavItem.label}
              </h1>
            </div>
          </div>

          {/* Owner Account Dropdown */}
          <div className="relative" ref={accountMenuRef}>
            <button
              type="button"
              onClick={() => setAccountMenuOpen((prev) => !prev)}
              aria-expanded={accountMenuOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-2.5 px-3.5 py-2 min-h-[44px] rounded-md border border-light-outline-variant bg-light-surface hover:border-light-primary transition-colors cursor-pointer"
            >
              <div className="w-8 h-8 rounded-full bg-light-primary text-champagne-gold font-label text-label-sm flex items-center justify-center shrink-0">
                {(owner?.name || 'VP').slice(0, 2).toUpperCase()}
              </div>
              <div className="hidden sm:flex flex-col text-left max-w-[160px]">
                <span className="font-label text-label-lg text-light-on-surface truncate">
                  {owner?.name || 'Venue Owner'}
                </span>
                <span className="font-mono text-mono-md text-gold-text truncate">
                  Owner Account
                </span>
              </div>
              <ChevronDown className="w-4 h-4 text-light-on-surface-variant" aria-hidden="true" />
            </button>

            {accountMenuOpen ? (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-64 bg-light-surface-container rounded-xl border border-light-outline-variant shadow-ambient p-3 flex flex-col gap-2 z-40"
              >
                <div className="px-2.5 py-2 border-b border-light-outline-variant flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-lg text-light-on-surface truncate">
                      {owner?.name}
                    </span>
                    <Badge variant="gold">Owner</Badge>
                  </div>
                  <span className="font-body text-body-md text-light-on-surface-variant break-all">
                    {owner?.email}
                  </span>
                </div>

                <Link
                  to="/admin/settings"
                  role="menuitem"
                  className="flex items-center gap-2.5 px-3 py-2 min-h-[42px] rounded-md font-label text-label-lg text-light-on-surface hover:bg-light-surface transition-colors"
                >
                  <Settings className="w-4 h-4 text-gold-text" aria-hidden="true" />
                  <span>Website Settings</span>
                </Link>

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleSignOut}
                  className="flex items-center gap-2.5 px-3 py-2 min-h-[42px] rounded-md font-label text-label-lg text-status-booked hover:bg-status-booked/10 transition-colors cursor-pointer text-left"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : null}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
