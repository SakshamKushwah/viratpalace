import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  FileText,
  MapPin,
  Save,
  SlidersHorizontal,
  UserCircle,
} from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import { useVenueData } from '../../context/VenueDataContext';
import {
  fetchAdminSettings,
  updateAdminSettings,
} from '../../services/adminService';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import ImageUploadField from '../../components/admin/ImageUploadField';

const TABS = [
  { id: 'contact', label: 'Business & Contact', icon: Building2 },
  { id: 'address', label: 'Address & Map', icon: MapPin },
  { id: 'profile', label: 'Owner & Capacities', icon: UserCircle },
  { id: 'booking', label: 'Booking Rules & Legal', icon: SlidersHorizontal },
];

function ConfigStatusTag({ configured }) {
  return configured ? (
    <Badge variant="available">Configured</Badge>
  ) : (
    <Badge variant="gold">To be configured by owner</Badge>
  );
}

function emptyToNull(val) {
  const trimmed = (val ?? '').trim();
  return trimmed ? trimmed : null;
}

function validateOptionalHttpUrl(val, label) {
  const trimmed = (val ?? '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
      !parsed.hostname
    ) {
      return `${label} must be a valid http:// or https:// URL.`;
    }
    return '';
  } catch {
    return `${label} must be a valid http:// or https:// URL.`;
  }
}

