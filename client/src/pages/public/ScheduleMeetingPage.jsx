import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Info,
  Loader2,
  MapPin,
  RefreshCw,
  Sparkles,
  UserRound,
} from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import { useVenueData } from '../../context/VenueDataContext';
import { CONFIG_PENDING, VENUE_IDENTITY } from '../../config/venueInfo';
import {
  formatDisplayDate,
  getMaxAdvanceIsoDate,
  getTodayIsoLocal,
} from '../../utils/formatDate';
import {
  createPublicMeetingRequest,
  fetchAvailableMeetingSlots,
} from '../../services/publicService';
import {
  extractFieldErrors,
  publicMeetingCreateSchema,
} from '../../validations/publicFormsSchema';
import PageHero from '../../components/common/PageHero';
import SectionHeading from '../../components/common/SectionHeading';
import ContactInfo from '../../components/common/ContactInfo';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';

const MEETING_PURPOSES = [
  'Venue Tour',
  'Booking Discussion',
  'Custom Quotation',
  'Payment/Planning',
  'Other',
];

const PURPOSE_LABELS = {
  'Venue Tour': 'Venue Tour',
  'Booking Discussion': 'Booking Discussion',
  'Custom Quotation': 'Custom Quotation',
  'Payment/Planning': 'Payment / Planning',
  Other: 'Other',
};

const VISIT_CHECKLIST = [
  'Walk through the indoor banquet hall, courtyard, and landscaped lawn',
  'Inspect air-conditioned guest rooms, washrooms, and catering kitchen',
  'Review single-day or multi-day celebration layouts with the owner',
  'Discuss custom facility inventory and personalized quotation options',
];

