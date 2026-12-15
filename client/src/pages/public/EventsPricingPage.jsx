import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Calendar,
  CheckCircle2,
  FileText,
  ReceiptText,
  Sparkles,
} from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import { CONFIG_PENDING } from '../../config/venueInfo';
import { PRICING_DIMENSIONS } from '../../config/publicCatalog';
import { useVenueData } from '../../context/VenueDataContext';
import { calculatePublicEventPricing } from '../../services/publicService';
import { formatPaiseToInr } from '../../utils/formatCurrency';
import { getTodayIsoLocal } from '../../utils/formatDate';
import PageHero from '../../components/common/PageHero';
import SectionHeading from '../../components/common/SectionHeading';
import FeatureCard from '../../components/common/FeatureCard';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import CtaBanner from '../../components/common/CtaBanner';

export default function EventsPricingPage() {
  useDocumentMeta({
    title: 'Events & Pricing',
    description:
      'Explore all 8 celebration categories hosted at Virat Palace in Shikohabad and review our transparent dynamic pricing structure.',
  });

  const { events, facilities, dbConnected } = useVenueData();
  const selectableAddons = useMemo(
    () =>
      facilities.filter(
        (item) =>
          item.selectableAddon && item.availabilityStatus !== 'unavailable'
      ),
    [facilities]
  );

  const [selectedEventId, setSelectedEventId] = useState(events[0]?.id || '');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [expectedGuests, setExpectedGuests] = useState('');
  const [selectedAddonIds, setSelectedAddonIds] = useState([]);
  const [liveEstimate, setLiveEstimate] = useState({
    loading: false,
    breakdown: null,
    error: '',
  });

  useEffect(() => {
    if (!events.some((evt) => evt.id === selectedEventId) && events[0]) {
      setSelectedEventId(events[0].id);
    }
  }, [events, selectedEventId]);

  const activeEvent = useMemo(
    () => events.find((evt) => evt.id === selectedEventId) || events[0],
    [events, selectedEventId]
  );

  const dateComputation = useMemo(() => {
    if (!startDate) return { valid: true, days: null, message: 'Select dates to preview duration' };
    if (!endDate) return { valid: true, days: 1, message: '1 Day (single-day celebration)' };

    const start = new Date(`${startDate}T00:00:00`);
    const end = new Date(`${endDate}T00:00:00`);
    const diffMs = end.getTime() - start.getTime();
    if (diffMs < 0) {
      return {
        valid: false,
        days: null,
        message: 'End date must be on or after the start date.',
      };
    }
    const totalDays = Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
    return {
      valid: true,
      days: totalDays,
      message: `${totalDays} ${totalDays === 1 ? 'Day' : 'Days'} selected`,
    };
  }, [startDate, endDate]);

  const toggleAddon = (id) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectEventForPreview = (eventId) => {
    setSelectedEventId(eventId);
    const estimatorEl = document.getElementById('price-estimator');
    if (estimatorEl) {
      estimatorEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const todayIso = useMemo(() => getTodayIsoLocal(), []);

  useEffect(() => {
    const resolvedEnd = endDate || startDate;
    if (
      !dbConnected ||
      !activeEvent?.dbId ||
      !activeEvent?.isPriceConfigured ||
      !startDate ||
      !dateComputation.valid
    ) {
      setLiveEstimate({ loading: false, breakdown: null, error: '' });
      return undefined;
    }

    let cancelled = false;
    setLiveEstimate((prev) => ({ ...prev, loading: true, error: '' }));

    const selectedAmenities = selectedAddonIds
      .map((id) => selectableAddons.find((a) => a.id === id))
      .filter((a) => a?.dbId && (a.chargeType === 'included' || a.isChargeConfigured))
      .map((a) => ({ amenityId: a.dbId, quantity: 1 }));

    calculatePublicEventPricing({
      eventId: activeEvent.dbId,
      startDate,
      endDate: resolvedEnd,
      selectedAmenities,
    })
      .then((breakdown) => {
        if (!cancelled) {
          setLiveEstimate({ loading: false, breakdown, error: '' });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLiveEstimate({
            loading: false,
            breakdown: null,
            error: err?.message || '',
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    dbConnected,
    activeEvent?.dbId,
    activeEvent?.isPriceConfigured,
    startDate,
    endDate,
    dateComputation.valid,
    selectedAddonIds,
    selectableAddons,
  ]);

  return (
    <>
      <PageHero
        breadcrumbLabel="Events & Pricing"
        eyebrow="Celebrations & Rate Structure"
        title="Tailored for Every Family Milestone"
        description="Explore all eight celebration categories hosted at Virat Palace and see how rates, seasonal dates, and optional facilities are structured transparently."
        actions={
          <>
            <Button
              href="#price-estimator"
              variant="secondary"
              size="lg"
              icon={Calculator}
            >
              Open Price Structure Preview
            </Button>
            <Button
              to="/booking"
              variant="outline-light"
              size="lg"
              icon={Calendar}
            >
              Check Availability Calendar
            </Button>
          </>
        }
      />

      {/* 1. All 8 Event Categories Showcase */}
      <section className="py-16 lg:py-24 bg-light-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <SectionHeading
            align="center"
            eyebrow="Celebrations We Host"
            title="Eight Dedicated Event Categories"
            description="All commercial rates are configured directly by the venue owner—no arbitrary or hidden charges are ever displayed."
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
            {events.map((event) => (
              <article
                key={event.id}
                className="bg-light-surface-container rounded-lg border border-light-outline-variant overflow-hidden shadow-ambient flex flex-col justify-between h-full"
              >
                <div>
                  <div className="aspect-[16/9] w-full overflow-hidden bg-light-surface-container-high relative">
                    <img
                      src={event.imageSrc}
                      alt={event.imageAlt}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-3 left-3">
                      <Badge variant="gold">{event.eyebrow}</Badge>
                    </div>
                  </div>

                  <div className="p-6 flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                      <h3 className="font-title text-title-lg text-light-on-surface">
                        {event.name}
                      </h3>
                      <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                        {event.description}
                      </p>
                    </div>

                    <ul className="flex flex-col gap-2 pt-1">
                      {event.highlights.map((highlight) => (
                        <li
                          key={highlight}
                          className="flex items-start gap-2.5 font-body text-body-md text-light-on-surface"
                        >
                          <CheckCircle2
                            className="w-4 h-4 text-gold-text shrink-0 mt-1"
                            aria-hidden="true"
                          />
                          <span>{highlight}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-3 flex-wrap">
                      <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                        Base Venue Rate
                      </span>
                      <span className="font-mono text-mono-md text-gold-text italic">
                        {event.basePrice ?? CONFIG_PENDING}
                      </span>
                    </div>
                  </div>
                </div>

                <footer className="px-6 pb-6 pt-4 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
                  <Button
                    to={`/booking?event=${event.slug}`}
                    variant="primary"
                    size="sm"
                    icon={Calendar}
                  >
                    Book Dates
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={Calculator}
                    onClick={() => handleSelectEventForPreview(event.id)}
                  >
                    Preview Breakdown
                  </Button>
                </footer>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 2. How Dynamic Pricing Works (Royal Navy Band) */}
      <section className="py-16 lg:py-24 bg-light-primary text-light-on-primary">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-12">
          <SectionHeading
            theme="dark"
            eyebrow="Pricing Transparency"
            title="How Virat Palace Calculates Event Quotations"
            description="Every booking follows a clear, itemized calculation managed by the owner through the Pricing Dashboard."
          />

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {PRICING_DIMENSIONS.map((dim) => (
              <FeatureCard
                key={dim.title}
                variant="promise"
                icon={Sparkles}
                title={dim.title}
                description={dim.description}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 3. Interactive Pricing Structure & Quote Preview Widget (Frontend UI Only) */}
      <section
        id="price-estimator"
        className="py-16 lg:py-24 bg-light-surface-container-low border-t border-light-outline-variant"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <SectionHeading
            eyebrow="Interactive Breakdown Preview"
            title="Plan Your Celebration Scope"
            description="Select your celebration type, preferred dates, and optional facilities to inspect how your price breakdown will be itemized."
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Selection Controls */}
            <div className="lg:col-span-7 bg-light-surface-container rounded-xl border border-light-outline-variant p-6 sm:p-8 shadow-ambient flex flex-col gap-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="flex flex-col gap-2 sm:col-span-2">
                  <label
                    htmlFor="estimator-event"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    Celebration Type
                  </label>
                  <select
                    id="estimator-event"
                    value={selectedEventId}
                    onChange={(e) => setSelectedEventId(e.target.value)}
                    className="min-h-[44px] px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:outline focus:outline-2 focus:outline-light-primary"
                  >
                    {events.map((evt) => (
                      <option key={evt.id} value={evt.id}>
                        {evt.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="estimator-start-date"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    Event Start Date
                  </label>
                  <input
                    id="estimator-start-date"
                    type="date"
                    min={todayIso}
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (!endDate || endDate < e.target.value) {
                        setEndDate(e.target.value);
                      }
                    }}
                    className="min-h-[44px] px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:outline focus:outline-2 focus:outline-light-primary"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="estimator-end-date"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    Event End Date
                  </label>
                  <input
                    id="estimator-end-date"
                    type="date"
                    min={startDate || todayIso}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="min-h-[44px] px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md focus:outline focus:outline-2 focus:outline-light-primary"
                  />
                </div>

                <div className="flex flex-col gap-2 sm:col-span-2">
                  <label
                    htmlFor="estimator-guests"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    Expected Number of Guests (Optional)
                  </label>
                  <input
                    id="estimator-guests"
                    type="number"
                    min="1"
                    placeholder="Enter estimated guest count"
                    value={expectedGuests}
                    onChange={(e) => setExpectedGuests(e.target.value)}
                    className="min-h-[44px] px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:outline focus:outline-2 focus:outline-light-primary"
                  />
                </div>
              </div>

              {!dateComputation.valid ? (
                <p
                  role="alert"
                  className="font-body text-body-md text-light-error"
                >
                  {dateComputation.message}
                </p>
              ) : null}

              {/* Optional Facility Add-ons */}
              <div className="flex flex-col gap-3 pt-4 border-t border-light-outline-variant">
                <span className="font-label text-label-lg text-light-on-surface">
                  Optional Facility &amp; Inventory Requirements
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectableAddons.map((addon) => {
                    const checked = selectedAddonIds.includes(addon.id);
                    return (
                      <label
                        key={addon.id}
                        className={`flex items-start gap-3 p-3 rounded-md border cursor-pointer transition-colors duration-150 ${
                          checked
                            ? 'bg-light-secondary-container/50 border-champagne-gold'
                            : 'bg-light-surface border-light-outline-variant hover:border-light-primary'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAddon(addon.id)}
                          className="mt-1 w-4 h-4 accent-royal-navy"
                        />
                        <div className="flex flex-col">
                          <span className="font-label text-label-lg text-light-on-surface">
                            {addon.name || addon.category}
                          </span>
                          <span className="font-mono text-mono-md text-gold-text italic">
                            {addon.additionalCharge || CONFIG_PENDING}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right: Itemized Price Breakdown Card */}
            <div className="lg:col-span-5 bg-light-surface-container rounded-xl border border-light-outline-variant p-6 sm:p-8 shadow-ambient flex flex-col gap-5">
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-light-outline-variant">
                <div className="flex items-center gap-2.5">
                  <ReceiptText
                    className="w-6 h-6 text-gold-text"
                    aria-hidden="true"
                  />
                  <h3 className="font-title text-title-lg text-light-on-surface">
                    Price Breakdown Summary
                  </h3>
                </div>
                <Badge variant="gold">{activeEvent.name}</Badge>
              </div>

              <div className="flex flex-col gap-3 font-body text-body-md">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-light-on-surface-variant">
                    Selected Duration
                  </span>
                  <span className="font-label text-label-lg text-light-on-surface">
                    {dateComputation.valid && dateComputation.days
                      ? `${dateComputation.days} ${
                          dateComputation.days === 1 ? 'Day' : 'Days'
                        }`
                      : 'Dates not selected'}
                  </span>
                </div>

                {expectedGuests ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-light-on-surface-variant">
                      Expected Guests
                    </span>
                    <span className="font-mono text-mono-md text-light-on-surface">
                      {expectedGuests} Guests
                    </span>
                  </div>
                ) : null}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-light-outline-variant/70">
                  <span className="text-light-on-surface-variant">
                    Base Event Price
                  </span>
                  <span className="font-mono text-mono-md text-gold-text">
                    {liveEstimate.breakdown
                      ? formatPaiseToInr(liveEstimate.breakdown.baseSubtotalPaise)
                      : activeEvent?.isPriceConfigured && activeEvent?.basePrice
                        ? `${activeEvent.basePrice} / day`
                        : CONFIG_PENDING}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-light-on-surface-variant">
                    Additional Charges ({selectedAddonIds.length} selected)
                  </span>
                  <span className="font-mono text-mono-md text-gold-text">
                    {liveEstimate.breakdown
                      ? formatPaiseToInr(liveEstimate.breakdown.amenitiesTotalPaise)
                      : activeEvent?.isPriceConfigured
                        ? 'Select dates'
                        : CONFIG_PENDING}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-light-on-surface-variant">Discount</span>
                  <span className="font-mono text-mono-md text-gold-text">
                    {liveEstimate.breakdown
                      ? `- ${formatPaiseToInr(liveEstimate.breakdown.discountAmountPaise)}`
                      : activeEvent?.isPriceConfigured
                        ? '—'
                        : CONFIG_PENDING}
                  </span>
                </div>

                {liveEstimate.error ? (
                  <p role="alert" className="text-label-md text-status-booked">
                    {liveEstimate.error}
                  </p>
                ) : null}

                <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex flex-col gap-2.5 my-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-lg text-light-on-surface">
                      Total Amount
                    </span>
                    <span className="font-mono text-mono-md text-light-primary font-bold">
                      {liveEstimate.loading
                        ? 'Calculating...'
                        : liveEstimate.breakdown
                          ? formatPaiseToInr(liveEstimate.breakdown.totalAmountPaise)
                          : activeEvent?.isPriceConfigured
                            ? 'Select dates'
                            : CONFIG_PENDING}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-light-on-surface-variant">
                      Advance Booking Payable
                    </span>
                    <span className="font-mono text-mono-md text-gold-text">
                      {liveEstimate.breakdown
                        ? liveEstimate.breakdown.isAdvanceConfigured
                          ? formatPaiseToInr(liveEstimate.breakdown.advanceAmountPaise)
                          : CONFIG_PENDING
                        : CONFIG_PENDING}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-light-on-surface-variant">
                      Remaining Balance
                    </span>
                    <span className="font-mono text-mono-md text-gold-text">
                      {liveEstimate.breakdown
                        ? liveEstimate.breakdown.isAdvanceConfigured
                          ? formatPaiseToInr(liveEstimate.breakdown.remainingBalancePaise)
                          : CONFIG_PENDING
                        : CONFIG_PENDING}
                    </span>
                  </div>
                </div>
              </div>

              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                Official INR rates calculate automatically once configured by the
                owner. For multi-day weddings or custom packages, schedule a
                direct consultation.
              </p>

              <div className="flex flex-col sm:flex-row lg:flex-col gap-3 pt-1">
                <Button
                  to={`/booking?event=${activeEvent.slug}`}
                  variant="primary"
                  size="md"
                  iconRight={ArrowRight}
                  className="w-full"
                >
                  Continue to Availability Calendar
                </Button>
                <Button
                  to="/schedule-meeting"
                  variant="tertiary"
                  size="md"
                  icon={FileText}
                  className="w-full"
                >
                  Request Custom Quotation
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <CtaBanner />
    </>
  );
}