export default function WebsiteSettingsAdminPage() {
  useDocumentMeta({ title: 'Website Settings' });
  const { refreshVenueData } = useVenueData();

  const [activeTab, setActiveTab] = useState('contact');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Form state mapped cleanly to Setting model without inventing fake defaults
  const [form, setForm] = useState({
    venueName: 'Virat Palace',
    tagline: '',
    phone: '',
    whatsapp: '',
    email: '',
    visitingHours: '',
    meetingTimeSlotsText: '',
    instagram: '',
    facebook: '',
    youtube: '',
    locality: 'Yaduvansh Nagar',
    city: 'Shikohabad',
    state: 'Uttar Pradesh',
    country: 'India',
    streetLandmark: '',
    pinCode: '',
    googleMapsLink: '',
    googleMapsEmbedUrl: '',
    ownerName: '',
    ownerDesignation: 'Owner, Virat Palace',
    ownerBio: '',
    ownerPhotoUrl: '',
    ownerPhotoPublicId: null,
    aboutStory: '',
    hallCapacity: '',
    lawnCapacity: '',
    totalArea: '',
    totalRooms: '',
    parkingCapacity: '',
    advancePaymentType: 'percentage',
    advancePercentage: '',
    advanceFixedAmountInr: '',
    isAdvanceConfigured: false,
    taxPercentage: '0',
    bookingHoldMinutes: '15',
    minBookingNoticeDays: '10',
    maxBookingAdvanceMonths: '18',
    maxDaysPerBooking: '10',
    privacyPolicyContent: '',
    termsContent: '',
    cancellationContent: '',
  });

  const hydrateForm = useCallback((s) => {
    if (!s) return;
    setForm({
      venueName: s.venueName || 'Virat Palace',
      tagline: s.tagline || '',
      phone: s.contact?.phone || '',
      whatsapp: s.contact?.whatsapp || '',
      email: s.contact?.email || '',
      visitingHours: s.contact?.visitingHours || '',
      meetingTimeSlotsText: Array.isArray(s.contact?.meetingTimeSlots)
        ? s.contact.meetingTimeSlots.join('\n')
        : '',
      instagram: s.socialLinks?.instagram || '',
      facebook: s.socialLinks?.facebook || '',
      youtube: s.socialLinks?.youtube || '',
      locality: s.address?.locality || 'Yaduvansh Nagar',
      city: s.address?.city || 'Shikohabad',
      state: s.address?.state || 'Uttar Pradesh',
      country: s.address?.country || 'India',
      streetLandmark: s.address?.streetLandmark || '',
      pinCode: s.address?.pinCode || '',
      googleMapsLink: s.address?.googleMapsLink || '',
      googleMapsEmbedUrl: s.address?.googleMapsEmbedUrl || '',
      ownerName: s.ownerPublicProfile?.name || '',
      ownerDesignation:
        s.ownerPublicProfile?.designation || 'Owner, Virat Palace',
      ownerBio: s.ownerPublicProfile?.bio || '',
      ownerPhotoUrl: s.ownerPublicProfile?.photoUrl || '',
      ownerPhotoPublicId: s.ownerPublicProfile?.photoPublicId || null,
      aboutStory: s.venueSpecs?.aboutStory || '',
      hallCapacity: s.venueSpecs?.hallCapacity || '',
      lawnCapacity: s.venueSpecs?.lawnCapacity || '',
      totalArea: s.venueSpecs?.totalArea || '',
      totalRooms: s.venueSpecs?.totalRooms || '',
      parkingCapacity: s.venueSpecs?.parkingCapacity || '',
      advancePaymentType: s.bookingConfig?.advancePaymentType || 'percentage',
      advancePercentage:
        s.bookingConfig?.advancePercentage !== null &&
        s.bookingConfig?.advancePercentage !== undefined
          ? String(s.bookingConfig.advancePercentage)
          : '',
      advanceFixedAmountInr:
        s.bookingConfig?.advanceFixedAmountPaise !== null &&
        s.bookingConfig?.advanceFixedAmountPaise !== undefined
          ? String(s.bookingConfig.advanceFixedAmountPaise / 100)
          : '',
      isAdvanceConfigured: Boolean(s.bookingConfig?.isAdvanceConfigured),
      taxPercentage: String(s.bookingConfig?.taxPercentage ?? 0),
      bookingHoldMinutes: String(s.bookingConfig?.bookingHoldMinutes ?? 15),
      minBookingNoticeDays: String(s.bookingConfig?.minBookingNoticeDays ?? 10),
      maxBookingAdvanceMonths: String(
        s.bookingConfig?.maxBookingAdvanceMonths ?? 18
      ),
      maxDaysPerBooking: String(s.bookingConfig?.maxDaysPerBooking ?? 10),
      privacyPolicyContent: s.legalPolicies?.privacyPolicy?.content || '',
      termsContent: s.legalPolicies?.termsAndConditions?.content || '',
      cancellationContent: s.legalPolicies?.cancellationPolicy?.content || '',
    });
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const s = await fetchAdminSettings();
      hydrateForm(s);
    } catch (err) {
      setError(err?.message || 'Unable to load venue settings.');
    } finally {
      setLoading(false);
    }
  }, [hydrateForm]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');

    if (!form.venueName.trim() || form.venueName.trim().length < 2) {
      setError('Venue name must be at least 2 characters.');
      return;
    }

    const slots = [
      ...new Set(
        form.meetingTimeSlotsText
          .split(/\r?\n|,/)
          .map((item) => item.trim())
          .filter(Boolean)
      ),
    ];

    const emailTrimmed = form.email.trim();
    if (emailTrimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      setError('Please enter a valid Public Enquiry Email address.');
      return;
    }

    const urlChecks = [
      validateOptionalHttpUrl(form.instagram, 'Instagram URL'),
      validateOptionalHttpUrl(form.facebook, 'Facebook URL'),
      validateOptionalHttpUrl(form.youtube, 'YouTube URL'),
      validateOptionalHttpUrl(
        form.googleMapsLink,
        'Google Maps Direct Directions Link'
      ),
      validateOptionalHttpUrl(
        form.googleMapsEmbedUrl,
        'Google Maps Embed Iframe URL'
      ),
    ];
    const firstUrlErr = urlChecks.find(Boolean);
    if (firstUrlErr) {
      setError(firstUrlErr);
      return;
    }

    const parsedNoticeDays = parseInt(form.minBookingNoticeDays, 10);
    const safeMinNoticeDays = Number.isNaN(parsedNoticeDays)
      ? 10
      : Math.min(365, Math.max(0, parsedNoticeDays));

    let advancePercentage = null;
    let advanceFixedAmountPaise = null;

    if (form.advancePercentage.trim() !== '') {
      const pct = Number(form.advancePercentage);
      if (Number.isNaN(pct) || pct < 0 || pct > 100) {
        setError('Advance percentage must be between 0 and 100.');
        return;
      }
      advancePercentage = pct;
    }

    if (form.advanceFixedAmountInr.trim() !== '') {
      const inr = Number(form.advanceFixedAmountInr);
      if (Number.isNaN(inr) || inr < 0) {
        setError('Fixed advance amount (INR) must be 0 or greater.');
        return;
      }
      advanceFixedAmountPaise = Math.round(inr * 100);
    }

    if (form.isAdvanceConfigured) {
      if (
        form.advancePaymentType === 'percentage' &&
        advancePercentage === null
      ) {
        setError(
          'Please enter an advance percentage before marking advance payment as configured.'
        );
        return;
      }
      if (
        form.advancePaymentType === 'fixed' &&
        advanceFixedAmountPaise === null
      ) {
        setError(
          'Please enter a fixed advance amount (INR) before marking advance payment as configured.'
        );
        return;
      }
    }

    const payload = {
      venueName: form.venueName.trim(),
      tagline: form.tagline.trim(),
      contact: {
        phone: emptyToNull(form.phone),
        whatsapp: emptyToNull(form.whatsapp),
        email: emptyToNull(form.email),
        visitingHours: emptyToNull(form.visitingHours),
        meetingTimeSlots: slots,
      },
      socialLinks: {
        instagram: emptyToNull(form.instagram),
        facebook: emptyToNull(form.facebook),
        youtube: emptyToNull(form.youtube),
      },
      address: {
        locality: form.locality.trim() || 'Yaduvansh Nagar',
        city: form.city.trim() || 'Shikohabad',
        state: form.state.trim() || 'Uttar Pradesh',
        country: form.country.trim() || 'India',
        streetLandmark: emptyToNull(form.streetLandmark),
        pinCode: emptyToNull(form.pinCode),
        googleMapsLink: emptyToNull(form.googleMapsLink),
        googleMapsEmbedUrl: emptyToNull(form.googleMapsEmbedUrl),
      },
      ownerPublicProfile: {
        name: emptyToNull(form.ownerName),
        designation: form.ownerDesignation.trim() || 'Owner, Virat Palace',
        bio: emptyToNull(form.ownerBio),
        photoUrl: emptyToNull(form.ownerPhotoUrl),
        photoPublicId: emptyToNull(form.ownerPhotoUrl)
          ? form.ownerPhotoPublicId || null
          : null,
      },
      venueSpecs: {
        aboutStory: emptyToNull(form.aboutStory),
        hallCapacity: emptyToNull(form.hallCapacity),
        lawnCapacity: emptyToNull(form.lawnCapacity),
        totalArea: emptyToNull(form.totalArea),
        totalRooms: emptyToNull(form.totalRooms),
        parkingCapacity: emptyToNull(form.parkingCapacity),
      },
      bookingConfig: {
        advancePaymentType: form.advancePaymentType,
        advancePercentage,
        advanceFixedAmountPaise,
        isAdvanceConfigured: Boolean(form.isAdvanceConfigured),
        taxPercentage: Number(form.taxPercentage) || 0,
        bookingHoldMinutes: Math.min(
          60,
          Math.max(5, parseInt(form.bookingHoldMinutes, 10) || 15)
        ),
        minBookingNoticeDays: safeMinNoticeDays,
        maxBookingAdvanceMonths: Math.min(
          36,
          Math.max(1, parseInt(form.maxBookingAdvanceMonths, 10) || 18)
        ),
        maxDaysPerBooking: Math.min(
          30,
          Math.max(1, parseInt(form.maxDaysPerBooking, 10) || 10)
        ),
      },
      legalPolicies: {
        privacyPolicy: { content: emptyToNull(form.privacyPolicyContent) },
        termsAndConditions: { content: emptyToNull(form.termsContent) },
        cancellationPolicy: { content: emptyToNull(form.cancellationContent) },
      },
    };

    setSaving(true);
    try {
      const updated = await updateAdminSettings(payload);
      hydrateForm(updated);
      if (typeof refreshVenueData === 'function') {
        await refreshVenueData();
      }
      setFeedback('Website and venue configuration saved successfully.');
    } catch (err) {
      setError(err?.message || 'Unable to save website settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 bg-light-surface-container rounded-xl border border-light-outline-variant text-center font-body text-body-md text-light-on-surface-variant">
        Loading website configuration...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} noValidate className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-label text-label-md uppercase tracking-[0.18em] text-gold-text mb-1">
            Public Website &amp; Venue Details
          </p>
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Website Settings
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Configure verified contact details, venue specifications, owner profile, and booking policies shown across Virat Palace.
          </p>
        </div>

        <Button type="submit" variant="primary" disabled={saving}>
          <Save className="w-4 h-4 mr-2" aria-hidden="true" />
          {saving ? 'Saving Changes...' : 'Save All Settings'}
        </Button>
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

      {/* Section Tabs */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="flex flex-wrap gap-2 bg-light-surface-container p-2 rounded-xl border border-light-outline-variant"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 rounded-lg font-label text-label-md inline-flex items-center gap-2 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-royal-navy text-pure-white shadow-sm'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
              }`}
            >
              <Icon
                className={`w-4 h-4 ${isActive ? 'text-champagne-gold' : ''}`}
                aria-hidden="true"
              />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Business & Contact */}
      {activeTab === 'contact' ? (
        <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-6 shadow-ambient space-y-6">
          <div className="border-b border-light-outline-variant pb-4">
            <h3 className="font-headline text-title-lg text-light-on-surface">
              Brand Identity &amp; Contact Channels
            </h3>
            <p className="font-body text-label-md text-light-on-surface-variant mt-1">
              Fields left blank display an honest &ldquo;To be configured by owner&rdquo; notice on the public website rather than placeholder numbers.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label
                htmlFor="set-venue-name"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                Venue Name <span className="text-status-booked">*</span>
              </label>
              <input
                id="set-venue-name"
                type="text"
                required
                value={form.venueName}
                onChange={(e) => updateField('venueName', e.target.value)}
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div>
              <label
                htmlFor="set-tagline"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                Public Tagline
              </label>
              <input
                id="set-tagline"
                type="text"
                maxLength={250}
                value={form.tagline}
                onChange={(e) => updateField('tagline', e.target.value)}
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="set-phone"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Primary Contact Phone
                </label>
                <ConfigStatusTag configured={Boolean(form.phone.trim())} />
              </div>
              <input
                id="set-phone"
                type="tel"
                maxLength={30}
                placeholder="Enter official venue phone number"
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="set-whatsapp"
                  className="font-label text-label-md text-light-on-surface"
                >
                  WhatsApp Enquiry Number
                </label>
                <ConfigStatusTag configured={Boolean(form.whatsapp.trim())} />
              </div>
              <input
                id="set-whatsapp"
                type="tel"
                maxLength={30}
                placeholder="Enter official WhatsApp number"
                value={form.whatsapp}
                onChange={(e) => updateField('whatsapp', e.target.value)}
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="set-email"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Public Enquiry Email
                </label>
                <ConfigStatusTag configured={Boolean(form.email.trim())} />
              </div>
              <input
                id="set-email"
                type="email"
                maxLength={150}
                placeholder="Enter official venue email address"
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="set-hours"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Office &amp; Visiting Hours
                </label>
                <ConfigStatusTag configured={Boolean(form.visitingHours.trim())} />
              </div>
              <input
                id="set-hours"
                type="text"
                maxLength={150}
                placeholder="e.g. Daily, 10:00 AM – 07:00 PM IST"
                value={form.visitingHours}
                onChange={(e) => updateField('visitingHours', e.target.value)}
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="set-slots"
                className="font-label text-label-md text-light-on-surface"
              >
                Meeting Appointment Time Slots (One per line)
              </label>
              <ConfigStatusTag
                configured={Boolean(form.meetingTimeSlotsText.trim())}
              />
            </div>
            <textarea
              id="set-slots"
              rows={4}
              placeholder={'10:00 AM - 11:00 AM\n11:30 AM - 12:30 PM\n04:00 PM - 05:00 PM'}
              value={form.meetingTimeSlotsText}
              onChange={(e) =>
                updateField('meetingTimeSlotsText', e.target.value)
              }
              className="w-full p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
            />
          </div>

          <div className="border-t border-light-outline-variant pt-5">
            <h4 className="font-headline text-title-md text-light-on-surface mb-3">
              Social Media Profiles (Optional)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="set-ig"
                  className="block font-label text-label-md text-light-on-surface mb-1.5"
                >
                  Instagram URL
                </label>
                <input
                  id="set-ig"
                  type="url"
                  placeholder="https://instagram.com/..."
                  value={form.instagram}
                  onChange={(e) => updateField('instagram', e.target.value)}
                  className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
                />
              </div>
              <div>
                <label
                  htmlFor="set-fb"
                  className="block font-label text-label-md text-light-on-surface mb-1.5"
                >
                  Facebook URL
                </label>
                <input
                  id="set-fb"
                  type="url"
                  placeholder="https://facebook.com/..."
                  value={form.facebook}
                  onChange={(e) => updateField('facebook', e.target.value)}
                  className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
                />
              </div>
              <div>
                <label
                  htmlFor="set-yt"
                  className="block font-label text-label-md text-light-on-surface mb-1.5"
                >
                  YouTube URL
                </label>
                <input
                  id="set-yt"
                  type="url"
                  placeholder="https://youtube.com/..."
                  value={form.youtube}
                  onChange={(e) => updateField('youtube', e.target.value)}
                  className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
                />
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab 2: Verified Address & Map */}
      {activeTab === 'address' ? (
        <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-6 shadow-ambient space-y-6">
          <div className="border-b border-light-outline-variant pb-4">
            <h3 className="font-headline text-title-lg text-light-on-surface">
              Verified Venue Location &amp; Map Embed
            </h3>
            <p className="font-body text-label-md text-light-on-surface-variant mt-1">
              Verified location: Yaduvansh Nagar, Shikohabad, Uttar Pradesh, India. Add exact street landmarks, PIN code, and Google Maps links when ready.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="set-street"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Street / Landmark
                </label>
                <ConfigStatusTag
                  configured={Boolean(form.streetLandmark.trim())}
                />
              </div>
              <input
                id="set-street"
                type="text"
                maxLength={250}
                placeholder="Enter exact street or nearby landmark"
                value={form.streetLandmark}
                onChange={(e) => updateField('streetLandmark', e.target.value)}
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div>
              <label
                htmlFor="set-locality"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                Locality
              </label>
              <input
                id="set-locality"
                type="text"
                value={form.locality}
                onChange={(e) => updateField('locality', e.target.value)}
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div>
              <label
                htmlFor="set-city"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                City
              </label>
              <input
                id="set-city"
                type="text"
                value={form.city}
                onChange={(e) => updateField('city', e.target.value)}
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div>
              <label
                htmlFor="set-state"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                State
              </label>
              <input
                id="set-state"
                type="text"
                value={form.state}
                onChange={(e) => updateField('state', e.target.value)}
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div>
              <label
                htmlFor="set-country"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                Country
              </label>
              <input
                id="set-country"
                type="text"
                value={form.country}
                onChange={(e) => updateField('country', e.target.value)}
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="set-pincode"
                  className="font-label text-label-md text-light-on-surface"
                >
                  PIN Code
                </label>
                <ConfigStatusTag configured={Boolean(form.pinCode.trim())} />
              </div>
              <input
                id="set-pincode"
                type="text"
                maxLength={20}
                placeholder="Enter postal PIN code"
                value={form.pinCode}
                onChange={(e) => updateField('pinCode', e.target.value)}
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 pt-2">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="set-map-link"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Google Maps Direct Directions Link
                </label>
                <ConfigStatusTag
                  configured={Boolean(form.googleMapsLink.trim())}
                />
              </div>
              <input
                id="set-map-link"
                type="url"
                placeholder="https://maps.app.goo.gl/..."
                value={form.googleMapsLink}
                onChange={(e) => updateField('googleMapsLink', e.target.value)}
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="set-map-embed"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Google Maps Embed Iframe URL
                </label>
                <ConfigStatusTag
                  configured={Boolean(form.googleMapsEmbedUrl.trim())}
                />
              </div>
              <input
                id="set-map-embed"
                type="url"
                placeholder="https://www.google.com/maps/embed?pb=..."
                value={form.googleMapsEmbedUrl}
                onChange={(e) =>
                  updateField('googleMapsEmbedUrl', e.target.value)
                }
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab 3: Owner Profile & Venue Capacities */}
      {activeTab === 'profile' ? (
        <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-6 shadow-ambient space-y-6">
          <div className="border-b border-light-outline-variant pb-4">
            <h3 className="font-headline text-title-lg text-light-on-surface">
              Owner Public Profile &amp; Venue Specifications
            </h3>
            <p className="font-body text-label-md text-light-on-surface-variant mt-1">
              Manage the public Owner Profile page and official capacity metrics displayed on the About and Facilities pages.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="set-owner-name"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Owner Full Name
                </label>
                <ConfigStatusTag configured={Boolean(form.ownerName.trim())} />
              </div>
              <input
                id="set-owner-name"
                type="text"
                maxLength={120}
                placeholder="Enter owner full name"
                value={form.ownerName}
                onChange={(e) => updateField('ownerName', e.target.value)}
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div>
              <label
                htmlFor="set-owner-designation"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                Designation / Title
              </label>
              <input
                id="set-owner-designation"
                type="text"
                maxLength={120}
                value={form.ownerDesignation}
                onChange={(e) =>
                  updateField('ownerDesignation', e.target.value)
                }
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div className="md:col-span-2">
              <div className="flex items-center justify-end mb-1">
                <ConfigStatusTag
                  configured={Boolean(form.ownerPhotoUrl.trim())}
                />
              </div>
              <ImageUploadField
                id="set-owner-photo"
                label="Owner Portrait Photograph"
                target="profile"
                imageUrl={form.ownerPhotoUrl}
                publicId={form.ownerPhotoPublicId}
                helperText="Displayed on the public Owner Profile page (virat-palace/profile)."
                onChange={({ imageUrl, publicId }) =>
                  setForm((prev) => ({
                    ...prev,
                    ownerPhotoUrl: imageUrl,
                    ownerPhotoPublicId: publicId,
                  }))
                }
              />
            </div>

            <div className="md:col-span-2">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="set-owner-bio"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Owner Welcome Message / Biography
                </label>
                <ConfigStatusTag configured={Boolean(form.ownerBio.trim())} />
              </div>
              <textarea
                id="set-owner-bio"
                rows={4}
                maxLength={3000}
                placeholder="Write a hospitality welcome note from the owner..."
                value={form.ownerBio}
                onChange={(e) => updateField('ownerBio', e.target.value)}
                className="w-full p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>
          </div>

          <div className="border-t border-light-outline-variant pt-5 space-y-5">
            <h4 className="font-headline text-title-md text-light-on-surface">
              Official Venue Capacities &amp; Heritage Story
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="set-hall-cap"
                    className="font-label text-label-md text-light-on-surface"
                  >
                    Banquet Hall Capacity
                  </label>
                  <ConfigStatusTag
                    configured={Boolean(form.hallCapacity.trim())}
                  />
                </div>
                <input
                  id="set-hall-cap"
                  type="text"
                  maxLength={100}
                  placeholder="e.g. Up to XXX guests"
                  value={form.hallCapacity}
                  onChange={(e) => updateField('hallCapacity', e.target.value)}
                  className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="set-lawn-cap"
                    className="font-label text-label-md text-light-on-surface"
                  >
                    Open Lawn Capacity
                  </label>
                  <ConfigStatusTag
                    configured={Boolean(form.lawnCapacity.trim())}
                  />
                </div>
                <input
                  id="set-lawn-cap"
                  type="text"
                  maxLength={100}
                  placeholder="e.g. Up to XXX guests"
                  value={form.lawnCapacity}
                  onChange={(e) => updateField('lawnCapacity', e.target.value)}
                  className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="set-total-area"
                    className="font-label text-label-md text-light-on-surface"
                  >
                    Total Campus Area
                  </label>
                  <ConfigStatusTag
                    configured={Boolean(form.totalArea.trim())}
                  />
                </div>
                <input
                  id="set-total-area"
                  type="text"
                  maxLength={100}
                  placeholder="e.g. XX,XXX sq. ft."
                  value={form.totalArea}
                  onChange={(e) => updateField('totalArea', e.target.value)}
                  className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="set-rooms"
                    className="font-label text-label-md text-light-on-surface"
                  >
                    Guest Rooms &amp; Suites
                  </label>
                  <ConfigStatusTag
                    configured={Boolean(form.totalRooms.trim())}
                  />
                </div>
                <input
                  id="set-rooms"
                  type="text"
                  maxLength={100}
                  placeholder="e.g. XX AC Rooms"
                  value={form.totalRooms}
                  onChange={(e) => updateField('totalRooms', e.target.value)}
                  className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="set-parking"
                    className="font-label text-label-md text-light-on-surface"
                  >
                    Parking Capacity
                  </label>
                  <ConfigStatusTag
                    configured={Boolean(form.parkingCapacity.trim())}
                  />
                </div>
                <input
                  id="set-parking"
                  type="text"
                  maxLength={100}
                  placeholder="e.g. Up to XXX vehicles"
                  value={form.parkingCapacity}
                  onChange={(e) =>
                    updateField('parkingCapacity', e.target.value)
                  }
                  className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="set-about-story"
                  className="font-label text-label-md text-light-on-surface"
                >
                  About Virat Palace Story
                </label>
                <ConfigStatusTag configured={Boolean(form.aboutStory.trim())} />
              </div>
              <textarea
                id="set-about-story"
                rows={4}
                maxLength={5000}
                placeholder="Share the official story and vision of Virat Palace..."
                value={form.aboutStory}
                onChange={(e) => updateField('aboutStory', e.target.value)}
                className="w-full p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab 4: Booking Rules & Legal Policies */}
      {activeTab === 'booking' ? (
        <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-6 shadow-ambient space-y-6">
          <div className="border-b border-light-outline-variant pb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-headline text-title-lg text-light-on-surface">
                Booking Rules, Advance Deposit &amp; Legal Policies
              </h3>
              <p className="font-body text-label-md text-light-on-surface-variant mt-1">
                Configure advance deposit rules, hold duration, booking horizon, and custom legal policy statements.
              </p>
            </div>
            <ConfigStatusTag configured={form.isAdvanceConfigured} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label
                htmlFor="set-adv-type"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                Advance Deposit Mode
              </label>
              <select
                id="set-adv-type"
                value={form.advancePaymentType}
                onChange={(e) =>
                  updateField('advancePaymentType', e.target.value)
                }
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              >
                <option value="percentage">Percentage of Total (%)</option>
                <option value="fixed">Fixed Deposit Amount (₹ INR)</option>
              </select>
            </div>

            {form.advancePaymentType === 'percentage' ? (
              <div>
                <label
                  htmlFor="set-adv-pct"
                  className="block font-label text-label-md text-light-on-surface mb-1.5"
                >
                  Advance Percentage (%)
                </label>
                <input
                  id="set-adv-pct"
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  placeholder="e.g. 25"
                  value={form.advancePercentage}
                  onChange={(e) =>
                    updateField('advancePercentage', e.target.value)
                  }
                  className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
                />
              </div>
            ) : (
              <div>
                <label
                  htmlFor="set-adv-inr"
                  className="block font-label text-label-md text-light-on-surface mb-1.5"
                >
                  Fixed Advance Amount (₹ INR)
                </label>
                <input
                  id="set-adv-inr"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Enter INR amount"
                  value={form.advanceFixedAmountInr}
                  onChange={(e) =>
                    updateField('advanceFixedAmountInr', e.target.value)
                  }
                  className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="set-tax"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                Applicable GST / Tax (%)
              </label>
              <input
                id="set-tax"
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={form.taxPercentage}
                onChange={(e) => updateField('taxPercentage', e.target.value)}
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>
          </div>

          <label className="flex items-center gap-3 p-4 rounded-lg bg-light-surface-container-low border border-light-outline-variant cursor-pointer">
            <input
              type="checkbox"
              checked={form.isAdvanceConfigured}
              onChange={(e) =>
                updateField('isAdvanceConfigured', e.target.checked)
              }
              className="w-4 h-4 accent-royal-navy"
            />
            <span className="font-body text-body-md text-light-on-surface">
              Publish advance payment terms as officially configured for online booking quotes
            </span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div>
              <label
                htmlFor="set-hold-min"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                Temporary Date Hold (Minutes: 5–60)
              </label>
              <input
                id="set-hold-min"
                type="number"
                min="5"
                max="60"
                value={form.bookingHoldMinutes}
                onChange={(e) =>
                  updateField('bookingHoldMinutes', e.target.value)
                }
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div>
              <label
                htmlFor="set-min-notice"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                Min Online Notice (Days: 0–365)
              </label>
              <input
                id="set-min-notice"
                type="number"
                min="0"
                max="365"
                value={form.minBookingNoticeDays}
                onChange={(e) =>
                  updateField('minBookingNoticeDays', e.target.value)
                }
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div>
              <label
                htmlFor="set-max-months"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                Max Advance Window (Months: 1–36)
              </label>
              <input
                id="set-max-months"
                type="number"
                min="1"
                max="36"
                value={form.maxBookingAdvanceMonths}
                onChange={(e) =>
                  updateField('maxBookingAdvanceMonths', e.target.value)
                }
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div>
              <label
                htmlFor="set-max-days"
                className="block font-label text-label-md text-light-on-surface mb-1.5"
              >
                Max Days Per Booking (1–30)
              </label>
              <input
                id="set-max-days"
                type="number"
                min="1"
                max="30"
                value={form.maxDaysPerBooking}
                onChange={(e) =>
                  updateField('maxDaysPerBooking', e.target.value)
                }
                className="w-full h-11 px-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>
          </div>

          <div className="border-t border-light-outline-variant pt-5 space-y-5">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-gold-text" aria-hidden="true" />
              <h4 className="font-headline text-title-md text-light-on-surface">
                Legal Policy Addenda (Reviewed by Owner / Legal Counsel)
              </h4>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="set-privacy"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Official Privacy Policy Text
                </label>
                <ConfigStatusTag
                  configured={Boolean(form.privacyPolicyContent.trim())}
                />
              </div>
              <textarea
                id="set-privacy"
                rows={4}
                placeholder="Paste approved Privacy Policy terms here..."
                value={form.privacyPolicyContent}
                onChange={(e) =>
                  updateField('privacyPolicyContent', e.target.value)
                }
                className="w-full p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="set-terms"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Official Terms &amp; Conditions Text
                </label>
                <ConfigStatusTag
                  configured={Boolean(form.termsContent.trim())}
                />
              </div>
              <textarea
                id="set-terms"
                rows={4}
                placeholder="Paste approved Terms & Conditions here..."
                value={form.termsContent}
                onChange={(e) => updateField('termsContent', e.target.value)}
                className="w-full p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="set-cancel"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Official Cancellation &amp; Refund Policy Text
                </label>
                <ConfigStatusTag
                  configured={Boolean(form.cancellationContent.trim())}
                />
              </div>
              <textarea
                id="set-cancel"
                rows={4}
                placeholder="Paste approved Cancellation & Refund Policy here..."
                value={form.cancellationContent}
                onChange={(e) =>
                  updateField('cancellationContent', e.target.value)
                }
                className="w-full p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
              />
            </div>
          </div>
        </div>
      ) : null}
    </form>
  );
}
