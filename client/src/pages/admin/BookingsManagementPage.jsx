import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Plus,
  RotateCcw,
  Search,
  XCircle,
} from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import {
  createAdminManualBooking,
  fetchAdminBookingById,
  fetchAdminBookings,
  fetchAdminEvents,
  updateAdminBookingStatus,
} from '../../services/adminService';
import { formatPaiseToInr } from '../../utils/formatCurrency';
import { formatDisplayDate, getTodayIsoLocal } from '../../utils/formatDate';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import AdminModal from '../../components/admin/AdminModal';

const BOOKING_STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'pending_hold', label: 'Pending Hold' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'payment_failed', label: 'Payment Failed' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'expired', label: 'Expired' },
  { value: 'expired_conflict', label: 'Expired (Refund Required)' },
  { value: 'completed', label: 'Completed' },
];

function getStatusBadgeVariant(status) {
  if (status === 'confirmed' || status === 'completed') return 'available';
  if (status === 'pending_hold') return 'gold';
  return 'neutral';
}

export default function BookingsManagementPage() {
  useDocumentMeta({ title: 'Booking Management' });

  const todayIso = useMemo(() => getTodayIsoLocal(), []);

  const [bookings, setBookings] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [events, setEvents] = useState([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [eventFilter, setEventFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [selectedBooking, setSelectedBooking] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Status Action Modal ({ type: 'confirm' | 'reject' | 'cancel', booking })
  const [actionModal, setActionModal] = useState(null);
  const [actionAmountPaidInr, setActionAmountPaidInr] = useState('');
  const [actionReason, setActionReason] = useState('');
  const [actionOwnerNotes, setActionOwnerNotes] = useState('');
  const [actionSubmitting, setActionSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');

  // Manual Walk-In Booking Modal
  const [manualOpen, setManualOpen] = useState(false);
  const [manualSubmitting, setManualSubmitting] = useState(false);
  const [manualError, setManualError] = useState('');
  const [manualForm, setManualForm] = useState({
    eventId: '',
    startDate: '',
    endDate: '',
    expectedGuests: '100',
    fullName: '',
    mobile: '',
    email: '',
    useCustomQuotation: true,
    customTotalInr: '',
    customQuotationNote: '',
    amountPaidInr: '0',
    status: 'confirmed',
    additionalRequirements: '',
    ownerNotes: '',
  });

  useEffect(() => {
    fetchAdminEvents()
      .then((list) => {
        setEvents(list);
        if (list.length > 0) {
          setManualForm((prev) => ({
            ...prev,
            eventId: prev.eventId || list[0]._id,
          }));
        }
      })
      .catch(() => {});
  }, []);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 12 };
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      if (eventFilter) params.eventId = eventFilter;

      const res = await fetchAdminBookings(params);
      setBookings(res.bookings);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      setError(err?.message || 'Unable to load bookings.');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, eventFilter]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleOpenDetail = async (id) => {
    setDetailLoading(true);
    try {
      const full = await fetchAdminBookingById(id);
      setSelectedBooking(full);
    } catch (err) {
      setError(err?.message || 'Failed to load booking details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setEventFilter('');
    setPage(1);
  };

  const openStatusAction = (type, booking) => {
    setActionError('');
    setFeedback('');
    const currentPaidRupees = (booking.pricing?.amountPaidPaise ?? 0) / 100;
    const defaultAdvanceRupees =
      currentPaidRupees > 0
        ? currentPaidRupees
        : (booking.pricing?.advanceAmountPaise ?? 0) / 100;
    setActionAmountPaidInr(String(defaultAdvanceRupees || 0));
    setActionReason('');
    setActionOwnerNotes(booking.ownerNotes || '');
    setActionModal({ type, booking });
  };

  const handleQuickMarkCompleted = async (booking) => {
    setError('');
    setFeedback('');
    setActionSubmitting(true);
    try {
      const updated = await updateAdminBookingStatus(booking._id, {
        status: 'completed',
      });
      setFeedback(`Booking ${booking.bookingCode} marked as completed.`);
      if (selectedBooking?._id === booking._id && updated) {
        setSelectedBooking(updated);
      }
      await loadBookings();
    } catch (err) {
      setError(err?.message || 'Unable to mark booking as completed.');
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleStatusActionSubmit = async (e) => {
    e.preventDefault();
    if (!actionModal) return;

    const { type, booking } = actionModal;
    setActionError('');
    setFeedback('');

    if ((type === 'reject' || type === 'cancel') && !actionReason.trim()) {
      setActionError('Please enter a brief reason for this status change.');
      return;
    }

    let payload;
    if (type === 'confirm') {
      const paidInr =
        actionAmountPaidInr.trim() === '' ? 0 : Number(actionAmountPaidInr);
      if (Number.isNaN(paidInr) || paidInr < 0) {
        setActionError('Amount paid (INR) must be 0 or greater.');
        return;
      }
      payload = {
        status: 'confirmed',
        amountPaidPaise: Math.round(paidInr * 100),
        ownerNotes: actionOwnerNotes.trim() || null,
      };
    } else if (type === 'reject') {
      payload = {
        status: 'rejected',
        rejectionReason: actionReason.trim(),
        ownerNotes: actionOwnerNotes.trim() || null,
      };
    } else {
      payload = {
        status: 'cancelled',
        cancellationReason: actionReason.trim(),
        ownerNotes: actionOwnerNotes.trim() || null,
      };
    }

    setActionSubmitting(true);
    try {
      const updated = await updateAdminBookingStatus(booking._id, payload);
      setActionModal(null);
      setFeedback(
        `Booking ${booking.bookingCode} updated to ${payload.status}.`
      );
      if (selectedBooking?._id === booking._id && updated) {
        setSelectedBooking(updated);
      }
      await loadBookings();
    } catch (err) {
      setActionError(err?.message || 'Unable to update booking status.');
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleCreateManualBooking = async (e) => {
    e.preventDefault();
    setManualError('');
    setFeedback('');

    if (!manualForm.eventId) {
      setManualError('Please select an event category.');
      return;
    }
    if (!manualForm.startDate || !manualForm.endDate) {
      setManualError('Please select start and end dates.');
      return;
    }
    if (manualForm.endDate < manualForm.startDate) {
      setManualError('End date must be on or after start date.');
      return;
    }

    const guests = parseInt(manualForm.expectedGuests, 10);
    if (!guests || guests < 1) {
      setManualError('Expected guests must be at least 1.');
      return;
    }

    const paidInr =
      manualForm.amountPaidInr.trim() === ''
        ? 0
        : Number(manualForm.amountPaidInr);
    if (Number.isNaN(paidInr) || paidInr < 0) {
      setManualError('Amount paid (INR) must be 0 or greater.');
      return;
    }

    let customTotalAmountPaise;
    if (manualForm.useCustomQuotation) {
      const customInr = Number(manualForm.customTotalInr);
      if (
        manualForm.customTotalInr.trim() === '' ||
        Number.isNaN(customInr) ||
        customInr < 0
      ) {
        setManualError('Enter a valid custom quotation total in INR.');
        return;
      }
      customTotalAmountPaise = Math.round(customInr * 100);
    }

    setManualSubmitting(true);
    try {
      const payload = {
        eventId: manualForm.eventId,
        startDate: manualForm.startDate,
        endDate: manualForm.endDate,
        expectedGuests: guests,
        customer: {
          fullName: manualForm.fullName.trim(),
          mobile: manualForm.mobile.trim(),
          email: manualForm.email.trim(),
        },
        amountPaidPaise: Math.round(paidInr * 100),
        status: manualForm.status,
        additionalRequirements: manualForm.additionalRequirements.trim(),
        ownerNotes: manualForm.ownerNotes.trim() || null,
      };

      if (manualForm.useCustomQuotation) {
        payload.customTotalAmountPaise = customTotalAmountPaise;
        payload.customQuotationNote =
          manualForm.customQuotationNote.trim() || 'Walk-in custom quotation';
      }

      const created = await createAdminManualBooking(payload);
      setManualOpen(false);
      setFeedback(
        `Manual booking ${created?.bookingCode || ''} created (${payload.status}).`
      );
      setManualForm((prev) => ({
        ...prev,
        startDate: '',
        endDate: '',
        fullName: '',
        mobile: '',
        email: '',
        customTotalInr: '',
        customQuotationNote: '',
        amountPaidInr: '0',
        additionalRequirements: '',
        ownerNotes: '',
      }));
      await loadBookings();
    } catch (err) {
      setManualError(err?.message || 'Unable to create walk-in booking.');
    } finally {
      setManualSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Manual Booking Trigger */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-label text-label-md uppercase tracking-[0.18em] text-gold-text mb-1">
            Reservations &amp; Holds
          </p>
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Booking Management
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Inspect online customer holds, confirm reservations, release cancelled dates, or record walk-in bookings.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          size="md"
          icon={Plus}
          onClick={() => {
            setManualError('');
            setManualOpen(true);
          }}
        >
          New Walk-In Booking
        </Button>
      </div>

      {feedback ? (
        <div
          role="status"
          className="p-4 rounded-xl bg-status-available/10 border border-status-available/30 flex items-center gap-2.5 text-status-available font-body text-body-md"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      ) : null}

      {/* Search & Filters Card */}
      <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-5 shadow-ambient flex flex-col gap-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-5 flex flex-col gap-1.5">
            <label
              htmlFor="booking-admin-search"
              className="font-label text-label-sm text-light-on-surface-variant uppercase"
            >
              Search Bookings
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-light-outline absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="booking-admin-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Booking code, customer name, mobile, email..."
                className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              />
            </div>
          </div>

          <div className="md:col-span-3 flex flex-col gap-1.5">
            <label
              htmlFor="booking-status-filter"
              className="font-label text-label-sm text-light-on-surface-variant uppercase"
            >
              Booking Status
            </label>
            <select
              id="booking-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
            >
              {BOOKING_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex flex-col gap-1.5">
            <label
              htmlFor="booking-event-filter"
              className="font-label text-label-sm text-light-on-surface-variant uppercase"
            >
              Event Category
            </label>
            <select
              id="booking-event-filter"
              value={eventFilter}
              onChange={(e) => {
                setEventFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
            >
              <option value="">All Categories</option>
              {events.map((evt) => (
                <option key={evt._id} value={evt._id}>
                  {evt.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-1 flex">
            <button
              type="button"
              onClick={handleResetFilters}
              aria-label="Reset filters"
              title="Reset filters"
              className="w-full min-h-[44px] rounded-md border border-light-outline-variant bg-light-surface hover:border-light-primary inline-flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="p-4 rounded-xl bg-status-booked/10 border border-status-booked/30 flex items-center gap-2.5 text-status-booked font-body text-body-md"
        >
          <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* Bookings List Table / Empty State */}
      <div className="bg-light-surface-container rounded-xl border border-light-outline-variant shadow-ambient overflow-hidden">
        {loading ? (
          <div className="p-10 text-center font-body text-body-md text-light-on-surface-variant">
            Loading booking records...
          </div>
        ) : bookings.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center gap-3">
            <h3 className="font-title text-title-lg text-light-on-surface">
              No Booking Records Found
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
              {search || statusFilter || eventFilter
                ? 'No bookings match your active filters. Reset filters to inspect all records.'
                : 'No online customer holds or walk-in reservations have been recorded yet.'}
            </p>
            {(search || statusFilter || eventFilter) && (
              <Button variant="outline" size="sm" onClick={handleResetFilters}>
                Clear Filters
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface border-b border-light-outline-variant font-label text-label-sm uppercase text-light-on-surface-variant">
                  <th className="p-4">Booking Code</th>
                  <th className="p-4">Customer</th>
                  <th className="p-4">Event &amp; Dates</th>
                  <th className="p-4">Guests</th>
                  <th className="p-4">Total (INR)</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant font-body text-body-md">
                {bookings.map((b) => (
                  <tr key={b._id} className="hover:bg-light-surface/60">
                    <td className="p-4 align-top">
                      <div className="font-mono text-mono-md font-bold text-light-primary">
                        {b.bookingCode}
                      </div>
                      <div className="text-label-sm text-light-on-surface-variant mt-0.5">
                        {b.source === 'owner_manual' ? 'Walk-In' : 'Online'}
                      </div>
                    </td>
                    <td className="p-4 align-top">
                      <div className="font-label text-label-lg text-light-on-surface">
                        {b.customer?.fullName}
                      </div>
                      <div className="text-light-on-surface-variant">
                        {b.customer?.mobile}
                      </div>
                    </td>
                    <td className="p-4 align-top">
                      <div className="font-label text-label-lg text-light-on-surface">
                        {b.eventNameSnapshot}
                      </div>
                      <div className="text-light-on-surface-variant">
                        {formatDisplayDate(b.startDate)}
                        {b.endDate !== b.startDate
                          ? ` – ${formatDisplayDate(b.endDate)}`
                          : ''}{' '}
                        ({b.totalDays}d)
                      </div>
                      {b.status === 'pending_hold' && b.holdExpiresAtIst ? (
                        <div className="text-label-sm text-gold-text flex items-center gap-1 mt-1">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Hold: {b.holdExpiresAtIst}</span>
                        </div>
                      ) : null}
                    </td>
                    <td className="p-4 align-top tabular-nums">
                      {b.expectedGuests}
                    </td>
                    <td className="p-4 align-top font-mono text-mono-md">
                      <div>
                        {formatPaiseToInr(b.pricing?.totalAmountPaise ?? 0)}
                      </div>
                      {(b.pricing?.amountPaidPaise ?? 0) > 0 ? (
                        <div className="text-label-sm text-status-available">
                          Paid: {formatPaiseToInr(b.pricing.amountPaidPaise)}
                        </div>
                      ) : null}
                    </td>
                    <td className="p-4 align-top">
                      <Badge variant={getStatusBadgeVariant(b.status)}>
                        {b.status.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td className="p-4 align-top text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          icon={Eye}
                          disabled={detailLoading}
                          onClick={() => handleOpenDetail(b._id)}
                        >
                          Inspect
                        </Button>

                        {(b.status === 'pending_hold' ||
                          b.status === 'payment_failed' ||
                          b.status === 'expired') && (
                          <button
                            type="button"
                            onClick={() => openStatusAction('confirm', b)}
                            className="px-2.5 py-1.5 rounded-md bg-status-available/15 border border-status-available/40 hover:bg-status-available hover:text-pure-white font-label text-label-sm text-status-available inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <CheckCircle2
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                            Confirm
                          </button>
                        )}

                        {b.status === 'pending_hold' && (
                          <button
                            type="button"
                            onClick={() => openStatusAction('reject', b)}
                            className="px-2.5 py-1.5 rounded-md bg-status-booked/10 border border-status-booked/30 hover:bg-status-booked hover:text-pure-white font-label text-label-sm text-status-booked inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <XCircle
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                            Reject
                          </button>
                        )}

                        {b.status === 'confirmed' && (
                          <button
                            type="button"
                            onClick={() => openStatusAction('cancel', b)}
                            className="px-2.5 py-1.5 rounded-md bg-status-booked/10 border border-status-booked/30 hover:bg-status-booked hover:text-pure-white font-label text-label-sm text-status-booked inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {meta.totalPages > 1 ? (
          <div className="px-5 py-3.5 border-t border-light-outline-variant flex items-center justify-between gap-3">
            <span className="font-body text-body-md text-light-on-surface-variant">
              Page {meta.page} of {meta.totalPages} ({meta.total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
                className="w-10 h-10 rounded-md border border-light-outline-variant inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
                aria-label="Next page"
                className="w-10 h-10 rounded-md border border-light-outline-variant inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Booking Detail Modal */}
      <AdminModal
        isOpen={Boolean(selectedBooking)}
        title={
          selectedBooking
            ? `Booking ${selectedBooking.bookingCode}`
            : 'Booking Details'
        }
        subtitle={selectedBooking?.eventNameSnapshot}
        onClose={() => setSelectedBooking(null)}
      >
        {selectedBooking ? (
          <div className="flex flex-col gap-5 font-body text-body-md">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={getStatusBadgeVariant(selectedBooking.status)}>
                  Status: {selectedBooking.status.replace('_', ' ')}
                </Badge>
                <Badge variant="gold">
                  Payment: {selectedBooking.paymentStatus?.replace('_', ' ')}
                </Badge>
                <Badge variant="neutral">
                  Source: {selectedBooking.source}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(selectedBooking.status === 'pending_hold' ||
                  selectedBooking.status === 'payment_failed' ||
                  selectedBooking.status === 'expired') && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => openStatusAction('confirm', selectedBooking)}
                  >
                    Confirm Booking
                  </Button>
                )}
                {selectedBooking.status === 'confirmed' && (
                  <>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={actionSubmitting}
                      onClick={() => handleQuickMarkCompleted(selectedBooking)}
                    >
                      Mark Completed
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        openStatusAction('cancel', selectedBooking)
                      }
                    >
                      Cancel Booking
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-lg bg-light-surface border border-light-outline-variant">
              <div>
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                  Customer Name
                </span>
                <div className="font-label text-label-lg text-light-on-surface">
                  {selectedBooking.customer?.fullName}
                </div>
              </div>
              <div>
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                  Expected Guests
                </span>
                <div className="font-label text-label-lg text-light-on-surface">
                  {selectedBooking.expectedGuests} Guests
                </div>
              </div>
              <div>
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                  Mobile Number
                </span>
                <div>{selectedBooking.customer?.mobile}</div>
              </div>
              <div>
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                  Email Address
                </span>
                <div className="break-all">
                  {selectedBooking.customer?.email}
                </div>
              </div>
              <div className="sm:col-span-2">
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                  Celebration Dates
                </span>
                <div className="font-label text-label-lg text-light-on-surface">
                  {formatDisplayDate(selectedBooking.startDate)} –{' '}
                  {formatDisplayDate(selectedBooking.endDate)} (
                  {selectedBooking.totalDays} day(s))
                </div>
              </div>
              {selectedBooking.holdExpiresAtIst &&
              selectedBooking.status === 'pending_hold' ? (
                <div className="sm:col-span-2">
                  <span className="font-label text-label-sm uppercase text-gold-text">
                    Temporary Hold Expires (IST)
                  </span>
                  <div className="font-mono text-mono-md text-royal-navy">
                    {selectedBooking.holdExpiresAtIst}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="p-4 rounded-lg bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2">
              <span className="font-label text-label-sm uppercase text-gold-text">
                Itemized Financial Summary (INR)
              </span>
              <div className="flex justify-between">
                <span>Base Venue Subtotal</span>
                <span className="font-mono text-mono-md">
                  {formatPaiseToInr(
                    selectedBooking.pricing?.baseSubtotalPaise ?? 0
                  )}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Additional Facilities</span>
                <span className="font-mono text-mono-md">
                  {formatPaiseToInr(
                    selectedBooking.pricing?.amenitiesTotalPaise ?? 0
                  )}
                </span>
              </div>
              {selectedBooking.selectedAmenities?.length > 0 ? (
                <div className="pl-3 border-l-2 border-champagne-gold/60 space-y-1 text-label-md text-light-on-surface-variant">
                  {selectedBooking.selectedAmenities.map((am, idx) => (
                    <div
                      key={`${am.amenityId}-${idx}`}
                      className="flex justify-between"
                    >
                      <span>
                        {am.nameSnapshot} (×{am.quantity})
                      </span>
                      <span className="font-mono">
                        {formatPaiseToInr(am.subtotalPaise ?? 0)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="flex justify-between">
                <span>Discount</span>
                <span className="font-mono text-mono-md">
                  -{' '}
                  {formatPaiseToInr(
                    selectedBooking.pricing?.discountAmountPaise ?? 0
                  )}
                </span>
              </div>
              {(selectedBooking.pricing?.taxAmountPaise ?? 0) > 0 ? (
                <div className="flex justify-between">
                  <span>Taxes / GST</span>
                  <span className="font-mono text-mono-md">
                    {formatPaiseToInr(selectedBooking.pricing.taxAmountPaise)}
                  </span>
                </div>
              ) : null}
              <div className="flex justify-between pt-2 border-t border-light-outline-variant font-bold text-light-on-surface">
                <span>Total Amount</span>
                <span className="font-mono text-mono-md">
                  {formatPaiseToInr(
                    selectedBooking.pricing?.totalAmountPaise ?? 0
                  )}
                </span>
              </div>
              <div className="flex justify-between text-status-available">
                <span>Amount Paid</span>
                <span className="font-mono text-mono-md">
                  {formatPaiseToInr(
                    selectedBooking.pricing?.amountPaidPaise ?? 0
                  )}
                </span>
              </div>
              <div className="flex justify-between text-gold-text">
                <span>Remaining Balance</span>
                <span className="font-mono text-mono-md">
                  {formatPaiseToInr(
                    selectedBooking.pricing?.remainingBalancePaise ?? 0
                  )}
                </span>
              </div>
            </div>

            {/* Razorpay & Offline Payment Transactions Ledger */}
            {Array.isArray(selectedBooking.payments) &&
            selectedBooking.payments.length > 0 ? (
              <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant space-y-2.5">
                <span className="font-label text-label-sm uppercase text-gold-text">
                  Payment Transactions ({selectedBooking.payments.length})
                </span>
                <div className="space-y-2">
                  {selectedBooking.payments.map((pay) => (
                    <div
                      key={pay._id}
                      className="p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-wrap items-start justify-between gap-2 text-label-md"
                    >
                      <div className="space-y-0.5">
                        <div className="font-mono font-semibold text-light-primary">
                          {pay.gatewayPaymentId ||
                            pay.gatewayOrderId ||
                            pay.paymentMode}
                        </div>
                        {pay.gatewayOrderId && pay.gatewayPaymentId ? (
                          <div className="font-mono text-label-sm text-light-on-surface-variant">
                            Order: {pay.gatewayOrderId}
                          </div>
                        ) : null}
                        <div className="text-label-sm text-light-on-surface-variant">
                          {pay.paidAtIst || pay.createdAtIst || ''}
                        </div>
                        {pay.failureReason ? (
                          <div className="text-label-sm text-status-booked">
                            Reason: {pay.failureReason}
                          </div>
                        ) : null}
                      </div>
                      <div className="text-right space-y-1">
                        <div className="font-mono font-bold text-light-on-surface">
                          {formatPaiseToInr(pay.amountPaise ?? 0)}
                        </div>
                        <Badge
                          variant={
                            pay.status === 'captured'
                              ? 'available'
                              : pay.status === 'created'
                                ? 'gold'
                                : 'neutral'
                          }
                        >
                          {pay.status.replace('_', ' ')}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {selectedBooking.additionalRequirements ? (
              <div>
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                  Customer Requirements
                </span>
                <p className="mt-1 text-light-on-surface whitespace-pre-line">
                  {selectedBooking.additionalRequirements}
                </p>
              </div>
            ) : null}

            {selectedBooking.customerMessage ? (
              <div>
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                  Customer Note
                </span>
                <p className="mt-1 text-light-on-surface whitespace-pre-line">
                  {selectedBooking.customerMessage}
                </p>
              </div>
            ) : null}

            {selectedBooking.ownerNotes ||
            selectedBooking.rejectionReason ||
            selectedBooking.cancellationReason ? (
              <div className="p-3.5 rounded-lg bg-ivory border border-champagne-gold/40 space-y-1">
                <span className="font-label text-label-sm uppercase text-gold-text">
                  Administrative Notes
                </span>
                {selectedBooking.rejectionReason ? (
                  <p className="text-status-booked">
                    <strong>Rejection:</strong>{' '}
                    {selectedBooking.rejectionReason}
                  </p>
                ) : null}
                {selectedBooking.cancellationReason ? (
                  <p className="text-status-booked">
                    <strong>Cancellation:</strong>{' '}
                    {selectedBooking.cancellationReason}
                  </p>
                ) : null}
                {selectedBooking.ownerNotes ? (
                  <p className="text-light-on-surface whitespace-pre-line">
                    {selectedBooking.ownerNotes}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </AdminModal>

      {/* Confirm / Reject / Cancel Booking Action Modal */}
      <AdminModal
        isOpen={Boolean(actionModal)}
        onClose={() => {
          if (!actionSubmitting) setActionModal(null);
        }}
        title={
          actionModal?.type === 'confirm'
            ? 'Confirm Venue Booking'
            : actionModal?.type === 'reject'
              ? 'Reject Temporary Hold'
              : 'Cancel Booking & Release Dates'
        }
        subtitle={
          actionModal?.booking
            ? `${actionModal.booking.bookingCode} — ${actionModal.booking.customer?.fullName}`
            : ''
        }
        maxWidthClass="max-w-lg"
      >
        {actionModal ? (
          <form onSubmit={handleStatusActionSubmit} className="space-y-4">
            {actionError ? (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-status-booked/10 border border-status-booked/30 text-status-booked font-body text-body-md flex items-start gap-2.5"
              >
                <AlertCircle
                  className="w-5 h-5 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{actionError}</span>
              </div>
            ) : null}

            <div className="p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant font-body text-label-md text-light-on-surface-variant space-y-1">
              <div>
                <strong className="text-light-on-surface">Dates:</strong>{' '}
                {formatDisplayDate(actionModal.booking.startDate)} –{' '}
                {formatDisplayDate(actionModal.booking.endDate)} (
                {actionModal.booking.totalDays}d)
              </div>
              <div>
                <strong className="text-light-on-surface">Total Quote:</strong>{' '}
                {formatPaiseToInr(
                  actionModal.booking.pricing?.totalAmountPaise ?? 0
                )}
              </div>
            </div>

            {actionModal.type === 'confirm' ? (
              <div>
                <label
                  htmlFor="booking-confirm-paid-inr"
                  className="block font-label text-label-md text-light-on-surface mb-1.5"
                >
                  Total Advance / Payment Collected So Far (₹ INR)
                </label>
                <input
                  id="booking-confirm-paid-inr"
                  type="number"
                  min="0"
                  step="1"
                  value={actionAmountPaidInr}
                  onChange={(e) => setActionAmountPaidInr(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface"
                />
                <p className="font-body text-label-sm text-light-on-surface-variant mt-1">
                  Confirming locks all celebration dates as Booked on the venue
                  calendar.
                </p>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="booking-action-reason"
                  className="block font-label text-label-md text-light-on-surface mb-1.5"
                >
                  {actionModal.type === 'reject'
                    ? 'Reason for Rejection *'
                    : 'Reason for Cancellation *'}
                </label>
                <textarea
                  id="booking-action-reason"
                  rows={3}
                  required
                  maxLength={500}
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder="Enter reason (selected dates will be immediately released back to Available)..."
                  className="w-full p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="booking-action-notes"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                Internal Owner Notes (Optional)
              </label>
              <textarea
                id="booking-action-notes"
                rows={2}
                maxLength={1000}
                value={actionOwnerNotes}
                onChange={(e) => setActionOwnerNotes(e.target.value)}
                placeholder="Payment reference or administrative remarks..."
                className="w-full p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={actionSubmitting}
                onClick={() => setActionModal(null)}
              >
                Close
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={actionSubmitting}
              >
                {actionSubmitting
                  ? 'Saving...'
                  : actionModal.type === 'confirm'
                    ? 'Confirm & Lock Dates'
                    : actionModal.type === 'reject'
                      ? 'Reject & Release Hold'
                      : 'Cancel Booking'}
              </Button>
            </div>
          </form>
        ) : null}
      </AdminModal>

      {/* New Walk-In / Manual Booking Modal */}
      <AdminModal
        isOpen={manualOpen}
        onClose={() => {
          if (!manualSubmitting) setManualOpen(false);
        }}
        title="Record Walk-In / Offline Booking"
        subtitle="Lock calendar dates directly for in-person or telephone reservations"
      >
        <form onSubmit={handleCreateManualBooking} className="space-y-4">
          {manualError ? (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-status-booked/10 border border-status-booked/30 text-status-booked font-body text-body-md flex items-start gap-2.5"
            >
              <AlertCircle
                className="w-5 h-5 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{manualError}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="manual-event"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Event Category *
              </label>
              <select
                id="manual-event"
                required
                value={manualForm.eventId}
                onChange={(e) =>
                  setManualForm((p) => ({ ...p, eventId: e.target.value }))
                }
                className="w-full h-11 px-3 rounded-md bg-light-surface border border-light-outline-variant font-body text-body-md"
              >
                {events.map((evt) => (
                  <option key={evt._id} value={evt._id}>
                    {evt.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="manual-status"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Initial Status *
              </label>
              <select
                id="manual-status"
                value={manualForm.status}
                onChange={(e) =>
                  setManualForm((p) => ({ ...p, status: e.target.value }))
                }
                className="w-full h-11 px-3 rounded-md bg-light-surface border border-light-outline-variant font-body text-body-md"
              >
                <option value="confirmed">Confirmed (Lock as Booked)</option>
                <option value="pending_hold">
                  Temporary Hold (Awaiting Deposit)
                </option>
              </select>
            </div>

            <div>
              <label
                htmlFor="manual-start-date"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Start Date *
              </label>
              <input
                id="manual-start-date"
                type="date"
                required
                min={todayIso}
                value={manualForm.startDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setManualForm((p) => ({
                    ...p,
                    startDate: val,
                    endDate: !p.endDate || p.endDate < val ? val : p.endDate,
                  }));
                }}
                className="w-full h-11 px-3 rounded-md bg-light-surface border border-light-outline-variant font-body text-body-md"
              />
            </div>

            <div>
              <label
                htmlFor="manual-end-date"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                End Date *
              </label>
              <input
                id="manual-end-date"
                type="date"
                required
                min={manualForm.startDate || todayIso}
                value={manualForm.endDate}
                onChange={(e) =>
                  setManualForm((p) => ({ ...p, endDate: e.target.value }))
                }
                className="w-full h-11 px-3 rounded-md bg-light-surface border border-light-outline-variant font-body text-body-md"
              />
            </div>

            <div>
              <label
                htmlFor="manual-name"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Customer Full Name *
              </label>
              <input
                id="manual-name"
                type="text"
                required
                value={manualForm.fullName}
                onChange={(e) =>
                  setManualForm((p) => ({ ...p, fullName: e.target.value }))
                }
                className="w-full h-11 px-3 rounded-md bg-light-surface border border-light-outline-variant font-body text-body-md"
              />
            </div>

            <div>
              <label
                htmlFor="manual-guests"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Expected Guests *
              </label>
              <input
                id="manual-guests"
                type="number"
                min="1"
                required
                value={manualForm.expectedGuests}
                onChange={(e) =>
                  setManualForm((p) => ({
                    ...p,
                    expectedGuests: e.target.value,
                  }))
                }
                className="w-full h-11 px-3 rounded-md bg-light-surface border border-light-outline-variant font-body text-body-md"
              />
            </div>

            <div>
              <label
                htmlFor="manual-mobile"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                10-Digit Mobile *
              </label>
              <input
                id="manual-mobile"
                type="tel"
                required
                value={manualForm.mobile}
                onChange={(e) =>
                  setManualForm((p) => ({ ...p, mobile: e.target.value }))
                }
                className="w-full h-11 px-3 rounded-md bg-light-surface border border-light-outline-variant font-body text-body-md"
              />
            </div>

            <div>
              <label
                htmlFor="manual-email"
                className="block font-label text-label-md text-light-on-surface mb-1"
              >
                Email Address *
              </label>
              <input
                id="manual-email"
                type="email"
                required
                value={manualForm.email}
                onChange={(e) =>
                  setManualForm((p) => ({ ...p, email: e.target.value }))
                }
                className="w-full h-11 px-3 rounded-md bg-light-surface border border-light-outline-variant font-body text-body-md"
              />
            </div>
          </div>

          <div className="p-4 rounded-lg bg-light-surface-container-low border border-light-outline-variant space-y-3">
            <label className="flex items-center gap-2.5 cursor-pointer font-label text-label-md text-light-on-surface">
              <input
                type="checkbox"
                checked={manualForm.useCustomQuotation}
                onChange={(e) =>
                  setManualForm((p) => ({
                    ...p,
                    useCustomQuotation: e.target.checked,
                  }))
                }
                className="w-4 h-4 accent-royal-navy"
              />
              <span>Enter negotiated custom quotation amount (INR)</span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {manualForm.useCustomQuotation ? (
                <div>
                  <label
                    htmlFor="manual-custom-inr"
                    className="block font-label text-label-md text-light-on-surface mb-1"
                  >
                    Negotiated Total Quotation (₹ INR) *
                  </label>
                  <input
                    id="manual-custom-inr"
                    type="number"
                    min="0"
                    step="1"
                    required={manualForm.useCustomQuotation}
                    value={manualForm.customTotalInr}
                    onChange={(e) =>
                      setManualForm((p) => ({
                        ...p,
                        customTotalInr: e.target.value,
                      }))
                    }
                    className="w-full h-11 px-3 rounded-md bg-pure-white border border-light-outline-variant font-body text-body-md"
                  />
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="manual-paid-inr"
                  className="block font-label text-label-md text-light-on-surface mb-1"
                >
                  Advance Collected Offline (₹ INR)
                </label>
                <input
                  id="manual-paid-inr"
                  type="number"
                  min="0"
                  step="1"
                  value={manualForm.amountPaidInr}
                  onChange={(e) =>
                    setManualForm((p) => ({
                      ...p,
                      amountPaidInr: e.target.value,
                    }))
                  }
                  className="w-full h-11 px-3 rounded-md bg-pure-white border border-light-outline-variant font-body text-body-md"
                />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="manual-notes"
              className="block font-label text-label-md text-light-on-surface mb-1"
            >
              Owner Notes / Payment Receipt Remark (Optional)
            </label>
            <textarea
              id="manual-notes"
              rows={2}
              value={manualForm.ownerNotes}
              onChange={(e) =>
                setManualForm((p) => ({ ...p, ownerNotes: e.target.value }))
              }
              className="w-full p-3 rounded-md bg-light-surface border border-light-outline-variant font-body text-body-md"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={manualSubmitting}
              onClick={() => setManualOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={manualSubmitting}
            >
              {manualSubmitting ? 'Creating...' : 'Save Walk-In Booking'}
            </Button>
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
