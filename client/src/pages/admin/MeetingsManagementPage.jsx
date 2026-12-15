import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Mail,
  Phone,
  RotateCcw,
  Search,
  XCircle,
} from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import {
  fetchAdminMeetings,
  fetchAdminSettings,
  updateAdminMeetingStatus,
} from '../../services/adminService';
import { formatDisplayDate, getTodayIsoLocal } from '../../utils/formatDate';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import AdminModal from '../../components/admin/AdminModal';

const MEETING_STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'pending', label: 'Pending Review' },
  { value: 'approved', label: 'Approved' },
  { value: 'rescheduled', label: 'Rescheduled' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const FALLBACK_TIME_SLOTS = [
  '10:00 AM - 11:00 AM',
  '11:30 AM - 12:30 PM',
  '02:00 PM - 03:00 PM',
  '04:00 PM - 05:00 PM',
  '05:30 PM - 06:30 PM',
];

function getMeetingBadgeVariant(status) {
  if (status === 'approved' || status === 'completed') return 'available';
  if (status === 'pending' || status === 'rescheduled') return 'gold';
  return 'neutral';
}

export default function MeetingsManagementPage() {
  useDocumentMeta({ title: 'Meeting Management' });

  const [meetings, setMeetings] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [configuredSlots, setConfiguredSlots] = useState([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Detail & action modals
  const [selectedMeeting, setSelectedMeeting] = useState(null);
  const [actionModal, setActionModal] = useState(null); // { type: 'approve' | 'reject' | 'reschedule', meeting }
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTimeSlot, setScheduledTimeSlot] = useState('');
  const [customTimeSlot, setCustomTimeSlot] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [ownerNotes, setOwnerNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  useEffect(() => {
    fetchAdminSettings()
      .then((s) => {
        if (Array.isArray(s?.contact?.meetingTimeSlots) && s.contact.meetingTimeSlots.length > 0) {
          setConfiguredSlots(s.contact.meetingTimeSlots);
        }
      })
      .catch(() => {});
  }, []);

  const loadMeetings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 12 };
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      if (dateFilter) params.date = dateFilter;

      const res = await fetchAdminMeetings(params);
      setMeetings(res.meetings);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      setError(err?.message || 'Unable to load meeting requests.');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, dateFilter]);

  useEffect(() => {
    loadMeetings();
  }, [loadMeetings]);

  const availableSlotChoices =
    configuredSlots.length > 0 ? configuredSlots : FALLBACK_TIME_SLOTS;

  const openActionModal = (type, meeting) => {
    setModalError('');
    setFeedback('');
    const baseDate = meeting.scheduledDate || meeting.preferredDate || getTodayIsoLocal();
    const baseSlot = meeting.scheduledTimeSlot || meeting.preferredTimeSlot || '';

    setScheduledDate(baseDate);
    if (availableSlotChoices.includes(baseSlot)) {
      setScheduledTimeSlot(baseSlot);
      setCustomTimeSlot('');
    } else if (baseSlot) {
      setScheduledTimeSlot('__custom__');
      setCustomTimeSlot(baseSlot);
    } else {
      setScheduledTimeSlot(availableSlotChoices[0] || '__custom__');
      setCustomTimeSlot('');
    }
    setRejectionReason(meeting.rejectionReason || '');
    setOwnerNotes(meeting.ownerNotes || '');
    setActionModal({ type, meeting });
  };

  const closeActionModal = () => {
    if (submitting) return;
    setActionModal(null);
    setModalError('');
  };

  const handleQuickStatusUpdate = async (meeting, nextStatus) => {
    setError('');
    setFeedback('');
    setSubmitting(true);
    try {
      const updated = await updateAdminMeetingStatus(meeting._id, {
        status: nextStatus,
      });
      setFeedback(
        `Meeting ${updated?.meetingCode || meeting.meetingCode} marked as ${nextStatus}.`
      );
      if (selectedMeeting?._id === meeting._id && updated) {
        setSelectedMeeting(updated);
      }
      await loadMeetings();
    } catch (err) {
      setError(err?.message || `Unable to update meeting to ${nextStatus}.`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleActionSubmit = async (e) => {
    e.preventDefault();
    if (!actionModal) return;

    const { type, meeting } = actionModal;
    setModalError('');
    setFeedback('');

    const resolvedSlot =
      scheduledTimeSlot === '__custom__'
        ? customTimeSlot.trim()
        : scheduledTimeSlot.trim();

    if (type === 'reschedule') {
      if (!scheduledDate) {
        setModalError('Please choose a new scheduled date.');
        return;
      }
      if (!resolvedSlot) {
        setModalError('Please select or enter a scheduled time slot.');
        return;
      }
    }

    if (type === 'reject' && !rejectionReason.trim()) {
      setModalError('Please provide a brief reason before rejecting the request.');
      return;
    }

    setSubmitting(true);
    try {
      let payload;
      if (type === 'approve') {
        payload = {
          status: 'approved',
          scheduledDate: scheduledDate || meeting.preferredDate,
          scheduledTimeSlot: resolvedSlot || meeting.preferredTimeSlot,
          ownerNotes: ownerNotes.trim() || undefined,
        };
      } else if (type === 'reschedule') {
        payload = {
          status: 'rescheduled',
          scheduledDate,
          scheduledTimeSlot: resolvedSlot,
          ownerNotes: ownerNotes.trim() || undefined,
        };
      } else {
        payload = {
          status: 'rejected',
          rejectionReason: rejectionReason.trim(),
          ownerNotes: ownerNotes.trim() || undefined,
        };
      }

      const updated = await updateAdminMeetingStatus(meeting._id, payload);
      setActionModal(null);
      setFeedback(
        `Meeting ${updated?.meetingCode || meeting.meetingCode} updated to ${payload.status}.`
      );
      if (selectedMeeting?._id === meeting._id && updated) {
        setSelectedMeeting(updated);
      }
      await loadMeetings();
    } catch (err) {
      setModalError(
        err?.message ||
          'Unable to update meeting status. Please check for conflicting appointments.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setDateFilter('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-label text-label-md uppercase tracking-[0.18em] text-gold-text mb-1">
            Appointments &amp; Site Visits
          </p>
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Meeting Requests
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Review venue tour and consultation requests, approve appointments, or reschedule without double-booking time slots.
          </p>
        </div>
        <div className="font-mono text-label-md text-light-on-surface-variant bg-light-surface-container px-3.5 py-2 rounded-md border border-light-outline-variant">
          Total Records: <strong className="text-light-on-surface">{meta.total}</strong>
        </div>
      </div>

      {feedback ? (
        <div
          role="status"
          className="p-4 rounded-lg bg-status-available/10 border border-status-available/30 text-status-available flex items-center gap-3"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          <p className="font-body text-body-md">{feedback}</p>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="p-4 rounded-lg bg-status-booked/10 border border-status-booked/30 text-status-booked flex items-center gap-3"
        >
          <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
          <p className="font-body text-body-md">{error}</p>
        </div>
      ) : null}

      {/* Filter Toolbar */}
      <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-4 shadow-ambient">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
              placeholder="Search code, name, phone, email..."
              aria-label="Search meeting requests"
              className="w-full h-11 pl-10 pr-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter meetings by status"
            className="h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
          >
            {MEETING_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter meetings by date"
            className="h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
          />

          <button
            type="button"
            onClick={handleResetFilters}
            className="h-11 px-4 rounded-md border border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container-high font-label text-label-md text-light-on-surface inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Reset Filters
          </button>
        </div>
      </div>

      {/* Meetings List / Table */}
      <div className="bg-light-surface-container rounded-xl border border-light-outline-variant shadow-ambient overflow-hidden">
        {loading ? (
          <div className="p-10 text-center font-body text-body-md text-light-on-surface-variant">
            Loading meeting requests...
          </div>
        ) : meetings.length === 0 ? (
          <div className="p-12 text-center">
            <CalendarClock
              className="w-10 h-10 text-gold-text mx-auto mb-3 opacity-80"
              aria-hidden="true"
            />
            <h3 className="font-headline text-title-lg text-light-on-surface mb-1">
              No Meeting Requests Found
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md mx-auto">
              {search || statusFilter || dateFilter
                ? 'No meeting requests match your current search or filters.'
                : 'No visitor appointments have been submitted from the public Schedule a Meeting page yet.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-sm uppercase tracking-[0.12em] text-light-on-surface-variant">
                  <th className="py-3.5 px-4">Reference</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Purpose</th>
                  <th className="py-3.5 px-4">Date &amp; Time Slot</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant/60 font-body text-body-md">
                {meetings.map((m) => {
                  const activeDate = m.scheduledDate || m.preferredDate;
                  const activeSlot = m.scheduledTimeSlot || m.preferredTimeSlot;
                  const isRescheduledDiff =
                    m.scheduledDate &&
                    (m.scheduledDate !== m.preferredDate ||
                      m.scheduledTimeSlot !== m.preferredTimeSlot);

                  return (
                    <tr
                      key={m._id}
                      className="hover:bg-light-surface-container-low/70 transition-colors"
                    >
                      <td className="py-4 px-4 align-top">
                        <div className="font-mono text-label-md font-semibold text-royal-navy">
                          {m.meetingCode}
                        </div>
                        {m.createdAtIst ? (
                          <div className="text-label-sm text-light-on-surface-variant mt-0.5">
                            {m.createdAtIst}
                          </div>
                        ) : null}
                      </td>

                      <td className="py-4 px-4 align-top">
                        <div className="font-semibold text-light-on-surface">
                          {m.customerName}
                        </div>
                        <div className="text-label-md text-light-on-surface-variant flex items-center gap-1.5 mt-0.5">
                          <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{m.phone}</span>
                        </div>
                        <div className="text-label-md text-light-on-surface-variant flex items-center gap-1.5 mt-0.5">
                          <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate max-w-[200px]">{m.email}</span>
                        </div>
                      </td>

                      <td className="py-4 px-4 align-top">
                        <div className="font-medium text-light-on-surface">
                          {m.purpose}
                        </div>
                        {m.message ? (
                          <p className="text-label-md text-light-on-surface-variant line-clamp-2 max-w-[220px] mt-0.5">
                            {m.message}
                          </p>
                        ) : null}
                      </td>

                      <td className="py-4 px-4 align-top">
                        <div className="font-medium text-light-on-surface">
                          {formatDisplayDate(activeDate) || activeDate}
                        </div>
                        <div className="text-label-md text-gold-text flex items-center gap-1 mt-0.5">
                          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{activeSlot}</span>
                        </div>
                        {isRescheduledDiff ? (
                          <div className="text-label-sm text-light-on-surface-variant mt-1">
                            Requested: {formatDisplayDate(m.preferredDate)} ({m.preferredTimeSlot})
                          </div>
                        ) : null}
                      </td>

                      <td className="py-4 px-4 align-top">
                        <Badge variant={getMeetingBadgeVariant(m.status)}>
                          {m.status}
                        </Badge>
                      </td>

                      <td className="py-4 px-4 align-top text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedMeeting(m)}
                            className="px-2.5 py-1.5 rounded-md border border-light-outline-variant bg-pure-white hover:bg-light-surface-container-high font-label text-label-sm text-light-on-surface inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            Details
                          </button>

                          {m.status !== 'approved' &&
                          m.status !== 'completed' &&
                          m.status !== 'cancelled' ? (
                            <button
                              type="button"
                              onClick={() => openActionModal('approve', m)}
                              className="px-2.5 py-1.5 rounded-md bg-status-available/15 border border-status-available/40 hover:bg-status-available hover:text-pure-white font-label text-label-sm text-status-available inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Approve
                            </button>
                          ) : null}

                          {m.status !== 'completed' && m.status !== 'cancelled' ? (
                            <button
                              type="button"
                              onClick={() => openActionModal('reschedule', m)}
                              className="px-2.5 py-1.5 rounded-md bg-champagne-gold/20 border border-champagne-gold/50 hover:bg-champagne-gold hover:text-royal-navy font-label text-label-sm text-royal-navy inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                              Reschedule
                            </button>
                          ) : null}

                          {m.status === 'pending' ? (
                            <button
                              type="button"
                              onClick={() => openActionModal('reject', m)}
                              className="px-2.5 py-1.5 rounded-md bg-status-booked/10 border border-status-booked/30 hover:bg-status-booked hover:text-pure-white font-label text-label-sm text-status-booked inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              Reject
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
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

      {/* Inspect Meeting Detail Modal */}
      <AdminModal
        isOpen={Boolean(selectedMeeting)}
        onClose={() => setSelectedMeeting(null)}
        title={
          selectedMeeting
            ? `Meeting ${selectedMeeting.meetingCode}`
            : 'Meeting Details'
        }
        subtitle={
          selectedMeeting
            ? `${selectedMeeting.purpose} — ${selectedMeeting.customerName}`
            : ''
        }
      >
        {selectedMeeting ? (
          <div className="space-y-5 font-body text-body-md">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg bg-light-surface-container-low border border-light-outline-variant">
              <div>
                <p className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant">
                  Current Status
                </p>
                <div className="mt-1">
                  <Badge variant={getMeetingBadgeVariant(selectedMeeting.status)}>
                    {selectedMeeting.status}
                  </Badge>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {(selectedMeeting.status === 'approved' ||
                  selectedMeeting.status === 'rescheduled') && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() =>
                      handleQuickStatusUpdate(selectedMeeting, 'completed')
                    }
                    className="px-3 py-1.5 rounded-md bg-royal-navy text-pure-white font-label text-label-sm hover:bg-light-primary-container cursor-pointer disabled:opacity-50"
                  >
                    Mark Completed
                  </button>
                )}
                {selectedMeeting.status !== 'cancelled' &&
                  selectedMeeting.status !== 'completed' && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        handleQuickStatusUpdate(selectedMeeting, 'cancelled')
                      }
                      className="px-3 py-1.5 rounded-md border border-light-outline-variant bg-pure-white font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-high cursor-pointer disabled:opacity-50"
                    >
                      Mark Cancelled
                    </button>
                  )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg border border-light-outline-variant">
                <p className="font-label text-label-sm uppercase tracking-wider text-gold-text mb-2">
                  Visitor Contact
                </p>
                <p className="font-semibold text-light-on-surface">
                  {selectedMeeting.customerName}
                </p>
                <p className="text-light-on-surface-variant mt-1">
                  Phone: {selectedMeeting.phone}
                </p>
                <p className="text-light-on-surface-variant">
                  Email: {selectedMeeting.email}
                </p>
              </div>

              <div className="p-4 rounded-lg border border-light-outline-variant">
                <p className="font-label text-label-sm uppercase tracking-wider text-gold-text mb-2">
                  Appointment Window
                </p>
                <p className="text-light-on-surface">
                  <strong>Preferred:</strong>{' '}
                  {formatDisplayDate(selectedMeeting.preferredDate)} (
                  {selectedMeeting.preferredTimeSlot})
                </p>
                {selectedMeeting.scheduledDate ? (
                  <p className="text-royal-navy font-semibold mt-1">
                    <strong>Confirmed / Scheduled:</strong>{' '}
                    {formatDisplayDate(selectedMeeting.scheduledDate)} (
                    {selectedMeeting.scheduledTimeSlot})
                  </p>
                ) : null}
              </div>
            </div>

            <div className="p-4 rounded-lg border border-light-outline-variant space-y-2">
              <p className="font-label text-label-sm uppercase tracking-wider text-gold-text">
                Visitor Notes &amp; Purpose
              </p>
              <p className="font-semibold text-light-on-surface">
                Purpose: {selectedMeeting.purpose}
              </p>
              <p className="text-light-on-surface-variant whitespace-pre-line">
                {selectedMeeting.message || 'No additional message submitted.'}
              </p>
            </div>

            {selectedMeeting.ownerNotes || selectedMeeting.rejectionReason ? (
              <div className="p-4 rounded-lg bg-ivory border border-champagne-gold/40 space-y-2">
                <p className="font-label text-label-sm uppercase tracking-wider text-gold-text">
                  Owner Administrative Notes
                </p>
                {selectedMeeting.rejectionReason ? (
                  <p className="text-status-booked">
                    <strong>Rejection Reason:</strong>{' '}
                    {selectedMeeting.rejectionReason}
                  </p>
                ) : null}
                {selectedMeeting.ownerNotes ? (
                  <p className="text-light-on-surface whitespace-pre-line">
                    {selectedMeeting.ownerNotes}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </AdminModal>

      {/* Approve / Reschedule / Reject Action Modal */}
      <AdminModal
        isOpen={Boolean(actionModal)}
        onClose={closeActionModal}
        title={
          actionModal?.type === 'approve'
            ? 'Approve Meeting Request'
            : actionModal?.type === 'reschedule'
              ? 'Reschedule Appointment'
              : 'Reject Meeting Request'
        }
        subtitle={
          actionModal?.meeting
            ? `${actionModal.meeting.meetingCode} — ${actionModal.meeting.customerName}`
            : ''
        }
        maxWidthClass="max-w-lg"
      >
        {actionModal ? (
          <form onSubmit={handleActionSubmit} className="space-y-4">
            {modalError ? (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-status-booked/10 border border-status-booked/30 text-status-booked font-body text-body-md flex items-start gap-2.5"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{modalError}</span>
              </div>
            ) : null}

            <div className="p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant font-body text-label-md text-light-on-surface-variant">
              <div>
                <strong className="text-light-on-surface">Visitor Requested:</strong>{' '}
                {formatDisplayDate(actionModal.meeting.preferredDate)} at{' '}
                {actionModal.meeting.preferredTimeSlot}
              </div>
              <div className="mt-0.5">
                <strong className="text-light-on-surface">Purpose:</strong>{' '}
                {actionModal.meeting.purpose}
              </div>
            </div>

            {actionModal.type === 'approve' || actionModal.type === 'reschedule' ? (
              <>
                <div>
                  <label
                    htmlFor="meeting-scheduled-date"
                    className="block font-label text-label-md text-light-on-surface mb-1.5"
                  >
                    Scheduled Date <span className="text-status-booked">*</span>
                  </label>
                  <input
                    id="meeting-scheduled-date"
                    type="date"
                    required
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
                  />
                </div>

                <div>
                  <label
                    htmlFor="meeting-scheduled-slot"
                    className="block font-label text-label-md text-light-on-surface mb-1.5"
                  >
                    Scheduled Time Slot <span className="text-status-booked">*</span>
                  </label>
                  <select
                    id="meeting-scheduled-slot"
                    value={scheduledTimeSlot}
                    onChange={(e) => setScheduledTimeSlot(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
                  >
                    {availableSlotChoices.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                    <option value="__custom__">Custom Time Slot...</option>
                  </select>
                </div>

                {scheduledTimeSlot === '__custom__' ? (
                  <div>
                    <label
                      htmlFor="meeting-custom-slot"
                      className="block font-label text-label-md text-light-on-surface mb-1.5"
                    >
                      Enter Custom Time Slot <span className="text-status-booked">*</span>
                    </label>
                    <input
                      id="meeting-custom-slot"
                      type="text"
                      required
                      maxLength={80}
                      placeholder="e.g. 03:00 PM - 04:00 PM"
                      value={customTimeSlot}
                      onChange={(e) => setCustomTimeSlot(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
                    />
                  </div>
                ) : null}
              </>
            ) : (
              <div>
                <label
                  htmlFor="meeting-rejection-reason"
                  className="block font-label text-label-md text-light-on-surface mb-1.5"
                >
                  Reason for Rejection <span className="text-status-booked">*</span>
                </label>
                <textarea
                  id="meeting-rejection-reason"
                  rows={3}
                  required
                  maxLength={500}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Provide a clear reason (e.g. venue closed for private event setup on this date)..."
                  className="w-full p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="meeting-owner-notes"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                Owner Notes (Optional)
              </label>
              <textarea
                id="meeting-owner-notes"
                rows={2}
                maxLength={1000}
                value={ownerNotes}
                onChange={(e) => setOwnerNotes(e.target.value)}
                placeholder="Internal remarks for this appointment..."
                className="w-full p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={closeActionModal}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? 'Saving...'
                  : actionModal.type === 'approve'
                    ? 'Confirm Approval'
                    : actionModal.type === 'reschedule'
                      ? 'Confirm Reschedule'
                      : 'Reject Request'}
              </Button>
            </div>
          </form>
        ) : null}
      </AdminModal>
    </div>
  );
}