export default function ScheduleMeetingPage() {
  const { venue } = useVenueData();
  const venueName = venue?.name || VENUE_IDENTITY.name;
  const locality = venue?.location?.locality || VENUE_IDENTITY.location.locality;
  const city = venue?.location?.city || VENUE_IDENTITY.location.city;

  useDocumentMeta({
    title: 'Schedule a Meeting',
    description: `Request an in-person venue tour or booking consultation with the owner of ${venueName} in ${locality}, ${city}.`,
  });

  const todayIso = useMemo(() => getTodayIsoLocal(), []);
  const maxAdvanceMonths = venue?.bookingConfig?.maxBookingAdvanceMonths ?? 18;
  const maxAdvanceDate = useMemo(
    () => getMaxAdvanceIsoDate(maxAdvanceMonths),
    [maxAdvanceMonths]
  );

  const [formValues, setFormValues] = useState({
    purpose: MEETING_PURPOSES[0],
    preferredDate: todayIso,
    preferredTimeSlot: '',
    customerName: '',
    phone: '',
    email: '',
    message: '',
  });

  const [slotsState, setSlotsState] = useState({
    loading: true,
    isConfigured: false,
    slots: [],
    error: '',
  });

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedMeeting, setSubmittedMeeting] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const loadSlotsForDate = useCallback(async (isoDate) => {
    if (!isoDate) {
      setSlotsState({
        loading: false,
        isConfigured: false,
        slots: [],
        error: '',
      });
      return;
    }

    setSlotsState((prev) => ({ ...prev, loading: true, error: '' }));
    try {
      const data = await fetchAvailableMeetingSlots(isoDate);
      const slots = Array.isArray(data?.slots) ? data.slots : [];
      const isConfigured = Boolean(data?.isConfigured && slots.length > 0);

      setSlotsState({
        loading: false,
        isConfigured,
        slots,
        error: '',
      });

      setFormValues((prev) => {
        if (!prev.preferredTimeSlot) return prev;
        const stillAvailable = slots.some(
          (s) => s.slot === prev.preferredTimeSlot && s.available
        );
        return stillAvailable ? prev : { ...prev, preferredTimeSlot: '' };
      });
    } catch (err) {
      setSlotsState({
        loading: false,
        isConfigured: false,
        slots: [],
        error:
          err?.message ||
          'Unable to load visiting time slots right now. Please try again.',
      });
    }
  }, []);

  useEffect(() => {
    if (formValues.preferredDate && formValues.preferredDate >= todayIso) {
      loadSlotsForDate(formValues.preferredDate);
    }
  }, [formValues.preferredDate, todayIso, loadSlotsForDate]);

  const updateField = (field, value) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    setSubmitError('');
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleCopyCode = async () => {
    if (!submittedMeeting?.meetingCode) return;
    try {
      await navigator.clipboard.writeText(submittedMeeting.meetingCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      // Clipboard API fallback ignored cleanly
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitError('');

    const parsed = publicMeetingCreateSchema.safeParse(formValues);
    if (!parsed.success) {
      setFieldErrors(extractFieldErrors(parsed.error));
      return;
    }

    if (formValues.preferredDate < todayIso) {
      setFieldErrors({
        preferredDate: 'Preferred visit date cannot be in the past.',
      });
      return;
    }

    if (formValues.preferredDate > maxAdvanceDate) {
      setFieldErrors({
        preferredDate: `Venue consultations can be scheduled up to ${maxAdvanceMonths} months in advance (until ${formatDisplayDate(maxAdvanceDate)}).`,
      });
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const created = await createPublicMeetingRequest({
        purpose: parsed.data.purpose,
        preferredDate: parsed.data.preferredDate,
        preferredTimeSlot: parsed.data.preferredTimeSlot,
        customerName: parsed.data.customerName,
        phone: parsed.data.phone,
        email: parsed.data.email,
        message: parsed.data.message || '',
      });

      setSubmittedMeeting(created);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSubmitError(
        err?.message ||
          'Unable to submit your meeting request right now. Please try again.'
      );
      if (err?.code === 'MEETING_SLOT_CONFLICT') {
        loadSlotsForDate(formValues.preferredDate);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetNewMeeting = () => {
    setSubmittedMeeting(null);
    setSubmitError('');
    setFieldErrors({});
    setCopiedCode(false);
    setFormValues((prev) => ({
      ...prev,
      preferredTimeSlot: '',
      message: '',
    }));
    loadSlotsForDate(formValues.preferredDate || todayIso);
  };

  const availableSlotCount = slotsState.slots.filter((s) => s.available).length;

  return (
    <>
      <PageHero
        breadcrumbLabel="Schedule a Meeting"
        eyebrow="Personal Venue Consultation"
        title="Schedule a Meeting with the Owner"
        description={`Plan an unhurried visit to ${venueName} in ${locality}, ${city} to walk the estate and discuss your celebration requirements.`}
        actions={
          <Button
            to="/owner-profile"
            variant="outline-light"
            size="lg"
            icon={UserRound}
          >
            View Owner Profile
          </Button>
        }
      />

      <section className="py-12 lg:py-20 bg-light-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Confirmation Card OR Live Meeting Scheduler Form */}
            {submittedMeeting ? (
              <div
                role="status"
                aria-live="polite"
                className="lg:col-span-7 bg-light-surface-container rounded-xl border-2 border-champagne-gold overflow-hidden shadow-ambient"
              >
                <div className="bg-royal-navy px-6 sm:px-8 py-6 border-b-2 border-champagne-gold flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-full bg-champagne-gold/20 border border-champagne-gold flex items-center justify-center shrink-0">
                      <CheckCircle2
                        className="w-6 h-6 text-champagne-gold"
                        aria-hidden="true"
                      />
                    </div>
                    <div>
                      <span className="font-label text-label-sm uppercase tracking-widest text-champagne-gold">
                        Appointment Request Recorded
                      </span>
                      <h2 className="font-headline text-headline-sm text-pure-white">
                        Meeting Request Submitted
                      </h2>
                    </div>
                  </div>
                  <Badge variant="gold">Pending Owner Approval</Badge>
                </div>

                <div className="p-6 sm:p-8 flex flex-col gap-6">
                  <p className="font-body text-body-lg text-light-on-surface">
                    Thank you,{' '}
                    <strong>{submittedMeeting.customerName}</strong>. Your
                    venue visit request has been registered with{' '}
                    <strong>{venueName}</strong> and awaits owner confirmation.
                  </p>

                  {/* Reference Code Box */}
                  <div className="p-4 rounded-xl bg-light-surface border border-champagne-gold/60 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant block">
                        Meeting Reference Code
                      </span>
                      <span className="font-mono text-title-lg font-bold text-royal-navy">
                        {submittedMeeting.meetingCode}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-md border border-light-outline-variant bg-light-surface-container hover:border-royal-navy font-label text-label-md text-light-on-surface cursor-pointer"
                    >
                      {copiedCode ? (
                        <>
                          <Check
                            className="w-4 h-4 text-status-available"
                            aria-hidden="true"
                          />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy
                            className="w-4 h-4 text-gold-text"
                            aria-hidden="true"
                          />
                          <span>Copy Code</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Summary Details Table */}
                  <dl className="rounded-xl border border-light-outline-variant bg-light-surface divide-y divide-light-outline-variant font-body text-body-md">
                    <div className="px-4 py-3 flex flex-wrap justify-between gap-2">
                      <dt className="text-light-on-surface-variant">
                        Consultation Purpose
                      </dt>
                      <dd className="font-semibold text-light-on-surface">
                        {PURPOSE_LABELS[submittedMeeting.purpose] ||
                          submittedMeeting.purpose}
                      </dd>
                    </div>
                    <div className="px-4 py-3 flex flex-wrap justify-between gap-2">
                      <dt className="text-light-on-surface-variant">
                        Requested Visit Date
                      </dt>
                      <dd className="font-semibold text-light-on-surface">
                        {formatDisplayDate(submittedMeeting.preferredDate)}
                      </dd>
                    </div>
                    <div className="px-4 py-3 flex flex-wrap justify-between gap-2">
                      <dt className="text-light-on-surface-variant">
                        Requested Time Slot (IST)
                      </dt>
                      <dd className="font-mono font-semibold text-royal-navy">
                        {submittedMeeting.preferredTimeSlot}
                      </dd>
                    </div>
                    <div className="px-4 py-3 flex flex-wrap justify-between gap-2">
                      <dt className="text-light-on-surface-variant">
                        Notification Email
                      </dt>
                      <dd className="font-mono text-light-on-surface">
                        {submittedMeeting.email}
                      </dd>
                    </div>
                    {submittedMeeting.createdAtIst ? (
                      <div className="px-4 py-3 flex flex-wrap justify-between gap-2">
                        <dt className="text-light-on-surface-variant">
                          Submitted At
                        </dt>
                        <dd className="font-mono text-label-md text-light-on-surface-variant">
                          {submittedMeeting.createdAtIst}
                        </dd>
                      </div>
                    ) : null}
                  </dl>

                  <div className="p-4 rounded-lg bg-light-secondary-container/60 border border-champagne-gold/50 font-body text-body-md text-light-on-surface">
                    Once the owner reviews and approves (or reschedules) your
                    appointment, an official status update will be sent to{' '}
                    <strong>{submittedMeeting.email}</strong>.
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <Button
                      variant="primary"
                      size="md"
                      icon={RefreshCw}
                      onClick={handleResetNewMeeting}
                    >
                      Schedule Another Visit
                    </Button>
                    <Button to="/booking" variant="outline" size="md">
                      Explore Event Booking
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="lg:col-span-7 bg-light-surface-container rounded-xl border border-light-outline-variant p-6 sm:p-8 shadow-ambient flex flex-col gap-6"
              >
                <SectionHeading
                  eyebrow="Appointment Request"
                  title="Request a Personal Walkthrough"
                  description="Choose your meeting purpose, preferred visit date, and an available visiting time slot."
                />

                {submitError ? (
                  <div
                    role="alert"
                    className="p-4 rounded-lg bg-status-booked/10 border border-status-booked/30 text-status-booked flex items-start gap-3 font-body text-body-md"
                  >
                    <AlertCircle
                      className="w-5 h-5 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{submitError}</span>
                  </div>
                ) : null}

                {/* 1. Purpose Selection */}
                <div className="flex flex-col gap-2.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Meeting Purpose *
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Meeting purpose"
                    className="flex flex-wrap gap-2.5"
                  >
                    {MEETING_PURPOSES.map((purpose) => {
                      const active = formValues.purpose === purpose;
                      return (
                        <button
                          key={purpose}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => updateField('purpose', purpose)}
                          className={`px-4 py-2.5 min-h-[44px] rounded-full font-label text-label-lg border transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary ${
                            active
                              ? 'bg-light-primary text-pure-white border-light-primary'
                              : 'bg-light-surface text-light-on-surface border-light-outline-variant hover:border-light-primary'
                          }`}
                        >
                          {PURPOSE_LABELS[purpose] || purpose}
                        </button>
                      );
                    })}
                  </div>
                  {fieldErrors.purpose ? (
                    <span
                      role="alert"
                      className="font-body text-body-md text-light-error"
                    >
                      {fieldErrors.purpose}
                    </span>
                  ) : null}
                </div>

                {/* 2. Preferred Date */}
                <div className="flex flex-col gap-1.5 max-w-sm">
                  <label
                    htmlFor="meeting-date"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    Preferred Visit Date (IST) *
                  </label>
                  <input
                    id="meeting-date"
                    type="date"
                    min={todayIso}
                    max={maxAdvanceDate}
                    value={formValues.preferredDate}
                    aria-invalid={Boolean(fieldErrors.preferredDate)}
                    onChange={(e) =>
                      updateField('preferredDate', e.target.value)
                    }
                    className="min-h-[44px] px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:outline focus:outline-2 focus:outline-light-primary"
                  />
                  {fieldErrors.preferredDate ? (
                    <span
                      role="alert"
                      className="font-body text-body-md text-light-error"
                    >
                      {fieldErrors.preferredDate}
                    </span>
                  ) : null}
                </div>

                {/* 3. Live Configured Time-Slot Selector */}
                <div className="flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-label text-label-lg text-light-on-surface">
                      Available Visiting Time Slots *
                    </span>
                    {slotsState.loading ? (
                      <Badge variant="neutral">Checking Slots...</Badge>
                    ) : slotsState.isConfigured ? (
                      <Badge
                        variant={availableSlotCount > 0 ? 'available' : 'booked'}
                      >
                        {availableSlotCount} of {slotsState.slots.length}{' '}
                        Available
                      </Badge>
                    ) : (
                      <Badge variant="gold">{CONFIG_PENDING}</Badge>
                    )}
                  </div>

                  {slotsState.loading ? (
                    <div className="p-6 rounded-lg border border-light-outline-variant bg-light-surface flex items-center justify-center gap-2.5 font-body text-body-md text-light-on-surface-variant">
                      <Loader2
                        className="w-5 h-5 animate-spin text-gold-text"
                        aria-hidden="true"
                      />
                      <span>
                        Checking live slot availability for{' '}
                        {formatDisplayDate(formValues.preferredDate)}...
                      </span>
                    </div>
                  ) : slotsState.error ? (
                    <div
                      role="alert"
                      className="p-4 rounded-lg bg-status-booked/10 border border-status-booked/30 text-status-booked flex items-center justify-between gap-3 font-body text-body-md"
                    >
                      <span>{slotsState.error}</span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          loadSlotsForDate(formValues.preferredDate)
                        }
                      >
                        Retry
                      </Button>
                    </div>
                  ) : !slotsState.isConfigured ? (
                    <div
                      role="status"
                      className="p-5 rounded-xl bg-light-secondary-container/70 border border-champagne-gold flex items-start gap-3.5"
                    >
                      <Info
                        className="w-5 h-5 text-light-on-secondary-container shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="flex flex-col gap-1.5">
                        <span className="font-label text-label-lg text-light-on-secondary-container">
                          Visiting Time Slots — {CONFIG_PENDING}
                        </span>
                        <p className="font-body text-body-md text-light-on-surface">
                          Official visiting appointment windows have not yet
                          been configured by the venue owner. Please reach out
                          via our Contact page to coordinate a personal venue
                          walkthrough.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div
                      role="radiogroup"
                      aria-label="Available visiting time slots"
                      className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                    >
                      {slotsState.slots.map((slotItem) => {
                        const selected =
                          formValues.preferredTimeSlot === slotItem.slot;
                        const isAvailable = Boolean(slotItem.available);

                        return (
                          <button
                            key={slotItem.slot}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            disabled={!isAvailable}
                            onClick={() => {
                              if (isAvailable) {
                                updateField('preferredTimeSlot', slotItem.slot);
                              }
                            }}
                            className={`text-left p-4 rounded-lg border transition-colors duration-150 flex flex-col gap-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary ${
                              !isAvailable
                                ? 'bg-light-surface-container-high/60 border-light-outline-variant opacity-60 cursor-not-allowed'
                                : selected
                                  ? 'bg-light-secondary-container/75 border-champagne-gold ring-1 ring-champagne-gold cursor-pointer'
                                  : 'bg-light-surface border-light-outline-variant hover:border-light-primary cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-label-lg font-semibold text-light-on-surface inline-flex items-center gap-1.5">
                                <Clock
                                  className="w-4 h-4 text-gold-text shrink-0"
                                  aria-hidden="true"
                                />
                                {slotItem.slot}
                              </span>
                              {selected ? (
                                <Sparkles
                                  className="w-4 h-4 text-gold-text shrink-0"
                                  aria-hidden="true"
                                />
                              ) : null}
                            </div>
                            <span
                              className={`font-label text-label-sm ${
                                isAvailable
                                  ? 'text-status-available'
                                  : 'text-status-booked'
                              }`}
                            >
                              {isAvailable
                                ? 'Available for Appointment'
                                : 'Reserved / Unavailable'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {fieldErrors.preferredTimeSlot ? (
                    <span
                      role="alert"
                      className="font-body text-body-md text-light-error"
                    >
                      {fieldErrors.preferredTimeSlot}
                    </span>
                  ) : null}
                </div>

                {/* 4. Visitor Contact Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-light-outline-variant">
                  <div className="flex flex-col gap-1.5 sm:col-span-2">
                    <label
                      htmlFor="meeting-name"
                      className="font-label text-label-lg text-light-on-surface"
                    >
                      Full Name *
                    </label>
                    <input
                      id="meeting-name"
                      type="text"
                      placeholder="Enter your full name"
                      value={formValues.customerName}
                      aria-invalid={Boolean(fieldErrors.customerName)}
                      onChange={(e) =>
                        updateField('customerName', e.target.value)
                      }
                      className="min-h-[44px] px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:outline focus:outline-2 focus:outline-light-primary"
                    />
                    {fieldErrors.customerName ? (
                      <span
                        role="alert"
                        className="font-body text-body-md text-light-error"
                      >
                        {fieldErrors.customerName}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="meeting-phone"
                      className="font-label text-label-lg text-light-on-surface"
                    >
                      Mobile Number *
                    </label>
                    <input
                      id="meeting-phone"
                      type="tel"
                      placeholder="10-digit mobile number"
                      value={formValues.phone}
                      aria-invalid={Boolean(fieldErrors.phone)}
                      onChange={(e) => updateField('phone', e.target.value)}
                      className="min-h-[44px] px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:outline focus:outline-2 focus:outline-light-primary"
                    />
                    {fieldErrors.phone ? (
                      <span
                        role="alert"
                        className="font-body text-body-md text-light-error"
                      >
                        {fieldErrors.phone}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="meeting-email"
                      className="font-label text-label-lg text-light-on-surface"
                    >
                      Email Address *
                    </label>
                    <input
                      id="meeting-email"
                      type="email"
                      placeholder="you@example.com"
                      value={formValues.email}
                      aria-invalid={Boolean(fieldErrors.email)}
                      onChange={(e) => updateField('email', e.target.value)}
                      className="min-h-[44px] px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:outline focus:outline-2 focus:outline-light-primary"
                    />
                    {fieldErrors.email ? (
                      <span
                        role="alert"
                        className="font-body text-body-md text-light-error"
                      >
                        {fieldErrors.email}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-col gap-1.5 sm:col-span-2">
                    <label
                      htmlFor="meeting-message"
                      className="font-label text-label-lg text-light-on-surface"
                    >
                      Message or Celebration Details (Optional)
                    </label>
                    <textarea
                      id="meeting-message"
                      rows={3}
                      placeholder="Share tentative event dates, celebration type, or specific spaces you would like to inspect..."
                      value={formValues.message}
                      onChange={(e) => updateField('message', e.target.value)}
                      className="px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:outline focus:outline-2 focus:outline-light-primary"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    icon={Calendar}
                    disabled={
                      submitting ||
                      slotsState.loading ||
                      !slotsState.isConfigured ||
                      availableSlotCount === 0
                    }
                  >
                    {submitting
                      ? 'Submitting Request...'
                      : 'Request Meeting Appointment'}
                  </Button>
                  <Button to="/contact" variant="tertiary" size="lg">
                    Direct Contact Options
                  </Button>
                </div>
              </form>
            )}

            {/* Right: Venue Visit Information Sidebar */}
            <aside className="lg:col-span-5 flex flex-col gap-6">
              <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-6 sm:p-8 shadow-ambient flex flex-col gap-5">
                <span className="font-label text-label-sm text-gold-text uppercase tracking-widest">
                  Visit Details
                </span>
                <h2 className="font-title text-title-lg text-light-on-surface">
                  Visiting {venueName}
                </h2>

                <ContactInfo theme="light" showVisitingHours />

                <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex items-start gap-3">
                  <MapPin
                    className="w-5 h-5 text-gold-text shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    All visit requests start as{' '}
                    <strong>Pending Owner Approval</strong>. Once approved or
                    rescheduled by the owner, your confirmed visiting window is
                    reserved exclusively for your family.
                  </p>
                </div>
              </div>

              <div className="bg-light-primary text-light-on-primary rounded-xl p-6 sm:p-8 flex flex-col gap-4">
                <span className="font-label text-label-sm text-light-secondary uppercase tracking-widest">
                  During Your Walkthrough
                </span>
                <h3 className="font-title text-title-lg text-pure-white">
                  What We Cover Together
                </h3>
                <ul className="flex flex-col gap-3">
                  {VISIT_CHECKLIST.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2.5 font-body text-body-md text-ivory"
                    >
                      <CheckCircle2
                        className="w-4 h-4 text-light-secondary shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
