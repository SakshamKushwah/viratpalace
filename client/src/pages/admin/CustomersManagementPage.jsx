import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Eye,
  Mail,
  Phone,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import { fetchAdminCustomers } from '../../services/adminService';
import { formatPaiseToInr } from '../../utils/formatCurrency';
import { formatDisplayDate } from '../../utils/formatDate';
import Badge from '../../components/common/Badge';
import AdminModal from '../../components/admin/AdminModal';

const SOURCE_OPTIONS = [
  { value: 'all', label: 'All Sources (Bookings & Meetings)' },
  { value: 'bookings', label: 'Bookings Only' },
  { value: 'meetings', label: 'Meetings Only' },
];

export default function CustomersManagementPage() {
  useDocumentMeta({ title: 'Customer Directory' });

  const [customers, setCustomers] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });

  const [search, setSearch] = useState('');
  const [source, setSource] = useState('all');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 15, source };
      if (search.trim()) params.search = search.trim();

      const res = await fetchAdminCustomers(params);
      setCustomers(res.customers);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      setError(err?.message || 'Unable to load customer records.');
    } finally {
      setLoading(false);
    }
  }, [page, search, source]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const handleReset = () => {
    setSearch('');
    setSource('all');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-label text-label-md uppercase tracking-[0.18em] text-gold-text mb-1">
            Client Relationships
          </p>
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Customer Directory
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Consolidated view of guests derived strictly from verified booking and meeting records.
          </p>
        </div>
        <div className="font-mono text-label-md text-light-on-surface-variant bg-light-surface-container px-3.5 py-2 rounded-md border border-light-outline-variant">
          Verified Contacts: <strong className="text-light-on-surface">{meta.total}</strong>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="p-4 rounded-lg bg-status-booked/10 border border-status-booked/30 text-status-booked flex items-center gap-3"
        >
          <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
          <p className="font-body text-body-md">{error}</p>
        </div>
      ) : null}

      {/* Filter Bar */}
      <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-4 shadow-ambient">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, phone, or email..."
              aria-label="Search customers"
              className="w-full h-11 pl-10 pr-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
            />
          </div>

          <select
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              setPage(1);
            }}
            aria-label="Filter customers by source"
            className="h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
          >
            {SOURCE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleReset}
            className="h-11 px-4 rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container-high font-label text-label-md text-light-on-surface inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Reset Filters
          </button>
        </div>
      </div>

      {/* Directory Table */}
      <div className="bg-light-surface-container rounded-xl border border-light-outline-variant shadow-ambient overflow-hidden">
        {loading ? (
          <div className="p-10 text-center font-body text-body-md text-light-on-surface-variant">
            Loading customer directory...
          </div>
        ) : customers.length === 0 ? (
          <div className="p-12 text-center">
            <Users
              className="w-10 h-10 text-gold-text mx-auto mb-3 opacity-80"
              aria-hidden="true"
            />
            <h3 className="font-headline text-title-lg text-light-on-surface mb-1">
              No Customer Records Available
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md mx-auto">
              {search || source !== 'all'
                ? 'No customer profiles match your current search or source filter.'
                : 'Customer profiles appear automatically once visitors schedule a meeting or place a venue booking.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-sm uppercase tracking-[0.12em] text-light-on-surface-variant">
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Contact Info</th>
                  <th className="py-3.5 px-4">Bookings</th>
                  <th className="py-3.5 px-4">Meetings</th>
                  <th className="py-3.5 px-4">Confirmed Value</th>
                  <th className="py-3.5 px-4">Last Activity</th>
                  <th className="py-3.5 px-4 text-right">History</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant/60 font-body text-body-md">
                {customers.map((c) => (
                  <tr
                    key={c.key}
                    className="hover:bg-light-surface-container-low/70 transition-colors"
                  >
                    <td className="py-4 px-4 align-top">
                      <div className="font-semibold text-light-on-surface">
                        {c.name}
                      </div>
                    </td>

                    <td className="py-4 px-4 align-top">
                      {c.phone ? (
                        <div className="text-label-md text-light-on-surface flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-gold-text shrink-0" aria-hidden="true" />
                          <span>{c.phone}</span>
                        </div>
                      ) : null}
                      {c.email ? (
                        <div className="text-label-md text-light-on-surface-variant flex items-center gap-1.5 mt-0.5">
                          <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate max-w-[220px]">{c.email}</span>
                        </div>
                      ) : null}
                    </td>

                    <td className="py-4 px-4 align-top">
                      <span className="font-mono font-semibold text-light-on-surface">
                        {c.bookingsCount}
                      </span>
                      {c.confirmedBookingsCount > 0 ? (
                        <span className="ml-1.5 text-label-sm text-status-available">
                          ({c.confirmedBookingsCount} confirmed)
                        </span>
                      ) : null}
                    </td>

                    <td className="py-4 px-4 align-top font-mono text-light-on-surface">
                      {c.meetingsCount}
                    </td>

                    <td className="py-4 px-4 align-top font-mono font-semibold text-royal-navy">
                      {formatPaiseToInr(c.confirmedValuePaise || 0)}
                    </td>

                    <td className="py-4 px-4 align-top text-label-md text-light-on-surface-variant">
                      {c.lastInteractionAtIst || '—'}
                    </td>

                    <td className="py-4 px-4 align-top text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedCustomer(c)}
                        className="px-3 py-1.5 rounded-md border border-light-outline-variant bg-pure-white hover:bg-light-surface-container-high font-label text-label-sm text-light-on-surface inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        Inspect History
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {meta.totalPages > 1 ? (
          <div className="px-5 py-3.5 bg-light-surface-container-low border-t border-light-outline-variant flex items-center justify-between gap-4">
            <span className="font-body text-label-md text-light-on-surface-variant">
              Page <strong>{meta.page}</strong> of <strong>{meta.totalPages}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-9 px-3 rounded-md border border-light-outline-variant bg-pure-white disabled:opacity-40 font-label text-label-sm inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="h-9 px-3 rounded-md border border-light-outline-variant bg-pure-white disabled:opacity-40 font-label text-label-sm inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
              >
                Next
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Customer Interaction History Modal */}
      <AdminModal
        isOpen={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        title={selectedCustomer ? selectedCustomer.name : 'Customer History'}
        subtitle={
          selectedCustomer
            ? [selectedCustomer.phone, selectedCustomer.email].filter(Boolean).join(' • ')
            : ''
        }
      >
        {selectedCustomer ? (
          <div className="space-y-6 font-body text-body-md">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant">
                <p className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
                  Total Bookings
                </p>
                <p className="font-headline text-headline-sm text-royal-navy mt-1">
                  {selectedCustomer.bookingsCount}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant">
                <p className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
                  Total Meetings
                </p>
                <p className="font-headline text-headline-sm text-royal-navy mt-1">
                  {selectedCustomer.meetingsCount}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant">
                <p className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
                  Confirmed Spend
                </p>
                <p className="font-mono text-title-md font-semibold text-royal-navy mt-1.5">
                  {formatPaiseToInr(selectedCustomer.confirmedValuePaise || 0)}
                </p>
              </div>
            </div>

            {/* Recent Bookings */}
            <div>
              <h3 className="font-headline text-title-md text-light-on-surface mb-2.5 flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-gold-text" aria-hidden="true" />
                Recent Bookings
              </h3>
              {selectedCustomer.bookings?.length > 0 ? (
                <div className="space-y-2">
                  {selectedCustomer.bookings.map((b) => (
                    <div
                      key={b.bookingCode}
                      className="p-3.5 rounded-lg border border-light-outline-variant flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-mono text-label-md font-semibold text-royal-navy">
                          {b.bookingCode}
                        </span>
                        <span className="mx-2 text-light-outline-variant">•</span>
                        <span className="font-medium text-light-on-surface">
                          {b.eventName}
                        </span>
                        <div className="text-label-md text-light-on-surface-variant mt-0.5">
                          {formatDisplayDate(b.startDate)}
                          {b.endDate && b.endDate !== b.startDate
                            ? ` to ${formatDisplayDate(b.endDate)}`
                            : ''}
                        </div>
                      </div>
                      <Badge
                        variant={
                          b.status === 'confirmed' ? 'available' : 'neutral'
                        }
                      >
                        {b.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-label-md text-light-on-surface-variant italic">
                  No booking records associated with this contact.
                </p>
              )}
            </div>

            {/* Recent Meetings */}
            <div>
              <h3 className="font-headline text-title-md text-light-on-surface mb-2.5">
                Recent Meeting Requests
              </h3>
              {selectedCustomer.meetings?.length > 0 ? (
                <div className="space-y-2">
                  {selectedCustomer.meetings.map((m) => (
                    <div
                      key={m.meetingCode}
                      className="p-3.5 rounded-lg border border-light-outline-variant flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-mono text-label-md font-semibold text-royal-navy">
                          {m.meetingCode}
                        </span>
                        <span className="mx-2 text-light-outline-variant">•</span>
                        <span className="font-medium text-light-on-surface">
                          {m.purpose}
                        </span>
                        <div className="text-label-md text-light-on-surface-variant mt-0.5">
                          {formatDisplayDate(m.date) || m.date}
                        </div>
                      </div>
                      <Badge
                        variant={
                          m.status === 'approved'
                            ? 'available'
                            : m.status === 'pending' || m.status === 'rescheduled'
                              ? 'gold'
                              : 'neutral'
                        }
                      >
                        {m.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-label-md text-light-on-surface-variant italic">
                  No meeting requests associated with this contact.
                </p>
              )}
            </div>
          </div>
        ) : null}
      </AdminModal>
    </div>
  );
}
