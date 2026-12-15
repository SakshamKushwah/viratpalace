import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  Info,
  Lock,
  PhoneCall,
  ReceiptText,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import { useVenueData } from '../../context/VenueDataContext';
import { CONFIG_PENDING } from '../../config/venueInfo';
import { formatPaiseToInr } from '../../utils/formatCurrency';
import {
  formatDisplayDate,
  getInclusiveDays,
  getMaxAdvanceIsoDate,
  getMinBookingIsoDate,
  getTodayIsoLocal,
} from '../../utils/formatDate';
import {
  calculatePublicEventPricing,
  checkPublicDateRangeAvailability,
  createPublicBookingHold,
  fetchPublicBookingStatus,
} from '../../services/publicService';
import {
  createAdvancePaymentOrder,
  reportAdvancePaymentFailure,
  verifyAdvancePayment,
} from '../../services/paymentService';
import { loadRazorpayCheckoutScript } from '../../utils/loadRazorpay';
import {
  customerBookingHoldSchema,
  extractFieldErrors,
} from '../../validations/publicFormsSchema';
import PageHero from '../../components/common/PageHero';
import SectionHeading from '../../components/common/SectionHeading';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import AvailabilityCalendar from '../../components/calendar/AvailabilityCalendar';
import HoldCountdownTimer from '../../components/booking/HoldCountdownTimer';

const ACTIVE_HOLD_STORAGE_KEY = 'vp_active_booking_hold';

function readStoredActiveHold() {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    const raw = window.sessionStorage.getItem(ACTIVE_HOLD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.bookingCode ? parsed : null;
  } catch {
    return null;
  }
}

function getBookingBadgeVariant(status) {
  if (status === 'confirmed' || status === 'completed') return 'available';
  if (status === 'pending_hold') return 'gold';
  return 'neutral';
}

function formatFacilityChargeBadge(fac) {
  if (fac.chargeType === 'included') return 'Included in Venue';
  if (!fac.isChargeConfigured || fac.additionalChargePaise === null) {
    return CONFIG_PENDING;
  }
  const formatted = formatPaiseToInr(fac.additionalChargePaise);
  if (fac.chargeType === 'flat') return `+ ${formatted} flat`;
  if (fac.chargeType === 'per_day') return `+ ${formatted} / day`;
  if (fac.chargeType === 'per_unit') {
    return `+ ${formatted} / ${fac.unitLabel || 'unit'}`;
  }
  return `+ ${formatted}`;
}

