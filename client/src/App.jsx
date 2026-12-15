import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import PublicLayout from './layouts/PublicLayout';
import HomePage from './pages/public/HomePage';
import AboutPage from './pages/public/AboutPage';
import GalleryPage from './pages/public/GalleryPage';
import FacilitiesPage from './pages/public/FacilitiesPage';
import EventsPricingPage from './pages/public/EventsPricingPage';
import BookingPage from './pages/public/BookingPage';
import OwnerProfilePage from './pages/public/OwnerProfilePage';
import ScheduleMeetingPage from './pages/public/ScheduleMeetingPage';
import ContactPage from './pages/public/ContactPage';
import PrivacyPolicyPage from './pages/public/PrivacyPolicyPage';
import TermsPage from './pages/public/TermsPage';
import CancellationPolicyPage from './pages/public/CancellationPolicyPage';
import NotFoundPage from './pages/public/NotFoundPage';
import ProtectedRoute from './components/admin/ProtectedRoute';

const AdminLayout = lazy(() => import('./layouts/AdminLayout'));
const AdminLoginPage = lazy(() => import('./pages/admin/AdminLoginPage'));
const DashboardOverviewPage = lazy(() =>
  import('./pages/admin/DashboardOverviewPage')
);
const BookingsManagementPage = lazy(() =>
  import('./pages/admin/BookingsManagementPage')
);
const CalendarAvailabilityAdminPage = lazy(() =>
  import('./pages/admin/CalendarAvailabilityAdminPage')
);
const GalleryManagementPage = lazy(() =>
  import('./pages/admin/GalleryManagementPage')
);
const FacilitiesManagementPage = lazy(() =>
  import('./pages/admin/FacilitiesManagementPage')
);
const EventsPricingAdminPage = lazy(() =>
  import('./pages/admin/EventsPricingAdminPage')
);
const MeetingsManagementPage = lazy(() =>
  import('./pages/admin/MeetingsManagementPage')
);
const CustomersManagementPage = lazy(() =>
  import('./pages/admin/CustomersManagementPage')
);
const WebsiteSettingsAdminPage = lazy(() =>
  import('./pages/admin/WebsiteSettingsAdminPage')
);

function AdminLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-screen bg-light-surface flex items-center justify-center px-4 font-label text-label-lg text-light-on-surface"
    >
      Loading owner dashboard...
    </div>
  );
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<AdminLoadingFallback />}>
        <Routes>
          {/* Owner Admin Authentication & Protected Dashboard */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<ProtectedRoute />}>
            <Route element={<AdminLayout />}>
              <Route index element={<DashboardOverviewPage />} />
              <Route path="bookings" element={<BookingsManagementPage />} />
              <Route
                path="calendar"
                element={<CalendarAvailabilityAdminPage />}
              />
              <Route path="gallery" element={<GalleryManagementPage />} />
              <Route path="facilities" element={<FacilitiesManagementPage />} />
              <Route
                path="events-pricing"
                element={<EventsPricingAdminPage />}
              />
              <Route path="meetings" element={<MeetingsManagementPage />} />
              <Route path="customers" element={<CustomersManagementPage />} />
              <Route path="settings" element={<WebsiteSettingsAdminPage />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Route>
          </Route>

          {/* Public Website Routes */}
          <Route element={<PublicLayout />}>
            <Route index element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/gallery" element={<GalleryPage />} />
            <Route path="/facilities" element={<FacilitiesPage />} />
            <Route path="/events-pricing" element={<EventsPricingPage />} />
            <Route path="/booking" element={<BookingPage />} />
            <Route path="/owner-profile" element={<OwnerProfilePage />} />
            <Route path="/schedule-meeting" element={<ScheduleMeetingPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/terms-and-conditions" element={<TermsPage />} />
            <Route
              path="/cancellation-refund-policy"
              element={<CancellationPolicyPage />}
            />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}
