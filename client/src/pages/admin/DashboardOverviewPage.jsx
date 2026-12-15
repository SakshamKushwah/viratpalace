import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  IndianRupee,
  RefreshCw,
  Settings,
  Wallet,
} from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import { fetchAdminOverview } from '../../services/adminService';
import { formatPaiseToInr } from '../../utils/formatCurrency';
import { formatDisplayDate } from '../../utils/formatDate';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';

export default function DashboardOverviewPage() {
  useDocumentMeta({ title: 'Dashboard Overview' });

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAdminOverview();
      setOverview(data);
    } catch (err) {
      setError(err?.message || 'Failed to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  if (loading) {
    return (
      <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-8 text-center">
        <p className="font-body text-body-md text-light-on-surface-variant">
          Loading real-time venue overview...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="bg-light-surface-container rounded-xl border border-status-booked/40 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3 text-status-booked">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="font-body text-body-md">{error}</span>
        </div>
        <Button variant="outline" size="sm" icon={RefreshCw} onClick={loadOverview}>
          Retry
        </Button>
      </div>
    );
  }

  const counts = overview?.counts || {};
  const revenue = overview?.revenue || {};
  const upcomingBookings = overview?.upcomingBookings || [];
  const recentBookings = overview?.recentBookings || [];
  const monthlyOverview = overview?.monthlyOverview || [];

  const kpiCards = [
    {
      label: 'Total Bookings',
      value: counts.totalBookings ?? 0,
      sub: `${counts.confirmedBookings ?? 0} confirmed · ${counts.pendingHolds ?? 0} active hold(s)`,
      icon: ClipboardList,
      to: '/admin/bookings',
    },
    {
      label: 'Upcoming Celebrations',
      value: counts.upcomingBookings ?? 0,
      sub: 'Confirmed future dates',
      icon: CalendarCheck,
      to: '/admin/calendar',
    },
    {
      label: 'Pending Meetings',
      value: counts.pendingMeetings ?? 0,
      sub: 'Awaiting owner action',
      icon: CalendarRange,
      to: '/admin/meetings',
    },
    {
      label: 'Payments Collected',
      value: formatPaiseToInr(revenue.capturedPaymentsPaise ?? 0),
      sub: `${revenue.capturedPaymentsCount ?? 0} captured transaction(s)`,
      icon: IndianRupee,
      to: '/admin/bookings',
    },
    {
      label: 'Confirmed Booking Value',
      value: formatPaiseToInr(revenue.confirmedTotalValuePaise ?? 0),
      sub: 'Total value of confirmed events',
      icon: Wallet,
      to: '/admin/bookings',
    },
    {
      label: 'Outstanding Balances',
      value: formatPaiseToInr(revenue.outstandingBalancePaise ?? 0),
      sub: 'Remaining balance on confirmed events',
      icon: CalendarDays,
      to: '/admin/bookings',
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      {/* Top Action Banner */}
      <div className="bg-light-primary text-pure-white rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4 border border-champagne-gold/40">
        <div className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-champagne-gold uppercase tracking-widest">
            Live Venue Summary
          </span>
          <h2 className="font-headline text-headline-md text-pure-white">
            Welcome to Virat Palace Management
          </h2>
          <p className="font-body text-body-md text-ivory/90">
            All metrics below are calculated directly from verified MongoDB
            records—zero estimated or sample figures.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Button
            to="/admin/calendar"
            variant="secondary"
            size="sm"
            icon={CalendarDays}
          >
            Manage Calendar
          </Button>
          <Button
            to="/admin/settings"
            variant="outline-light"
            size="sm"
            icon={Settings}
          >
            Venue Settings
          </Button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link
              key={kpi.label}
              to={kpi.to}
              className="bg-light-surface-container rounded-xl border border-light-outline-variant p-5 shadow-ambient hover:border-light-primary transition-colors flex items-start justify-between gap-4"
            >
              <div className="flex flex-col gap-1 min-w-0">
                <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  {kpi.label}
                </span>
                <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  {kpi.value}
                </span>
                <span className="font-body text-body-md text-gold-text">
                  {kpi.sub}
                </span>
              </div>
              <div className="w-11 h-11 rounded-md bg-light-secondary-container flex items-center justify-center shrink-0">
                <Icon
                  className="w-5 h-5 text-light-on-secondary-container"
                  aria-hidden="true"
                />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Upcoming Celebrations & Recent Booking Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-light-surface-container rounded-xl border border-light-outline-variant p-6 shadow-ambient flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-light-outline-variant">
            <h3 className="font-title text-title-lg text-light-on-surface">
              Upcoming Confirmed Bookings
            </h3>
            <Link
              to="/admin/bookings"
              className="font-label text-label-sm text-light-primary hover:text-gold-text inline-flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          {upcomingBookings.length === 0 ? (
            <div className="py-8 text-center flex flex-col items-center gap-2">
              <p className="font-body text-body-md text-light-on-surface-variant">
                No upcoming confirmed bookings exist in the database yet.
              </p>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-light-outline-variant">
              {upcomingBookings.map((b) => (
                <div
                  key={b._id}
                  className="py-3.5 flex items-center justify-between gap-3 flex-wrap"
                >
                  <div className="flex flex-col">
                    <span className="font-label text-label-lg text-light-on-surface">
                      {b.customer?.fullName} • {b.eventNameSnapshot}
                    </span>
                    <span className="font-body text-body-md text-light-on-surface-variant">
                      {formatDisplayDate(b.startDate)}
                      {b.endDate !== b.startDate
                        ? ` – ${formatDisplayDate(b.endDate)}`
                        : ''}{' '}
                      ({b.expectedGuests} guests)
                    </span>
                  </div>
                  <span className="font-mono text-mono-md text-gold-text">
                    {b.bookingCode}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-6 bg-light-surface-container rounded-xl border border-light-outline-variant p-6 shadow-ambient flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-light-outline-variant">
            <h3 className="font-title text-title-lg text-light-on-surface">
              Recent Booking Activity
            </h3>
            <Badge variant="neutral">{recentBookings.length} recent</Badge>
          </div>

          {recentBookings.length === 0 ? (
            <div className="py-8 text-center flex flex-col items-center gap-2">
              <p className="font-body text-body-md text-light-on-surface-variant">
                No booking activity has been recorded yet.
              </p>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-light-outline-variant">
              {recentBookings.map((b) => (
                <div
                  key={b._id}
                  className="py-3.5 flex items-center justify-between gap-3 flex-wrap"
                >
                  <div className="flex flex-col">
                    <span className="font-label text-label-lg text-light-on-surface">
                      {b.bookingCode} — {b.eventNameSnapshot}
                    </span>
                    <span className="font-body text-body-md text-light-on-surface-variant">
                      {b.customer?.fullName} •{' '}
                      {formatPaiseToInr(b.pricing?.totalAmountPaise ?? 0)}
                    </span>
                  </div>
                  <Badge
                    variant={b.status === 'confirmed' ? 'available' : 'pending'}
                  >
                    {b.status.replace('_', ' ')}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Monthly Booking Overview */}
      <section className="bg-light-surface-container rounded-xl border border-light-outline-variant p-6 shadow-ambient flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-light-outline-variant">
          <h3 className="font-title text-title-lg text-light-on-surface">
            Monthly Booking Overview
          </h3>
          <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
            Aggregated by Event Month
          </span>
        </div>

        {monthlyOverview.length === 0 ? (
          <div className="py-8 text-center">
            <p className="font-body text-body-md text-light-on-surface-variant">
              Monthly booking breakdowns will appear automatically once booking
              records exist.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant text-light-on-surface-variant font-label text-label-sm uppercase">
                  <th className="py-3 pr-4">Month</th>
                  <th className="py-3 px-4">Total Requests</th>
                  <th className="py-3 px-4">Confirmed Bookings</th>
                  <th className="py-3 pl-4 text-right">Confirmed Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant font-body text-body-md">
                {monthlyOverview.map((m) => (
                  <tr key={m.month}>
                    <td className="py-3 pr-4 font-mono text-mono-md font-bold text-light-on-surface">
                      {m.month}
                    </td>
                    <td className="py-3 px-4">{m.totalBookings}</td>
                    <td className="py-3 px-4">{m.confirmedBookings}</td>
                    <td className="py-3 pl-4 text-right font-mono text-mono-md text-light-primary">
                      {formatPaiseToInr(m.confirmedValuePaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