export default function BookingPage() {
  useDocumentMeta({
    title: 'Booking & Availability Calendar',
    description:
      'Check live celebration date availability, review server-calculated pricing, and reserve temporary date holds at Virat Palace in Yaduvansh Nagar, Shikohabad.',
  });

  const { venue, events, facilities, dbConnected } = useVenueData();
  const [searchParams] = useSearchParams();
  const initialSlug = searchParams.get('event');
  const receiptRef = useRef(null);

  const minBookingNoticeDays = venue.bookingConfig?.minBookingNoticeDays ?? 10;
  const maxAdvanceMonths = venue.bookingConfig?.maxBookingAdvanceMonths ?? 18;
  const maxDaysPerBooking = venue.bookingConfig?.maxDaysPerBooking ?? 10;
  const holdDurationMinutes = venue.bookingConfig?.bookingHoldMinutes ?? 15;

  const [selectedSlug, setSelectedSlug] = useState(() => {
    const matched = events.find((e) => e.slug === initialSlug);
    return matched ? matched.slug : events[0]?.slug || 'marriage';
  });

  useEffect(() => {
    if (initialSlug && events.some((e) => e.slug === initialSlug)) {
      setSelectedSlug(initialSlug);
    } else if (!events.some((e) => e.slug === selectedSlug) && events[0]) {
      setSelectedSlug(events[0].slug);
    }
  }, [initialSlug, events, selectedSlug]);

  const selectedEvent = useMemo(
    () => events.find((e) => e.slug === selectedSlug) || events[0],
    [events, selectedSlug]
  );

  const selectableFacilities = useMemo(
    () =>
      facilities.filter(
        (item) =>
          item.selectableAddon && item.availabilityStatus !== 'unavailable'
      ),
    [facilities]
  );

  const [formValues, setFormValues] = useState({
    startDate: '',
    endDate: '',
    expectedGuests: '',
    fullName: '',
    mobile: '',
    email: '',
    additionalRequirements: '',
    customerMessage: '',
    policyConsent: false,
  });

  // Map of amenity dbId -> requested quantity
  const [selectedAmenitiesMap, setSelectedAmenitiesMap] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Live availability & pricing state
  const [calendarRefreshKey, setCalendarRefreshKey] = useState(0);
  const [availabilityCheck, setAvailabilityCheck] = useState({
    loading: false,
    checked: false,
    available: null,
    unavailableDates: [],
    error: '',
  });
  const [pricingState, setPricingState] = useState({
    loading: false,
    breakdown: null,
    notConfiguredMessage: '',
    error: '',
  });
  const [showDailyBreakdown, setShowDailyBreakdown] = useState(false);

  // Created booking hold & Razorpay payment receipt state (resilient across page reloads)
  const [createdBooking, setCreatedBooking] = useState(() => readStoredActiveHold());
  const [holdExpiredLocally, setHoldExpiredLocally] = useState(false);
  const [calendarConflictMessage, setCalendarConflictMessage] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [refreshingReceipt, setRefreshingReceipt] = useState(false);
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState({ type: '', message: '' });
  const [verifiedPaymentInfo, setVerifiedPaymentInfo] = useState(null);

  // Public booking reference lookup state
  const [lookupCode, setLookupCode] = useState('');
  const [lookupResult, setLookupResult] = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');

  const todayIso = useMemo(() => getTodayIsoLocal(), []);
  const minOnlineBookingDate = useMemo(
    () =>
      venue.bookingConfig?.minOnlineBookingDate ||
      getMinBookingIsoDate(minBookingNoticeDays),
    [venue.bookingConfig?.minOnlineBookingDate, minBookingNoticeDays]
  );
  const maxOnlineBookingDate = useMemo(
    () =>
      venue.bookingConfig?.maxOnlineBookingDate ||
      getMaxAdvanceIsoDate(maxAdvanceMonths),
    [venue.bookingConfig?.maxOnlineBookingDate, maxAdvanceMonths]
  );
  const durationDays = useMemo(
    () => getInclusiveDays(formValues.startDate, formValues.endDate),
    [formValues.startDate, formValues.endDate]
  );

  const windowValidationError = useMemo(() => {
    const { startDate, endDate } = formValues;
    if (!startDate) return '';
    if (startDate < todayIso) {
      return 'Celebration start date cannot be in the past.';
    }
    if (startDate < minOnlineBookingDate) {
      return `Online bookings require at least ${minBookingNoticeDays} days advance notice. Earliest bookable date is ${formatDisplayDate(minOnlineBookingDate)}.`;
    }
    if (endDate && endDate < startDate) {
      return 'Celebration end date must be on or after the start date.';
    }
    if (startDate > maxOnlineBookingDate || (endDate && endDate > maxOnlineBookingDate)) {
      return `Online bookings are currently open up to ${maxAdvanceMonths} months in advance (until ${formatDisplayDate(maxOnlineBookingDate)}).`;
    }
    if (durationDays && durationDays > maxDaysPerBooking) {
      return `Online reservations support up to ${maxDaysPerBooking} consecutive days per request.`;
    }
    return '';
  }, [
    formValues.startDate,
    formValues.endDate,
    todayIso,
    minOnlineBookingDate,
    minBookingNoticeDays,
    maxOnlineBookingDate,
    maxAdvanceMonths,
    durationDays,
    maxDaysPerBooking,
  ]);

  useEffect(() => {
    try {
      if (typeof window === 'undefined' || !window.sessionStorage) return;
      const canRecoverHold =
        createdBooking?.bookingCode &&
        ['pending_hold', 'payment_failed'].includes(createdBooking?.status) &&
        !holdExpiredLocally;
      if (canRecoverHold) {
        window.sessionStorage.setItem(
          ACTIVE_HOLD_STORAGE_KEY,
          JSON.stringify(createdBooking)
        );
      } else {
        window.sessionStorage.removeItem(ACTIVE_HOLD_STORAGE_KEY);
      }
    } catch {
      // Non-fatal storage error
    }
  }, [createdBooking, holdExpiredLocally]);

  const selectedAmenitiesPayload = useMemo(
    () =>
      Object.entries(selectedAmenitiesMap)
        .filter(([id, qty]) => Boolean(id) && qty >= 1)
        .map(([amenityId, quantity]) => ({
          amenityId,
          quantity: Number(quantity) || 1,
        })),
    [selectedAmenitiesMap]
  );

  // 1. Live Date-Range Availability Check
  useEffect(() => {
    const { startDate, endDate } = formValues;
    if (!dbConnected || !startDate || !endDate || endDate < startDate) {
      setAvailabilityCheck({
        loading: false,
        checked: false,
        available: null,
        unavailableDates: [],
        error: '',
      });
      return undefined;
    }

    let cancelled = false;
    setAvailabilityCheck((prev) => ({ ...prev, loading: true, error: '' }));

    checkPublicDateRangeAvailability(startDate, endDate)
      .then((res) => {
        if (cancelled) return;
        setAvailabilityCheck({
          loading: false,
          checked: true,
          available: Boolean(res?.available),
          unavailableDates: res?.unavailableDates || [],
          error: '',
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setAvailabilityCheck({
          loading: false,
          checked: false,
          available: null,
          unavailableDates: [],
          error: err?.message || 'Unable to verify live availability.',
        });
      });

    return () => {
      cancelled = true;
    };
  }, [dbConnected, formValues.startDate, formValues.endDate, calendarRefreshKey]);

  // 2. Server-Authoritative Live Price Calculation
  useEffect(() => {
    const { startDate, endDate } = formValues;
    if (!dbConnected || !selectedEvent?.dbId) {
      setPricingState({
        loading: false,
        breakdown: null,
        notConfiguredMessage: '',
        error: '',
      });
      return undefined;
    }

    if (!selectedEvent.isPriceConfigured) {
      setPricingState({
        loading: false,
        breakdown: null,
        notConfiguredMessage: `Base pricing for "${selectedEvent.name}" is to be configured by owner.`,
        error: '',
      });
      return undefined;
    }

    if (!startDate || !endDate || endDate < startDate) {
      setPricingState({
        loading: false,
        breakdown: null,
        notConfiguredMessage: '',
        error: '',
      });
      return undefined;
    }

    if (durationDays && durationDays > maxDaysPerBooking) {
      setPricingState({
        loading: false,
        breakdown: null,
        notConfiguredMessage: '',
        error: `Online reservations support up to ${maxDaysPerBooking} consecutive days. For longer celebrations, please schedule an owner consultation.`,
      });
      return undefined;
    }

    let cancelled = false;
    setPricingState((prev) => ({
      ...prev,
      loading: true,
      error: '',
      notConfiguredMessage: '',
    }));

    calculatePublicEventPricing({
      eventId: selectedEvent.dbId,
      startDate,
      endDate,
      selectedAmenities: selectedAmenitiesPayload,
    })
      .then((breakdown) => {
        if (cancelled) return;
        setPricingState({
          loading: false,
          breakdown,
          notConfiguredMessage: '',
          error: '',
        });
      })
      .catch((err) => {
        if (cancelled) return;
        if (
          err?.code === 'PRICING_NOT_CONFIGURED' ||
          err?.code === 'AMENITY_PRICE_NOT_CONFIGURED'
        ) {
          setPricingState({
            loading: false,
            breakdown: null,
            notConfiguredMessage: err.message,
            error: '',
          });
        } else {
          setPricingState({
            loading: false,
            breakdown: null,
            notConfiguredMessage: '',
            error: err?.message || 'Unable to calculate price breakdown.',
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    dbConnected,
    selectedEvent?.dbId,
    selectedEvent?.isPriceConfigured,
    selectedEvent?.name,
    formValues.startDate,
    formValues.endDate,
    durationDays,
    maxDaysPerBooking,
    selectedAmenitiesPayload,
  ]);

  const hasSyncedStoredHoldRef = useRef(false);
  const refreshInFlightRef = useRef(false);

  // Sync any restored sessionStorage hold with live server state on mount
  useEffect(() => {
    if (!dbConnected || hasSyncedStoredHoldRef.current || !createdBooking?.bookingCode) {
      return undefined;
    }
    hasSyncedStoredHoldRef.current = true;
    refreshInFlightRef.current = true;
    let cancelled = false;

    fetchPublicBookingStatus(createdBooking.bookingCode)
      .then((latest) => {
        if (cancelled || !latest) return;
        setCreatedBooking((prev) =>
          prev
            ? {
                ...prev,
                status: latest.status,
                paymentStatus: latest.paymentStatus,
                holdExpiresAt: latest.holdExpiresAt,
                holdExpiresAtIst: latest.holdExpiresAtIst,
                confirmedAtIst: latest.confirmedAtIst ?? prev.confirmedAtIst,
                cancelledAtIst: latest.cancelledAtIst ?? prev.cancelledAtIst,
                isAdvanceConfigured:
                  latest.isAdvanceConfigured ?? prev.isAdvanceConfigured,
                isOnlinePaymentEnabled:
                  latest.isOnlinePaymentEnabled ?? prev.isOnlinePaymentEnabled,
                pricing: {
                  ...prev.pricing,
                  ...(latest.pricing || {}),
                },
              }
            : prev
        );
        if (latest.status === 'expired' || latest.status === 'expired_conflict') {
          setHoldExpiredLocally(true);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.code === 'BOOKING_NOT_FOUND' || err?.status === 404) {
          try {
            window.sessionStorage?.removeItem(ACTIVE_HOLD_STORAGE_KEY);
          } catch {
            // Non-fatal
          }
          setHoldExpiredLocally(false);
          setCreatedBooking(null);
        }
      })
      .finally(() => {
        refreshInFlightRef.current = false;
      });

    return () => {
      cancelled = true;
    };
  }, [dbConnected, createdBooking?.bookingCode]);

  const updateField = (field, value) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    setSubmitError('');
    if (field === 'startDate' || field === 'endDate') {
      setCalendarConflictMessage('');
    }
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleCalendarRange = (startIso, endIso) => {
    setCalendarConflictMessage('');
    setFormValues((prev) => ({
      ...prev,
      startDate: startIso,
      endDate: endIso,
    }));
    setSubmitError('');
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.startDate;
      delete next.endDate;
      return next;
    });
  };

  const toggleAmenity = (fac) => {
    const key = fac.dbId || fac.id;
    if (!key) return;
    setSelectedAmenitiesMap((prev) => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = 1;
      }
      return next;
    });
  };

  const updateAmenityQuantity = (fac, rawQty) => {
    const key = fac.dbId || fac.id;
    if (!key) return;
    const maxStock =
      fac.rawQuantity !== null && fac.rawQuantity !== undefined && fac.rawQuantity > 0
        ? fac.rawQuantity
        : 500;
    const parsed = Math.min(maxStock, Math.max(1, parseInt(rawQty, 10) || 1));
    setSelectedAmenitiesMap((prev) => ({
      ...prev,
      [key]: parsed,
    }));
  };

  const handleCreateHold = async (event) => {
    event.preventDefault();
    setSubmitError('');

    if (!dbConnected || !selectedEvent?.dbId) {
      setSubmitError(
        'Live booking server is currently unreachable. Please try again shortly or contact Virat Palace directly.'
      );
      return;
    }

    if (!selectedEvent.isPriceConfigured) {
      setSubmitError(
        `Pricing for "${selectedEvent.name}" is not configured yet. Please schedule a meeting with the owner for a custom quotation.`
      );
      return;
    }

    const candidate = {
      eventId: String(selectedEvent.dbId),
      ...formValues,
    };

    const parsed = customerBookingHoldSchema.safeParse(candidate);
    if (!parsed.success) {
      setFieldErrors(extractFieldErrors(parsed.error));
      return;
    }

    if (windowValidationError) {
      setFieldErrors({
        startDate: windowValidationError,
      });
      setSubmitError(windowValidationError);
      return;
    }

    if (durationDays && durationDays > maxDaysPerBooking) {
      setFieldErrors({
        endDate: `Bookings cannot exceed ${maxDaysPerBooking} consecutive days online.`,
      });
      return;
    }

    if (availabilityCheck.checked && availabilityCheck.available === false) {
      setSubmitError(
        'One or more dates in your selected range are unavailable. Please choose available calendar dates.'
      );
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const booking = await createPublicBookingHold({
        eventId: String(selectedEvent.dbId),
        startDate: formValues.startDate,
        endDate: formValues.endDate,
        expectedGuests: Number(formValues.expectedGuests),
        customer: {
          fullName: formValues.fullName.trim(),
          mobile: formValues.mobile.trim(),
          email: formValues.email.trim(),
        },
        selectedAmenities: selectedAmenitiesPayload,
        additionalRequirements: formValues.additionalRequirements.trim(),
        customerMessage: formValues.customerMessage.trim(),
        policyConsent: true,
      });

      hasSyncedStoredHoldRef.current = true;
      setHoldExpiredLocally(false);
      setCreatedBooking(booking);
      setPaymentNotice({ type: '', message: '' });
      setVerifiedPaymentInfo(null);
      setCalendarRefreshKey((k) => k + 1);
      setTimeout(() => {
        receiptRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    } catch (err) {
      if (err?.code === 'DATE_CONFLICT') {
        setCalendarRefreshKey((k) => k + 1);
      }
      setSubmitError(
        err?.message ||
          'Unable to create booking hold. Please verify your dates and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefreshReceiptStatus = useCallback(async () => {
    if (!createdBooking?.bookingCode || refreshInFlightRef.current) return;
    refreshInFlightRef.current = true;
    setRefreshingReceipt(true);
    try {
      const latest = await fetchPublicBookingStatus(createdBooking.bookingCode);
      if (latest) {
        setCreatedBooking((prev) =>
          prev
            ? {
                ...prev,
                status: latest.status,
                paymentStatus: latest.paymentStatus,
                holdExpiresAt: latest.holdExpiresAt,
                holdExpiresAtIst: latest.holdExpiresAtIst,
                confirmedAtIst: latest.confirmedAtIst ?? prev.confirmedAtIst,
                cancelledAtIst: latest.cancelledAtIst ?? prev.cancelledAtIst,
                isAdvanceConfigured:
                  latest.isAdvanceConfigured ?? prev.isAdvanceConfigured,
                isOnlinePaymentEnabled:
                  latest.isOnlinePaymentEnabled ?? prev.isOnlinePaymentEnabled,
                pricing: {
                  ...prev.pricing,
                  ...(latest.pricing || {}),
                },
              }
            : prev
        );
        if (latest.status === 'expired' || latest.status === 'expired_conflict') {
          setHoldExpiredLocally(true);
        }
      }
      setCalendarRefreshKey((k) => k + 1);
    } catch (err) {
      if (err?.code === 'BOOKING_NOT_FOUND' || err?.status === 404) {
        try {
          window.sessionStorage?.removeItem(ACTIVE_HOLD_STORAGE_KEY);
        } catch {
          // Non-fatal
        }
        setHoldExpiredLocally(false);
        setCreatedBooking(null);
      }
    } finally {
      refreshInFlightRef.current = false;
      setRefreshingReceipt(false);
    }
  }, [createdBooking?.bookingCode]);

  const handleCopyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(false);
    }
  };

  const handleStartNewBooking = () => {
    setCreatedBooking(null);
    setHoldExpiredLocally(false);
    setCalendarConflictMessage('');
    setPaymentNotice({ type: '', message: '' });
    setVerifiedPaymentInfo(null);
    setFormValues((prev) => ({
      ...prev,
      startDate: '',
      endDate: '',
      additionalRequirements: '',
      customerMessage: '',
      policyConsent: false,
    }));
    setSelectedAmenitiesMap({});
    setSubmitError('');
    setCalendarRefreshKey((k) => k + 1);
  };

  const isHoldExpired = Boolean(
    holdExpiredLocally ||
      createdBooking?.status === 'expired' ||
      (['pending_hold', 'payment_failed'].includes(createdBooking?.status) &&
        createdBooking?.holdExpiresAt &&
        new Date(createdBooking.holdExpiresAt).getTime() <= Date.now())
  );

  const handleCountdownExpired = useCallback(async () => {
    setHoldExpiredLocally(true);
    await handleRefreshReceiptStatus();
  }, [handleRefreshReceiptStatus]);

  const handleLaunchRazorpayCheckout = async () => {
    if (!createdBooking?._id || !createdBooking?.bookingCode) return;

    if (isHoldExpired) {
      setPaymentNotice({
        type: 'error',
        message:
          'This temporary booking hold has expired and cannot accept payment. Please start a fresh reservation.',
      });
      await handleRefreshReceiptStatus();
      return;
    }

    setPaymentProcessing(true);
    setPaymentNotice({ type: '', message: '' });

    let orderConfig = null;
    try {
      orderConfig = await createAdvancePaymentOrder({
        bookingId: createdBooking._id,
        bookingCode: createdBooking.bookingCode,
      });

      const scriptReady = await loadRazorpayCheckoutScript();
      if (!scriptReady || typeof window.Razorpay !== 'function') {
        setPaymentProcessing(false);
        setPaymentNotice({
          type: 'warning',
          message: `Test Mode payment order (${orderConfig.orderId}) was created on the server, but Razorpay Checkout JS could not be loaded in this browser environment. Your temporary date hold remains active.`,
        });
        return;
      }

      let outcomeHandled = false;

      const rzp = new window.Razorpay({
        key: orderConfig.razorpayKeyId,
        amount: orderConfig.amountPaise,
        currency: orderConfig.currency,
        name: orderConfig.venueName,
        description: orderConfig.description,
        order_id: orderConfig.orderId,
        prefill: orderConfig.prefill,
        theme: { color: '#17243A' },
        handler: async (response) => {
          outcomeHandled = true;
          setPaymentProcessing(true);
          try {
            const verified = await verifyAdvancePayment({
              bookingId: createdBooking._id,
              bookingCode: createdBooking.bookingCode,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            if (verified?.booking) {
              setCreatedBooking(verified.booking);
            }
            if (verified?.payment) {
              setVerifiedPaymentInfo(verified.payment);
            }
            setPaymentNotice({
              type: 'success',
              message:
                'Advance payment verified cryptographically on the server. Your celebration dates are now officially confirmed!',
            });
            setCalendarRefreshKey((k) => k + 1);
          } catch (verifyErr) {
            await handleRefreshReceiptStatus();
            setPaymentNotice({
              type: 'error',
              message:
                verifyErr?.message ||
                'Payment signature verification failed. Booking was not confirmed.',
            });
          } finally {
            setPaymentProcessing(false);
          }
        },
        modal: {
          ondismiss: async () => {
            if (outcomeHandled) return;
            outcomeHandled = true;
            try {
              const res = await reportAdvancePaymentFailure({
                bookingId: createdBooking._id,
                bookingCode: createdBooking.bookingCode,
                razorpay_order_id: orderConfig.orderId,
                action: 'cancelled',
                reason: 'Customer closed Razorpay Checkout modal.',
              });
              if (res?.booking) {
                setCreatedBooking(res.booking);
              }
            } catch {
              // Non-fatal
            } finally {
              setPaymentProcessing(false);
              setPaymentNotice({
                type: 'warning',
                message:
                  'Payment checkout was closed. Your temporary date hold is still active—you can pay anytime before the countdown expires.',
              });
            }
          },
        },
      });

      if (typeof rzp.on === 'function') {
        rzp.on('payment.failed', async (failResp) => {
          outcomeHandled = true;
          const desc =
            failResp?.error?.description ||
            failResp?.error?.reason ||
            'Payment attempt failed in Razorpay Test Mode.';
          try {
            const res = await reportAdvancePaymentFailure({
              bookingId: createdBooking._id,
              bookingCode: createdBooking.bookingCode,
              razorpay_order_id:
                failResp?.error?.metadata?.order_id || orderConfig.orderId,
              razorpay_payment_id:
                failResp?.error?.metadata?.payment_id || null,
              action: 'failed',
              reason: desc,
            });
            if (res?.booking) {
              setCreatedBooking(res.booking);
            }
          } catch {
            // Non-fatal
          } finally {
            setPaymentProcessing(false);
            setPaymentNotice({
              type: 'error',
              message: `${desc} You can retry payment before your hold expires.`,
            });
          }
        });
      }

      rzp.open();
    } catch (err) {
      setPaymentProcessing(false);
      if (err?.code === 'BOOKING_HOLD_EXPIRED') {
        await handleRefreshReceiptStatus();
      }
      setPaymentNotice({
        type: 'error',
        message:
          err?.message ||
          'Unable to initialize Razorpay Test Mode payment order.',
      });
    }
  };

  const handleLookupBooking = async (e) => {
    e.preventDefault();
    const clean = lookupCode.trim().toUpperCase();
    if (!clean) return;

    setLookupLoading(true);
    setLookupError('');
    setLookupResult(null);
    try {
      const found = await fetchPublicBookingStatus(clean);
      setLookupResult(found);
    } catch (err) {
      setLookupError(
        err?.message || 'No booking found matching that reference code.'
      );
    } finally {
      setLookupLoading(false);
    }
  };

  const canSubmitHold =
    dbConnected &&
    Boolean(selectedEvent?.dbId) &&
    Boolean(selectedEvent?.isPriceConfigured) &&
    !pricingState.notConfiguredMessage &&
    !pricingState.loading &&
    Boolean(pricingState.breakdown) &&
    !windowValidationError &&
    !calendarConflictMessage &&
    availabilityCheck.available !== false &&
    !submitting;

  return (
    <>
      <PageHero
        breadcrumbLabel="Booking & Availability"
        eyebrow="Live Venue Reservation"
        title="Booking & Availability Calendar"
        description={`Inspect real-time celebration dates at ${venue.name}, review transparent server-calculated pricing, and place an instant temporary date hold.`}
        actions={
          <Button
            to="/schedule-meeting"
            variant="secondary"
            size="lg"
            icon={PhoneCall}
          >
            Schedule Venue Visit
          </Button>
        }
      />

      <section className="py-12 lg:py-20 bg-light-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
          {/* Active Booking Hold Receipt View */}
          {createdBooking ? (
            <div
              ref={receiptRef}
              role="region"
              aria-label="Booking hold confirmation receipt"
              className="bg-light-surface-container rounded-xl border-2 border-champagne-gold shadow-ambient overflow-hidden"
            >
              <div className="bg-light-primary text-pure-white px-6 py-6 sm:px-8 flex flex-wrap items-center justify-between gap-4 border-b border-champagne-gold/50">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-lg bg-champagne-gold/20 border border-champagne-gold flex items-center justify-center shrink-0 mt-0.5">
                    {createdBooking.status === 'confirmed' ? (
                      <ShieldCheck
                        className="w-6 h-6 text-champagne-gold"
                        aria-hidden="true"
                      />
                    ) : (
                      <CheckCircle2
                        className="w-6 h-6 text-champagne-gold"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div>
                    <span className="font-label text-label-sm uppercase tracking-[0.18em] text-champagne-gold">
                      {createdBooking.status === 'confirmed'
                        ? 'Booking Confirmed — Advance Verified'
                        : createdBooking.status === 'expired'
                          ? 'Temporary Date Hold Expired'
                          : createdBooking.status === 'expired_conflict'
                            ? 'Hold Expired — Refund Flagged'
                            : createdBooking.status === 'payment_failed'
                              ? 'Payment Attempt Failed — Hold Active'
                              : 'Temporary Date Hold Reserved'}
                    </span>
                    <h2 className="font-headline text-headline-sm text-pure-white mt-0.5">
                      Reference: {createdBooking.bookingCode}
                    </h2>
                    <p className="font-body text-body-md text-ivory/85 mt-1">
                      {createdBooking.status === 'confirmed' &&
                      createdBooking.confirmedAtIst
                        ? `Confirmed at ${createdBooking.confirmedAtIst}`
                        : `Created at ${createdBooking.createdAtIst || 'just now'}`}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {!isHoldExpired &&
                  (createdBooking.status === 'pending_hold' ||
                    createdBooking.status === 'payment_failed') &&
                  createdBooking.holdExpiresAt ? (
                    <HoldCountdownTimer
                      holdExpiresAt={createdBooking.holdExpiresAt}
                      onExpire={handleCountdownExpired}
                    />
                  ) : null}

                  <button
                    type="button"
                    onClick={() => handleCopyCode(createdBooking.bookingCode)}
                    className="min-h-[42px] px-3.5 py-2 rounded-lg bg-light-primary-container border border-champagne-gold/50 text-pure-white hover:bg-champagne-gold hover:text-royal-navy font-label text-label-md inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" aria-hidden="true" />
                        <span>Copy Code</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-7 space-y-5 font-body text-body-md">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Badge
                      variant={getBookingBadgeVariant(createdBooking.status)}
                    >
                      Status: {createdBooking.status.replace('_', ' ')}
                    </Badge>
                    <Badge variant="gold">
                      Payment: {createdBooking.paymentStatus.replace('_', ' ')}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-lg bg-light-surface border border-light-outline-variant">
                    <div>
                      <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                        Celebration Category
                      </span>
                      <p className="font-label text-label-lg text-light-on-surface mt-0.5">
                        {createdBooking.eventNameSnapshot}
                      </p>
                    </div>
                    <div>
                      <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                        Reserved Dates ({createdBooking.totalDays}{' '}
                        {createdBooking.totalDays === 1 ? 'Day' : 'Days'})
                      </span>
                      <p className="font-label text-label-lg text-light-on-surface mt-0.5">
                        {formatDisplayDate(createdBooking.startDate)}
                        {createdBooking.endDate !== createdBooking.startDate
                          ? ` – ${formatDisplayDate(createdBooking.endDate)}`
                          : ''}
                      </p>
                    </div>
                    <div>
                      <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                        Host Name
                      </span>
                      <p className="font-medium text-light-on-surface mt-0.5">
                        {createdBooking.customer?.fullName}
                      </p>
                    </div>
                    <div>
                      <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                        Expected Guests
                      </span>
                      <p className="font-medium text-light-on-surface mt-0.5">
                        {createdBooking.expectedGuests} Guests
                      </p>
                    </div>
                    {createdBooking.customer?.mobile ? (
                      <div>
                        <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                          Contact Mobile
                        </span>
                        <p className="font-mono text-mono-md text-light-on-surface mt-0.5">
                          {createdBooking.customer.mobile}
                        </p>
                      </div>
                    ) : null}
                    {createdBooking.customer?.email ? (
                      <div>
                        <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                          Notification Email
                        </span>
                        <p className="font-mono text-mono-md text-light-on-surface mt-0.5 break-all">
                          {createdBooking.customer.email}
                        </p>
                      </div>
                    ) : null}
                    {createdBooking.status !== 'confirmed' &&
                    createdBooking.holdExpiresAtIst ? (
                      <div className="sm:col-span-2">
                        <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                          Hold Expiry Window (Asia/Kolkata)
                        </span>
                        <p className="font-mono text-mono-md text-royal-navy font-semibold mt-0.5">
                          {createdBooking.holdExpiresAtIst}
                        </p>
                      </div>
                    ) : null}
                    {verifiedPaymentInfo?.gatewayPaymentId ? (
                      <div className="sm:col-span-2">
                        <span className="font-label text-label-sm uppercase text-status-available">
                          Verified Razorpay Payment ID (Test Mode)
                        </span>
                        <p className="font-mono text-mono-md text-royal-navy font-semibold mt-0.5">
                          {verifiedPaymentInfo.gatewayPaymentId}
                        </p>
                      </div>
                    ) : null}
                  </div>

                  {paymentNotice.message ? (
                    <div
                      role="alert"
                      className={`p-4 rounded-lg border flex items-start gap-3 ${
                        paymentNotice.type === 'success'
                          ? 'bg-status-available/10 border-status-available/30 text-status-available'
                          : paymentNotice.type === 'warning'
                            ? 'bg-status-reserved/12 border-status-reserved/40 text-royal-navy'
                            : 'bg-status-booked/10 border-status-booked/30 text-status-booked'
                      }`}
                    >
                      {paymentNotice.type === 'success' ? (
                        <CheckCircle2
                          className="w-5 h-5 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertCircle
                          className="w-5 h-5 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                      <span className="font-body text-body-md">
                        {paymentNotice.message}
                      </span>
                    </div>
                  ) : null}

                  {/* Contextual Lifecycle Panel */}
                  {createdBooking.status === 'confirmed' ? (
                    <div className="p-4 rounded-lg bg-status-available/10 border border-status-available/30 flex items-start gap-3">
                      <ShieldCheck
                        className="w-5 h-5 text-status-available shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="text-body-md text-light-on-surface space-y-1">
                        <p className="font-label text-label-lg text-status-available">
                          Reservation Officially Confirmed
                        </p>
                        <p>
                          Your advance deposit has been verified and your
                          celebration dates are locked as <strong>Booked</strong>{' '}
                          under reference{' '}
                          <strong className="font-mono">
                            {createdBooking.bookingCode}
                          </strong>
                          .
                        </p>
                      </div>
                    </div>
                  ) : isHoldExpired ? (
                    <div className="p-4 rounded-lg bg-status-booked/10 border border-status-booked/30 flex items-start gap-3">
                      <AlertCircle
                        className="w-5 h-5 text-status-booked shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="text-body-md text-light-on-surface space-y-1">
                        <p className="font-label text-label-lg text-status-booked">
                          Temporary Hold Window Elapsed
                        </p>
                        <p>
                          This hold expired before advance payment was completed
                          and the dates have been released back to the public
                          calendar. Click <strong>Book Another Date</strong> to
                          place a fresh hold.
                        </p>
                      </div>
                    </div>
                  ) : createdBooking.status === 'expired_conflict' ? (
                    <div className="p-4 rounded-lg bg-status-booked/10 border border-status-booked/30 flex items-start gap-3">
                      <AlertCircle
                        className="w-5 h-5 text-status-booked shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="text-body-md text-light-on-surface space-y-1">
                        <p className="font-label text-label-lg text-status-booked">
                          Hold Expired — Payment Flagged for Owner Refund
                        </p>
                        <p>
                          Your payment completed after the temporary hold expired
                          and another reservation claimed those dates. Please
                          quote{' '}
                          <strong className="font-mono">
                            {createdBooking.bookingCode}
                          </strong>{' '}
                          to Virat Palace for a prompt advance refund.
                        </p>
                      </div>
                    </div>
                  ) : (createdBooking.isOnlinePaymentEnabled ??
                      Boolean(venue.bookingConfig?.isOnlinePaymentEnabled)) &&
                    createdBooking.isAdvanceConfigured &&
                    (createdBooking.pricing?.advanceAmountPaise ?? 0) > 0 ? (
                    <div className="p-4 rounded-lg bg-light-secondary-container/60 border border-champagne-gold flex flex-col gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-label text-label-lg text-royal-navy">
                          Confirm Dates via Razorpay Advance Payment
                        </span>
                        <Badge variant="gold">Razorpay Test Mode</Badge>
                      </div>
                      <p className="text-body-md text-light-on-surface">
                        Complete the server-verified advance payment of{' '}
                        <strong>
                          {formatPaiseToInr(
                            createdBooking.pricing?.advanceAmountPaise ?? 0
                          )}
                        </strong>{' '}
                        before the hold timer expires to confirm your booking
                        immediately.{' '}
                        <em>(Test Mode only — no live funds are charged.)</em>
                      </p>
                      <div>
                        <Button
                          type="button"
                          variant="primary"
                          size="lg"
                          icon={CreditCard}
                          disabled={paymentProcessing || isHoldExpired}
                          onClick={handleLaunchRazorpayCheckout}
                        >
                          {paymentProcessing
                            ? 'Processing Secure Payment...'
                            : createdBooking.status === 'payment_failed'
                              ? `Retry Advance Payment (${formatPaiseToInr(
                                  createdBooking.pricing?.advanceAmountPaise ?? 0
                                )})`
                              : `Pay Advance Now (${formatPaiseToInr(
                                  createdBooking.pricing?.advanceAmountPaise ?? 0
                                )})`}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-lg bg-light-secondary-container/60 border border-champagne-gold flex items-start gap-3">
                      <Info
                        className="w-5 h-5 text-royal-navy shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="text-body-md text-light-on-surface space-y-1">
                        <p className="font-label text-label-lg text-royal-navy">
                          Next Step: Confirm Your Reservation
                        </p>
                        <p>
                          Your selected dates are locked under temporary hold{' '}
                          <strong className="font-mono">
                            {createdBooking.bookingCode}
                          </strong>
                          .{' '}
                          {!createdBooking.isAdvanceConfigured
                            ? 'Online advance deposit percentage is to be configured by the venue owner—please contact Virat Palace with your reference code to confirm.'
                            : 'Please save your reference code and contact Virat Palace to finalize advance confirmation.'}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      icon={RefreshCw}
                      disabled={refreshingReceipt || paymentProcessing}
                      onClick={handleRefreshReceiptStatus}
                    >
                      {refreshingReceipt
                        ? 'Checking Status...'
                        : 'Refresh Booking Status'}
                    </Button>
                    <Button
                      type="button"
                      variant="tertiary"
                      size="md"
                      icon={Calendar}
                      disabled={paymentProcessing}
                      onClick={handleStartNewBooking}
                    >
                      Book Another Date
                    </Button>
                  </div>
                </div>

                <div className="lg:col-span-5 p-5 rounded-xl bg-light-surface border border-light-outline-variant flex flex-col gap-3 font-body text-body-md">
                  <h3 className="font-title text-title-md text-light-on-surface pb-2 border-b border-light-outline-variant">
                    Locked Quotation Breakdown
                  </h3>
                  <div className="flex justify-between">
                    <span className="text-light-on-surface-variant">
                      Base Venue Subtotal
                    </span>
                    <span className="font-mono text-mono-md">
                      {formatPaiseToInr(
                        createdBooking.pricing?.baseSubtotalPaise ?? 0
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-light-on-surface-variant">
                      Selected Facilities
                    </span>
                    <span className="font-mono text-mono-md">
                      {formatPaiseToInr(
                        createdBooking.pricing?.amenitiesTotalPaise ?? 0
                      )}
                    </span>
                  </div>
                  {(createdBooking.pricing?.discountAmountPaise ?? 0) > 0 ? (
                    <div className="flex justify-between text-status-available">
                      <span>Discount Applied</span>
                      <span className="font-mono text-mono-md">
                        -{' '}
                        {formatPaiseToInr(
                          createdBooking.pricing.discountAmountPaise
                        )}
                      </span>
                    </div>
                  ) : null}
                  {(createdBooking.pricing?.taxAmountPaise ?? 0) > 0 ? (
                    <div className="flex justify-between">
                      <span className="text-light-on-surface-variant">
                        Applicable Taxes / GST
                      </span>
                      <span className="font-mono text-mono-md">
                        {formatPaiseToInr(createdBooking.pricing.taxAmountPaise)}
                      </span>
                    </div>
                  ) : null}

                  <div className="pt-3 mt-1 border-t border-light-outline-variant space-y-2">
                    <div className="flex justify-between font-bold text-light-on-surface">
                      <span>Total Quotation</span>
                      <span className="font-mono text-mono-md text-light-primary">
                        {formatPaiseToInr(
                          createdBooking.pricing?.totalAmountPaise ?? 0
                        )}
                      </span>
                    </div>
                    {(createdBooking.pricing?.amountPaidPaise ?? 0) > 0 ? (
                      <div className="flex justify-between text-status-available font-semibold">
                        <span>Advance Paid &amp; Verified</span>
                        <span className="font-mono text-mono-md">
                          {formatPaiseToInr(
                            createdBooking.pricing.amountPaidPaise
                          )}
                        </span>
                      </div>
                    ) : (
                      <div className="flex justify-between">
                        <span className="text-light-on-surface-variant">
                          Advance Deposit
                        </span>
                        <span className="font-mono text-mono-md text-gold-text">
                          {createdBooking.isAdvanceConfigured
                            ? formatPaiseToInr(
                                createdBooking.pricing?.advanceAmountPaise ?? 0
                              )
                            : CONFIG_PENDING}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-light-on-surface-variant">
                        Remaining Balance
                      </span>
                      <span className="font-mono text-mono-md">
                        {(createdBooking.pricing?.amountPaidPaise ?? 0) > 0
                          ? formatPaiseToInr(
                              createdBooking.pricing?.remainingBalancePaise ?? 0
                            )
                          : createdBooking.isAdvanceConfigured
                            ? formatPaiseToInr(
                                (createdBooking.pricing?.totalAmountPaise ?? 0) -
                                  (createdBooking.pricing?.advanceAmountPaise ??
                                    0)
                              )
                            : formatPaiseToInr(
                                createdBooking.pricing?.remainingBalancePaise ??
                                  0
                              )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {/* Reference Code Lookup Bar */}
          <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-5 shadow-ambient flex flex-col gap-4">
            <form
              onSubmit={handleLookupBooking}
              className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
            >
              <div className="flex-1">
                <label
                  htmlFor="booking-reference-lookup"
                  className="block font-label text-label-md text-light-on-surface mb-1"
                >
                  Check Existing Booking Reference Status
                </label>
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-light-outline absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="booking-reference-lookup"
                    type="text"
                    value={lookupCode}
                    onChange={(e) => setLookupCode(e.target.value)}
                    placeholder="Enter booking code (e.g. VP-2026-XXXXXX)"
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-mono text-body-md uppercase text-light-on-surface focus:outline focus:outline-2 focus:outline-light-primary"
                  />
                </div>
              </div>
              <Button
                type="submit"
                variant="outline"
                size="md"
                disabled={lookupLoading || !lookupCode.trim()}
              >
                {lookupLoading ? 'Checking...' : 'Check Status'}
              </Button>
            </form>

            {lookupError ? (
              <p
                role="alert"
                className="font-body text-body-md text-status-booked flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{lookupError}</span>
              </p>
            ) : null}

            {lookupResult ? (
              <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex flex-wrap items-center justify-between gap-4 font-body text-body-md">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-light-primary">
                      {lookupResult.bookingCode}
                    </span>
                    <Badge
                      variant={getBookingBadgeVariant(lookupResult.status)}
                    >
                      {lookupResult.status.replace('_', ' ')}
                    </Badge>
                  </div>
                  <p className="text-light-on-surface">
                    <strong>{lookupResult.eventNameSnapshot}</strong> •{' '}
                    {formatDisplayDate(lookupResult.startDate)}
                    {lookupResult.endDate !== lookupResult.startDate
                      ? ` – ${formatDisplayDate(lookupResult.endDate)}`
                      : ''}{' '}
                    ({lookupResult.totalDays}d)
                  </p>
                  {lookupResult.status === 'pending_hold' &&
                  lookupResult.holdExpiresAtIst ? (
                    <p className="text-label-md text-gold-text">
                      Hold valid until: {lookupResult.holdExpiresAtIst}
                    </p>
                  ) : null}
                </div>
                <div className="text-right">
                  <span className="font-label text-label-sm uppercase text-light-on-surface-variant block">
                    Total Quotation
                  </span>
                  <span className="font-mono text-mono-md font-bold text-light-primary">
                    {formatPaiseToInr(
                      lookupResult.pricing?.totalAmountPaise ?? 0
                    )}
                  </span>
                </div>
              </div>
            ) : null}
          </div>

          {/* Main Two-Column Booking Builder */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Steps 1 - 4 */}
            <div className="lg:col-span-7 flex flex-col gap-8">
              {/* Step 1: Event Type */}
              <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-6 shadow-ambient flex flex-col gap-5">
                <SectionHeading
                  eyebrow="Step 1"
                  title="Choose Celebration Category"
                  description="Select the celebration type to evaluate configured venue rates and rules."
                />

                <div
                  role="radiogroup"
                  aria-label="Select celebration event category"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  {events.map((evt) => {
                    const isSelected = selectedEvent?.slug === evt.slug;
                    return (
                      <button
                        key={evt.slug}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => {
                          setSelectedSlug(evt.slug);
                          setSubmitError('');
                        }}
                        className={`text-left p-3.5 rounded-lg border transition-colors duration-150 flex flex-col justify-between gap-1 min-h-[64px] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary ${
                          isSelected
                            ? 'bg-light-primary text-pure-white border-light-primary'
                            : 'bg-light-surface text-light-on-surface border-light-outline-variant hover:border-light-primary'
                        }`}
                      >
                        <div className="w-full flex items-center justify-between gap-2">
                          <span className="font-label text-label-lg">
                            {evt.name}
                          </span>
                          {isSelected ? (
                            <Sparkles
                              className="w-4 h-4 text-light-secondary shrink-0"
                              aria-hidden="true"
                            />
                          ) : null}
                        </div>
                        <span
                          className={`font-mono text-label-sm ${
                            isSelected
                              ? 'text-champagne-gold'
                              : evt.isPriceConfigured
                                ? 'text-royal-navy font-semibold'
                                : 'text-light-on-surface-variant italic'
                          }`}
                        >
                          {evt.isPriceConfigured && evt.basePrice
                            ? `From ${evt.basePrice} / day`
                            : CONFIG_PENDING}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Monthly Calendar & Live Range Status */}
              <div className="flex flex-col gap-4">
                <SectionHeading
                  eyebrow="Step 2"
                  title="Select Single-Day or Multi-Day Dates"
                  description={`Select an available date or consecutive date range (up to ${maxDaysPerBooking} days online).`}
                />

                {/* Online Booking Window Policy Notice */}
                <div
                  role="note"
                  aria-label="Online booking window restrictions"
                  data-testid="booking-window-notice"
                  className="p-4 rounded-xl bg-light-secondary-container/70 border border-champagne-gold flex items-start gap-3 font-body text-body-md text-light-on-surface"
                >
                  <Info
                    className="w-5 h-5 text-royal-navy shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <p className="font-label text-label-lg text-royal-navy">
                      Online Booking Window ({minBookingNoticeDays}-Day Advance Notice)
                    </p>
                    <p className="text-label-md text-light-on-surface-variant">
                      Online date holds open from{' '}
                      <strong className="text-light-on-surface">
                        {formatDisplayDate(minOnlineBookingDate)}
                      </strong>{' '}
                      through{' '}
                      <strong className="text-light-on-surface">
                        {formatDisplayDate(maxOnlineBookingDate)}
                      </strong>{' '}
                      ({maxAdvanceMonths} months ahead, max {maxDaysPerBooking} days per
                      booking). For celebrations within {minBookingNoticeDays} days,
                      please schedule an owner consultation.
                    </p>
                  </div>
                </div>

                <AvailabilityCalendar
                  startDate={formValues.startDate}
                  endDate={formValues.endDate}
                  onSelectRange={handleCalendarRange}
                  onRangeConflict={(conflict) =>
                    setCalendarConflictMessage(conflict?.message || '')
                  }
                  minBookingDate={minOnlineBookingDate}
                  maxBookingDate={maxOnlineBookingDate}
                  maxAdvanceMonths={maxAdvanceMonths}
                  refreshKey={calendarRefreshKey}
                />

                {windowValidationError ? (
                  <div
                    role="alert"
                    data-testid="booking-window-error"
                    className="p-3.5 rounded-lg bg-status-booked/10 border border-status-booked/30 text-status-booked font-body text-body-md flex items-start gap-2.5"
                  >
                    <AlertCircle
                      className="w-5 h-5 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{windowValidationError}</span>
                  </div>
                ) : null}

                {availabilityCheck.checked &&
                availabilityCheck.available &&
                !windowValidationError &&
                !calendarConflictMessage ? (
                  <div
                    role="status"
                    className="p-3.5 rounded-lg bg-status-available/10 border border-status-available/30 text-status-available font-body text-body-md flex items-center gap-2.5"
                  >
                    <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span>
                      Selected dates ({formatDisplayDate(formValues.startDate)}
                      {formValues.endDate !== formValues.startDate
                        ? ` – ${formatDisplayDate(formValues.endDate)}`
                        : ''}
                      ) are available for reservation.
                    </span>
                  </div>
                ) : null}

                {availabilityCheck.checked &&
                availabilityCheck.available === false ? (
                  <div
                    role="alert"
                    className="p-3.5 rounded-lg bg-status-booked/10 border border-status-booked/30 text-status-booked font-body text-body-md flex items-start gap-2.5"
                  >
                    <AlertCircle
                      className="w-5 h-5 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-semibold">
                        Selected range includes unavailable dates:
                      </p>
                      <p className="text-label-md mt-0.5">
                        {availabilityCheck.unavailableDates
                          .map(
                            (d) =>
                              `${formatDisplayDate(d.date)} (${d.status.replace(
                                '_',
                                ' '
                              )})`
                          )
                          .join(', ')}
                      </p>
                    </div>
                  </div>
                ) : null}

                {fieldErrors.startDate || fieldErrors.endDate ? (
                  <p
                    role="alert"
                    className="inline-flex items-center gap-2 font-body text-body-md text-light-error"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{fieldErrors.startDate || fieldErrors.endDate}</span>
                  </p>
                ) : null}
              </div>

              {/* Step 3 & 4 Form: Optional Facilities + Customer Details */}
              <form
                onSubmit={handleCreateHold}
                noValidate
                className="bg-light-surface-container rounded-xl border border-light-outline-variant p-6 sm:p-8 shadow-ambient flex flex-col gap-6"
              >
                <SectionHeading
                  eyebrow="Step 3"
                  title="Guest Count, Facilities & Host Details"
                  description={`Enter your celebration details to lock your dates for ${holdDurationMinutes} minutes.`}
                />

                {submitError ? (
                  <div
                    role="alert"
                    className="p-4 rounded-lg bg-status-booked/10 border border-status-booked/30 text-status-booked font-body text-body-md flex items-start gap-2.5"
                  >
                    <AlertCircle
                      className="w-5 h-5 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{submitError}</span>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="booking-start-date"
                      className="font-label text-label-lg text-light-on-surface"
                    >
                      Event Start Date *
                    </label>
                    <input
                      id="booking-start-date"
                      type="date"
                      min={minOnlineBookingDate}
                      max={maxOnlineBookingDate}
                      value={formValues.startDate}
                      aria-invalid={Boolean(fieldErrors.startDate)}
                      onChange={(e) => {
                        const val = e.target.value;
                        const nextEnd =
                          !formValues.endDate || formValues.endDate < val
                            ? val
                            : formValues.endDate;
                        handleCalendarRange(val, nextEnd);
                      }}
                      className="min-h-[44px] px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:outline focus:outline-2 focus:outline-light-primary"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="booking-end-date"
                      className="font-label text-label-lg text-light-on-surface"
                    >
                      Event End Date *
                    </label>
                    <input
                      id="booking-end-date"
                      type="date"
                      min={formValues.startDate || minOnlineBookingDate}
                      max={maxOnlineBookingDate}
                      value={formValues.endDate}
                      aria-invalid={Boolean(fieldErrors.endDate)}
                      onChange={(e) => updateField('endDate', e.target.value)}
                      className="min-h-[44px] px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:outline focus:outline-2 focus:outline-light-primary"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5 sm:col-span-2">
                    <label
                      htmlFor="booking-guests"
                      className="font-label text-label-lg text-light-on-surface"
                    >
                      Expected Number of Guests *
                    </label>
                    <input
                      id="booking-guests"
                      type="number"
                      min="1"
                      max="10000"
                      placeholder="Enter expected guest count"
                      value={formValues.expectedGuests}
                      aria-invalid={Boolean(fieldErrors.expectedGuests)}
                      onChange={(e) =>
                        updateField('expectedGuests', e.target.value)
                      }
                      className="min-h-[44px] px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:outline focus:outline-2 focus:outline-light-primary"
                    />
                    {selectedEvent?.defaultCapacity &&
                    Number(formValues.expectedGuests) >
                      selectedEvent.defaultCapacity ? (
                      <span className="font-body text-label-md text-gold-text">
                        Note: Standard capacity for {selectedEvent.name} is{' '}
                        {selectedEvent.defaultCapacity} guests. Larger gatherings
                        can be coordinated with the owner.
                      </span>
                    ) : null}
                    {fieldErrors.expectedGuests ? (
                      <span
                        role="alert"
                        className="font-body text-body-md text-light-error"
                      >
                        {fieldErrors.expectedGuests}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-col gap-1.5 sm:col-span-2">
                    <label
                      htmlFor="booking-full-name"
                      className="font-label text-label-lg text-light-on-surface"
                    >
                      Full Name *
                    </label>
                    <input
                      id="booking-full-name"
                      type="text"
                      placeholder="Enter host full name"
                      value={formValues.fullName}
                      aria-invalid={Boolean(fieldErrors.fullName)}
                      onChange={(e) => updateField('fullName', e.target.value)}
                      className="min-h-[44px] px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:outline focus:outline-2 focus:outline-light-primary"
                    />
                    {fieldErrors.fullName ? (
                      <span
                        role="alert"
                        className="font-body text-body-md text-light-error"
                      >
                        {fieldErrors.fullName}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="booking-mobile"
                      className="font-label text-label-lg text-light-on-surface"
                    >
                      Mobile Number *
                    </label>
                    <input
                      id="booking-mobile"
                      type="tel"
                      placeholder="10-digit Indian mobile number"
                      value={formValues.mobile}
                      aria-invalid={Boolean(fieldErrors.mobile)}
                      onChange={(e) => updateField('mobile', e.target.value)}
                      className="min-h-[44px] px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:outline focus:outline-2 focus:outline-light-primary"
                    />
                    {fieldErrors.mobile ? (
                      <span
                        role="alert"
                        className="font-body text-body-md text-light-error"
                      >
                        {fieldErrors.mobile}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="booking-email"
                      className="font-label text-label-lg text-light-on-surface"
                    >
                      Email Address *
                    </label>
                    <input
                      id="booking-email"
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
                </div>

                {/* Optional Facility Add-On Selection */}
                {selectableFacilities.length > 0 ? (
                  <div className="flex flex-col gap-3 pt-4 border-t border-light-outline-variant">
                    <span className="font-label text-label-lg text-light-on-surface">
                      Optional Facility &amp; Inventory Add-Ons
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {selectableFacilities.map((fac) => {
                        const key = fac.dbId || fac.id;
                        const checked = Boolean(selectedAmenitiesMap[key]);
                        const canSelect =
                          Boolean(fac.dbId) &&
                          (fac.chargeType === 'included' ||
                            (fac.isChargeConfigured &&
                              fac.additionalChargePaise !== null));

                        return (
                          <div
                            key={key}
                            className={`p-3 rounded-md border transition-colors duration-150 flex flex-col gap-2 ${
                              checked
                                ? 'bg-light-secondary-container/60 border-champagne-gold'
                                : canSelect
                                  ? 'bg-light-surface border-light-outline-variant hover:border-light-primary'
                                  : 'bg-light-surface-container-low border-light-outline-variant/60 opacity-75'
                            }`}
                          >
                            <label
                              className={`flex flex-wrap items-start justify-between gap-2 ${
                                canSelect
                                  ? 'cursor-pointer'
                                  : 'cursor-not-allowed'
                              }`}
                            >
                              <span className="flex items-start gap-2.5 font-label text-label-md text-light-on-surface min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={!canSelect}
                                  onChange={() => toggleAmenity(fac)}
                                  className="w-4 h-4 mt-0.5 shrink-0 accent-royal-navy"
                                />
                                <span className="break-words">{fac.name}</span>
                              </span>
                              <span className="font-mono text-label-sm text-gold-text break-words max-w-full">
                                {formatFacilityChargeBadge(fac)}
                              </span>
                            </label>

                            {checked && fac.chargeType === 'per_unit' ? (
                              <div className="flex items-center justify-between gap-2 pl-6 pt-1 border-t border-champagne-gold/30">
                                <label
                                  htmlFor={`qty-${key}`}
                                  className="font-body text-label-sm text-light-on-surface-variant"
                                >
                                  Quantity
                                  {fac.rawQuantity
                                    ? ` (Max ${fac.rawQuantity})`
                                    : ''}
                                  :
                                </label>
                                <input
                                  id={`qty-${key}`}
                                  type="number"
                                  min="1"
                                  max={fac.rawQuantity || 500}
                                  value={selectedAmenitiesMap[key] || 1}
                                  onChange={(e) =>
                                    updateAmenityQuantity(fac, e.target.value)
                                  }
                                  className="w-20 h-8 px-2 rounded border border-light-outline-variant bg-pure-white font-mono text-label-md text-right"
                                />
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {/* Additional Notes */}
                <div className="grid grid-cols-1 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="booking-requirements"
                      className="font-label text-label-lg text-light-on-surface"
                    >
                      Event Setup &amp; Facility Requirements (Optional)
                    </label>
                    <textarea
                      id="booking-requirements"
                      rows={2}
                      maxLength={1000}
                      placeholder="Mention preferred stage layout, room count, catering kitchen needs, or ritual timings..."
                      value={formValues.additionalRequirements}
                      onChange={(e) =>
                        updateField('additionalRequirements', e.target.value)
                      }
                      className="px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:outline focus:outline-2 focus:outline-light-primary"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="booking-customer-message"
                      className="font-label text-label-lg text-light-on-surface"
                    >
                      Note for Venue Owner (Optional)
                    </label>
                    <textarea
                      id="booking-customer-message"
                      rows={2}
                      maxLength={1000}
                      placeholder="Any special requests or questions for the Virat Palace management..."
                      value={formValues.customerMessage}
                      onChange={(e) =>
                        updateField('customerMessage', e.target.value)
                      }
                      className="px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:outline focus:outline-2 focus:outline-light-primary"
                    />
                  </div>
                </div>

                {/* Policy Consent Checkbox */}
                <div className="flex flex-col gap-1.5 pt-2 border-t border-light-outline-variant">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formValues.policyConsent}
                      onChange={(e) =>
                        updateField('policyConsent', e.target.checked)
                      }
                      className="w-4 h-4 mt-1 accent-royal-navy shrink-0"
                    />
                    <span className="font-body text-body-md text-light-on-surface">
                      I confirm my event details and agree to Virat Palace&apos;s{' '}
                      <Link
                        to="/terms-and-conditions"
                        className="text-light-primary underline font-semibold hover:text-gold-text"
                      >
                        Terms &amp; Conditions
                      </Link>{' '}
                      and{' '}
                      <Link
                        to="/cancellation-refund-policy"
                        className="text-light-primary underline font-semibold hover:text-gold-text"
                      >
                        Cancellation &amp; Refund Policy
                      </Link>
                      . *
                    </span>
                  </label>
                  {fieldErrors.policyConsent ? (
                    <span
                      role="alert"
                      className="font-body text-body-md text-light-error"
                    >
                      {fieldErrors.policyConsent}
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    icon={Lock}
                    disabled={!canSubmitHold}
                  >
                    {submitting
                      ? 'Reserving Dates...'
                      : `Reserve ${holdDurationMinutes}-Minute Date Hold`}
                  </Button>
                  <Button to="/schedule-meeting" variant="tertiary" size="lg">
                    Request Custom Quotation
                  </Button>
                </div>
              </form>
            </div>

            {/* Right Column: Sticky Live Booking & Authoritative Price Breakdown */}
            <aside className="lg:col-span-5 lg:sticky lg:top-28 bg-light-surface-container rounded-xl border border-light-outline-variant p-6 sm:p-8 shadow-ambient flex flex-col gap-5">
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-light-outline-variant">
                <div className="flex items-center gap-2.5">
                  <ReceiptText
                    className="w-6 h-6 text-gold-text"
                    aria-hidden="true"
                  />
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    Booking Summary
                  </h2>
                </div>
                <Badge variant={dbConnected ? 'available' : 'neutral'}>
                  {dbConnected ? 'Live Availability' : 'Offline Mode'}
                </Badge>
              </div>

              <div className="flex flex-col gap-3 font-body text-body-md">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-light-on-surface-variant">
                    Event Category
                  </span>
                  <span className="font-label text-label-lg text-light-on-surface">
                    {selectedEvent?.name || '—'}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <span className="text-light-on-surface-variant">
                    Selected Dates
                  </span>
                  <span className="font-label text-label-lg text-light-on-surface text-right">
                    {formValues.startDate
                      ? formValues.endDate &&
                        formValues.endDate !== formValues.startDate
                        ? `${formatDisplayDate(
                            formValues.startDate
                          )} – ${formatDisplayDate(formValues.endDate)}`
                        : formatDisplayDate(formValues.startDate)
                      : 'Select on calendar'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-light-on-surface-variant">Duration</span>
                  <span className="font-mono text-mono-md text-light-on-surface">
                    {durationDays
                      ? `${durationDays} ${durationDays === 1 ? 'Day' : 'Days'}`
                      : '—'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-light-on-surface-variant">
                    Expected Guests
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface inline-flex items-center gap-1.5">
                    <Users
                      className="w-4 h-4 text-gold-text"
                      aria-hidden="true"
                    />
                    {formValues.expectedGuests
                      ? `${formValues.expectedGuests} Guests`
                      : 'Not entered'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-light-on-surface-variant">
                    Date Status
                  </span>
                  <span className="font-mono text-mono-md text-right">
                    {availabilityCheck.loading ? (
                      <span className="text-light-on-surface-variant">
                        Checking...
                      </span>
                    ) : availabilityCheck.checked ? (
                      availabilityCheck.available ? (
                        <span className="text-status-available font-semibold">
                          Available
                        </span>
                      ) : (
                        <span className="text-status-booked font-semibold">
                          Unavailable
                        </span>
                      )
                    ) : (
                      <span className="text-light-on-surface-variant">
                        Select dates
                      </span>
                    )}
                  </span>
                </div>

                {/* Authoritative Price Breakdown Section */}
                <div className="pt-4 mt-1 border-t border-light-outline-variant flex flex-col gap-3">
                  <span className="font-label text-label-sm text-gold-text uppercase tracking-wider">
                    Authoritative Price Breakdown (INR)
                  </span>

                  {!selectedEvent?.isPriceConfigured ||
                  pricingState.notConfiguredMessage ? (
                    <div
                      role="status"
                      className="p-4 rounded-lg bg-light-secondary-container/70 border border-champagne-gold space-y-2"
                    >
                      <p className="font-label text-label-lg text-royal-navy">
                        Pricing To Be Configured By Owner
                      </p>
                      <p className="text-body-md text-light-on-surface">
                        {pricingState.notConfiguredMessage ||
                          `Official rates for "${selectedEvent?.name}" have not been published yet. Virat Palace never displays estimated or placeholder prices.`}
                      </p>
                      <p className="text-label-md text-light-on-surface-variant">
                        Schedule a personal consultation with the owner for an
                        accurate celebration quotation.
                      </p>
                    </div>
                  ) : pricingState.loading ? (
                    <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant text-center text-light-on-surface-variant">
                      Calculating official venue quotation...
                    </div>
                  ) : pricingState.error ? (
                    <div
                      role="alert"
                      className="p-3.5 rounded-lg bg-status-booked/10 border border-status-booked/30 text-status-booked text-label-md"
                    >
                      {pricingState.error}
                    </div>
                  ) : pricingState.breakdown ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-light-on-surface-variant">
                          Base Venue Subtotal ({pricingState.breakdown.totalDays}d)
                        </span>
                        <span className="font-mono text-mono-md text-light-on-surface">
                          {formatPaiseToInr(
                            pricingState.breakdown.baseSubtotalPaise
                          )}
                        </span>
                      </div>

                      {/* Toggleable Daily Breakdown */}
                      {pricingState.breakdown.dailyBreakdown?.length > 0 ? (
                        <div className="rounded-lg bg-light-surface border border-light-outline-variant overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setShowDailyBreakdown((s) => !s)}
                            className="w-full px-3.5 py-2 flex items-center justify-between font-label text-label-sm text-royal-navy hover:bg-light-surface-container-low cursor-pointer"
                          >
                            <span>View Day-by-Day Rate Schedule</span>
                            {showDailyBreakdown ? (
                              <ChevronUp className="w-4 h-4" aria-hidden="true" />
                            ) : (
                              <ChevronDown
                                className="w-4 h-4"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                          {showDailyBreakdown ? (
                            <div className="px-3.5 pb-3 pt-1 border-t border-light-outline-variant space-y-2 text-label-md">
                              {pricingState.breakdown.dailyBreakdown.map((d) => (
                                <div
                                  key={d.date}
                                  className="flex flex-col gap-0.5 border-b border-light-outline-variant/40 last:border-b-0 pb-1.5 last:pb-0"
                                >
                                  <div className="flex justify-between font-medium text-light-on-surface">
                                    <span>{formatDisplayDate(d.date)}</span>
                                    <span className="font-mono">
                                      {formatPaiseToInr(d.dayTotalPaise)}
                                    </span>
                                  </div>
                                  {d.appliedRules?.map((r, idx) => (
                                    <div
                                      key={`${d.date}-rule-${idx}`}
                                      className="flex justify-between text-label-sm text-light-on-surface-variant"
                                    >
                                      <span>{r.name}</span>
                                      <span className="font-mono">
                                        {r.adjustmentPaise >= 0 ? '+' : '-'}{' '}
                                        {formatPaiseToInr(
                                          Math.abs(r.adjustmentPaise)
                                        )}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ) : null}

                      {/* Itemized Selected Amenities */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-light-on-surface-variant">
                          Additional Facilities (
                          {pricingState.breakdown.selectedAmenities?.length || 0})
                        </span>
                        <span className="font-mono text-mono-md text-light-on-surface">
                          {formatPaiseToInr(
                            pricingState.breakdown.amenitiesTotalPaise
                          )}
                        </span>
                      </div>

                      {pricingState.breakdown.selectedAmenities?.length > 0 ? (
                        <div className="pl-3 border-l-2 border-champagne-gold/60 space-y-1 text-label-md text-light-on-surface-variant">
                          {pricingState.breakdown.selectedAmenities.map((am) => (
                            <div
                              key={am.amenityId}
                              className="flex justify-between gap-2"
                            >
                              <span>
                                {am.nameSnapshot}
                                {am.chargeType === 'per_unit'
                                  ? ` × ${am.quantity}`
                                  : ''}
                              </span>
                              <span className="font-mono">
                                {am.subtotalPaise === 0
                                  ? 'Included'
                                  : formatPaiseToInr(am.subtotalPaise)}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : null}

                      {pricingState.breakdown.discountAmountPaise > 0 ? (
                        <div className="flex items-center justify-between gap-2 text-status-available">
                          <span>Automatic Multi-Day / Seasonal Discount</span>
                          <span className="font-mono text-mono-md">
                            -{' '}
                            {formatPaiseToInr(
                              pricingState.breakdown.discountAmountPaise
                            )}
                          </span>
                        </div>
                      ) : null}

                      {pricingState.breakdown.taxAmountPaise > 0 ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-light-on-surface-variant">
                            Applicable GST / Taxes
                          </span>
                          <span className="font-mono text-mono-md text-light-on-surface">
                            {formatPaiseToInr(
                              pricingState.breakdown.taxAmountPaise
                            )}
                          </span>
                        </div>
                      ) : null}

                      <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex flex-col gap-2 mt-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-label text-label-lg text-light-on-surface">
                            Total Quotation
                          </span>
                          <span className="font-mono text-title-md text-light-primary font-bold">
                            {formatPaiseToInr(
                              pricingState.breakdown.totalAmountPaise
                            )}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-light-on-surface-variant">
                            Advance Deposit
                          </span>
                          <span className="font-mono text-mono-md text-gold-text font-semibold">
                            {pricingState.breakdown.isAdvanceConfigured
                              ? formatPaiseToInr(
                                  pricingState.breakdown.advanceAmountPaise
                                )
                              : CONFIG_PENDING}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-light-on-surface-variant">
                            Remaining Balance
                          </span>
                          <span className="font-mono text-mono-md text-light-on-surface">
                            {pricingState.breakdown.isAdvanceConfigured
                              ? formatPaiseToInr(
                                  pricingState.breakdown.remainingBalancePaise
                                )
                              : CONFIG_PENDING}
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant text-label-md text-light-on-surface-variant">
                      Select your celebration start and end dates on the
                      calendar to calculate an instant venue quotation.
                    </div>
                  )}
                </div>
              </div>

              <Button
                to="/schedule-meeting"
                variant="secondary"
                size="md"
                className="w-full"
              >
                Schedule Owner Consultation
              </Button>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
