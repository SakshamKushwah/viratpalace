import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  RotateCcw,
  Unlock,
} from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import {
  blockAdminDates,
  fetchAdminAvailability,
  unblockAdminDates,
} from '../../services/adminService';
import {
  buildMonthGrid,
  formatDisplayDate,
  getMonthYearLabel,
  getTodayIsoLocal,
} from '../../utils/formatDate';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import ConfirmDialog from '../../components/admin/ConfirmDialog';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarAvailabilityAdminPage() {
  useDocumentMeta({ title: 'Calendar & Availability' });

  const todayObj = useMemo(() => new Date(), []);
  const todayIso = useMemo(() => getTodayIsoLocal(), []);

  const [viewMonth, setViewMonth] = useState({
    year: todayObj.getFullYear(),
    month: todayObj.getMonth(),
  });
  const [detailsByDate, setDetailsByDate] = useState({});
  const [selectedDates, setSelectedDates] = useState([]);
  const [inspectedDate, setInspectedDate] = useState(null);
  const [blockReason, setBlockReason] = useState('');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmUnblockOpen, setConfirmUnblockOpen] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const monthKey = `${viewMonth.year}-${String(viewMonth.month + 1).padStart(
    2,
    '0'
  )}`;

  const loadMonth = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAdminAvailability({ month: monthKey });
      setDetailsByDate(data?.detailsByDate || {});
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to load availability calendar.',
      });
    } finally {
      setLoading(false);
    }
  }, [monthKey]);

  useEffect(() => {
    loadMonth();
  }, [loadMonth]);

  const cells = useMemo(
    () => buildMonthGrid(viewMonth.year, viewMonth.month),
    [viewMonth.year, viewMonth.month]
  );

  const handlePrevMonth = () => {
    setViewMonth((prev) =>
      prev.month === 0
        ? { year: prev.year - 1, month: 11 }
        : { year: prev.year, month: prev.month - 1 }
    );
  };

  const handleNextMonth = () => {
    setViewMonth((prev) =>
      prev.month === 11
        ? { year: prev.year + 1, month: 0 }
        : { year: prev.year, month: prev.month + 1 }
    );
  };

  const toggleDateSelection = (iso) => {
    setInspectedDate(iso);
    setFeedback({ type: '', message: '' });

    const entry = detailsByDate[iso];
    // Prevent selecting past dates or dates locked by a booking/hold for block/unblock mutations
    if (
      iso < todayIso ||
      entry?.status === 'booked' ||
      entry?.status === 'temporary_hold'
    ) {
      return;
    }

    setSelectedDates((prev) =>
      prev.includes(iso) ? prev.filter((d) => d !== iso) : [...prev, iso].sort()
    );
  };

  const selectedBlockedDates = selectedDates.filter(
    (d) => detailsByDate[d]?.status === 'blocked'
  );
  const selectedAvailableDates = selectedDates.filter(
    (d) => !detailsByDate[d]
  );

  const handleBlockDates = async (e) => {
    e.preventDefault();
    if (selectedAvailableDates.length === 0) {
      setFeedback({
        type: 'error',
        message: 'Select at least one available future date to block.',
      });
      return;
    }

    setSubmitting(true);
    setFeedback({ type: '', message: '' });
    try {
      await blockAdminDates({
        dates: selectedAvailableDates,
        reason: blockReason.trim() || 'Blocked by owner',
      });
      setFeedback({
        type: 'success',
        message: `Blocked ${selectedAvailableDates.length} date(s) successfully.`,
      });
      setSelectedDates([]);
      setBlockReason('');
      await loadMonth();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to block selected dates.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnblockConfirmed = async () => {
    if (selectedBlockedDates.length === 0) return;
    setSubmitting(true);
    setFeedback({ type: '', message: '' });
    try {
      await unblockAdminDates({ dates: selectedBlockedDates });
      setConfirmUnblockOpen(false);
      setFeedback({
        type: 'success',
        message: `Unblocked ${selectedBlockedDates.length} date(s) successfully.`,
      });
      setSelectedDates([]);
      await loadMonth();
    } catch (err) {
      setConfirmUnblockOpen(false);
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to unblock dates.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const inspectedEntry = inspectedDate ? detailsByDate[inspectedDate] : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Monthly Calendar Grid */}
      <div className="lg:col-span-8 bg-light-surface-container rounded-xl border border-light-outline-variant p-5 sm:p-6 shadow-ambient flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-title-lg text-light-on-surface">
              {getMonthYearLabel(viewMonth.year, viewMonth.month)}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Click future dates to select for blocking/unblocking, or click any
              locked date to inspect its details.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {selectedDates.length > 0 ? (
              <button
                type="button"
                onClick={() => setSelectedDates([])}
                className="inline-flex items-center gap-1.5 px-3 min-h-[42px] rounded-md border border-light-outline-variant bg-light-surface font-label text-label-sm cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear ({selectedDates.length})</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="w-11 h-11 rounded-md border border-light-outline-variant bg-light-surface inline-flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next month"
              className="w-11 h-11 rounded-md border border-light-outline-variant bg-light-surface inline-flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Status Legend */}
        <div className="flex flex-wrap items-center gap-2.5 pb-2 border-b border-light-outline-variant">
          <Badge variant="available">Available</Badge>
          <span className="px-3 py-1 rounded-full bg-status-booked/12 text-status-booked border border-status-booked/30 font-label text-label-sm">
            Booked
          </span>
          <span className="px-3 py-1 rounded-full bg-status-reserved/12 text-status-reserved border border-status-reserved/30 font-label text-label-sm">
            Temporary Hold
          </span>
          <span className="px-3 py-1 rounded-full bg-status-blocked/15 text-status-blocked border border-status-blocked/30 font-label text-label-sm">
            Blocked
          </span>
          <Badge variant="navy">Selected</Badge>
        </div>

        {loading ? (
          <div className="py-16 text-center font-body text-body-md text-light-on-surface-variant">
            Loading calendar availability...
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center">
            {WEEKDAYS.map((d) => (
              <div
                key={d}
                className="font-label text-label-sm uppercase text-gold-text py-1"
              >
                {d}
              </div>
            ))}

            {cells.map((cell, idx) => {
              if (!cell) {
                return <div key={`blank-${idx}`} className="h-14 sm:h-16" />;
              }

              const entry = detailsByDate[cell.iso];
              const status = entry?.status || 'available';
              const isPast = cell.iso < todayIso;
              const isSelected = selectedDates.includes(cell.iso);

              let classes =
                'bg-light-surface text-light-on-surface border-light-outline-variant hover:border-light-primary';
              if (isSelected) {
                classes =
                  'bg-light-primary text-pure-white border-champagne-gold ring-2 ring-champagne-gold/60 font-bold';
              } else if (status === 'booked') {
                classes =
                  'bg-status-booked/12 text-status-booked border-status-booked/40 font-bold';
              } else if (status === 'temporary_hold') {
                classes =
                  'bg-status-reserved/12 text-status-reserved border-status-reserved/40 font-bold';
              } else if (status === 'blocked') {
                classes =
                  'bg-status-blocked/15 text-status-blocked border-status-blocked/40';
              } else if (isPast) {
                classes =
                  'bg-light-surface-container-low text-light-outline/60 border-transparent';
              }

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => toggleDateSelection(cell.iso)}
                  aria-label={`${formatDisplayDate(cell.iso)} — ${status.replace('_', ' ')}`}
                  aria-pressed={isSelected}
                  className={`h-14 sm:h-16 rounded-lg border p-1 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${classes}`}
                >
                  <span className="font-body text-body-md tabular-nums">
                    {cell.day}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-tight truncate max-w-full px-1">
                    {status === 'available'
                      ? isPast
                        ? ''
                        : 'Open'
                      : status === 'temporary_hold'
                        ? 'Hold'
                        : status}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Block / Unblock & Date Inspector Panel */}
      <aside className="lg:col-span-4 flex flex-col gap-5">
        {feedback.message ? (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`p-4 rounded-xl border flex items-start gap-2.5 font-body text-body-md ${
              feedback.type === 'error'
                ? 'bg-status-booked/10 border-status-booked/30 text-status-booked'
                : 'bg-status-available/10 border-status-available/30 text-status-available'
            }`}
          >
            {feedback.type === 'error' ? (
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{feedback.message}</span>
          </div>
        ) : null}

        {/* Block / Unblock Form */}
        <form
          onSubmit={handleBlockDates}
          className="bg-light-surface-container rounded-xl border border-light-outline-variant p-6 shadow-ambient flex flex-col gap-4"
        >
          <h3 className="font-title text-title-lg text-light-on-surface">
            Manage Selected Dates
          </h3>

          <p className="font-body text-body-md text-light-on-surface-variant">
            {selectedDates.length === 0
              ? 'Click one or more future open or blocked dates on the calendar to block or release them.'
              : `${selectedDates.length} date(s) selected (${selectedAvailableDates.length} open, ${selectedBlockedDates.length} blocked).`}
          </p>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="block-reason-input"
              className="font-label text-label-lg text-light-on-surface"
            >
              Reason for Manual Block
            </label>
            <input
              id="block-reason-input"
              type="text"
              maxLength={300}
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="e.g., Venue maintenance or private family event"
              className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
            />
          </div>

          <div className="flex flex-col gap-2.5 pt-1">
            <Button
              type="submit"
              variant="primary"
              size="md"
              icon={Lock}
              disabled={submitting || selectedAvailableDates.length === 0}
              className="w-full"
            >
              Block Open Dates ({selectedAvailableDates.length})
            </Button>

            <Button
              type="button"
              variant="tertiary"
              size="md"
              icon={Unlock}
              disabled={submitting || selectedBlockedDates.length === 0}
              onClick={() => setConfirmUnblockOpen(true)}
              className="w-full"
            >
              Unblock Blocked Dates ({selectedBlockedDates.length})
            </Button>
          </div>
        </form>

        {/* Date Details Inspector */}
        {inspectedDate ? (
          <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-6 shadow-ambient flex flex-col gap-3">
            <span className="font-label text-label-sm uppercase text-gold-text">
              Inspected Date
            </span>
            <h4 className="font-title text-title-lg text-light-on-surface">
              {formatDisplayDate(inspectedDate)}
            </h4>
            <div className="font-body text-body-md text-light-on-surface-variant flex flex-col gap-1.5">
              <div>
                <strong>Status:</strong>{' '}
                {(inspectedEntry?.status || 'available').replace('_', ' ')}
              </div>
              {inspectedEntry?.blockReason ? (
                <div>
                  <strong>Block Reason:</strong> {inspectedEntry.blockReason}
                </div>
              ) : null}
              {inspectedEntry?.booking ? (
                <div className="p-3 rounded-md bg-light-surface border border-light-outline-variant mt-1">
                  <div className="font-mono text-mono-md font-bold text-light-primary">
                    {inspectedEntry.booking.bookingCode}
                  </div>
                  <div>
                    {inspectedEntry.booking.eventNameSnapshot} •{' '}
                    {inspectedEntry.booking.customer?.fullName}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </aside>

      <ConfirmDialog
        isOpen={confirmUnblockOpen}
        title="Unblock Selected Dates"
        message={`Release manual block on ${selectedBlockedDates.length} selected date(s) so they become publicly available again?`}
        confirmLabel="Unblock Dates"
        isBusy={submitting}
        onConfirm={handleUnblockConfirmed}
        onCancel={() => setConfirmUnblockOpen(false)}
      />
    </div>
  );
}
