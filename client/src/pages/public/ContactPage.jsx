import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Info,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
} from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import { CONFIG_PENDING } from '../../config/venueInfo';
import { useVenueData } from '../../context/VenueDataContext';
import {
  contactEnquirySchema,
  extractFieldErrors,
} from '../../validations/publicFormsSchema';
import PageHero from '../../components/common/PageHero';
import SectionHeading from '../../components/common/SectionHeading';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import CtaBanner from '../../components/common/CtaBanner';

export default function ContactPage() {
  useDocumentMeta({
    title: 'Contact Us',
    description:
      'Find the verified address of Virat Palace in Yaduvansh Nagar, Shikohabad, Uttar Pradesh, India, and preview our enquiry form.',
  });

  const { venue } = useVenueData();

  const [formValues, setFormValues] = useState({
    name: '',
    phone: '',
    email: '',
    subject: '',
    message: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [previewValidated, setPreviewValidated] = useState(false);

  const updateField = (field, value) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    setPreviewValidated(false);
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleEnquirySubmit = (event) => {
    event.preventDefault();
    const parsed = contactEnquirySchema.safeParse(formValues);
    if (!parsed.success) {
      setFieldErrors(extractFieldErrors(parsed.error));
      setPreviewValidated(false);
      return;
    }
    setFieldErrors({});
    setPreviewValidated(true);
  };

  const googleMapsSearchUrl =
    venue.location.googleMapsLink ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      venue.location.fullAddress
    )}`;

  const contactCards = [
    {
      icon: MapPin,
      title: 'Venue Address',
      value: venue.location.fullAddress,
      subNote: venue.location.streetLandmark
        ? 'Verified venue location'
        : `Street landmark & PIN code: ${CONFIG_PENDING}`,
      isVerified: true,
    },
    {
      icon: Phone,
      title: 'Phone Number',
      value: venue.contact.phone || CONFIG_PENDING,
      subNote: 'Direct venue reception & booking desk',
      isVerified: Boolean(venue.contact.phone),
    },
    {
      icon: MessageCircle,
      title: 'WhatsApp & Email',
      value: venue.contact.whatsapp || CONFIG_PENDING,
      subNote: `Email: ${venue.contact.email || CONFIG_PENDING}`,
      isVerified: Boolean(venue.contact.whatsapp),
    },
    {
      icon: Clock,
      title: 'Visiting Hours',
      value: venue.contact.visitingHours || CONFIG_PENDING,
      subNote: 'For in-person walkthroughs & consultations',
      isVerified: Boolean(venue.contact.visitingHours),
    },
  ];

  return (
    <>
      <PageHero
        breadcrumbLabel="Contact Us"
        eyebrow="Location & Direct Enquiries"
        title="Connect With Virat Palace"
        description={`Reach out to plan your wedding or family celebration at ${venue.location.fullAddress}.`}
        actions={
          <Button
            to="/schedule-meeting"
            variant="secondary"
            size="lg"
            icon={Calendar}
          >
            Schedule an In-Person Visit
          </Button>
        }
      />

      {/* 1. Contact Summary Cards */}
      <section className="py-16 lg:py-20 bg-light-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {contactCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="bg-light-surface-container rounded-lg border border-light-outline-variant p-6 shadow-ambient flex flex-col gap-3"
                >
                  <div className="w-11 h-11 rounded-md bg-light-secondary-container flex items-center justify-center">
                    <Icon
                      className="w-5 h-5 text-light-on-secondary-container"
                      aria-hidden="true"
                    />
                  </div>
                  <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                    {card.title}
                  </span>
                  <span
                    className={
                      card.isVerified
                        ? 'font-body text-title-md text-light-on-surface'
                        : 'font-mono text-mono-md text-gold-text italic'
                    }
                  >
                    {card.value}
                  </span>
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    {card.subNote}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 2. Enquiry Form & Verified Map / Location Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-4">
            {/* Left: Enquiry Form (Frontend Preview Only) */}
            <form
              onSubmit={handleEnquirySubmit}
              noValidate
              className="lg:col-span-7 bg-light-surface-container rounded-xl border border-light-outline-variant p-6 sm:p-8 shadow-ambient flex flex-col gap-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <SectionHeading
                  eyebrow="Enquiry Form"
                  title="Send Us a Message"
                  description="Have a question about celebration facilities or tentative dates? Preview our enquiry form below."
                />
                <Badge variant="pending">Frontend Preview</Badge>
              </div>

              <div
                role="status"
                className="p-4 rounded-lg bg-light-secondary-container/60 border border-champagne-gold/70 flex items-start gap-3"
              >
                <Info
                  className="w-5 h-5 text-light-on-secondary-container shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="font-body text-body-md text-light-on-surface">
                  This enquiry form validates your details locally in the
                  browser. Enquiries are not sent or stored until backend email
                  and database services are connected.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label
                    htmlFor="contact-name"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    Full Name *
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    placeholder="Enter your full name"
                    value={formValues.name}
                    aria-invalid={Boolean(fieldErrors.name)}
                    onChange={(e) => updateField('name', e.target.value)}
                    className="min-h-[44px] px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:outline focus:outline-2 focus:outline-light-primary"
                  />
                  {fieldErrors.name ? (
                    <span
                      role="alert"
                      className="font-body text-body-md text-light-error"
                    >
                      {fieldErrors.name}
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="contact-phone"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    Phone Number *
                  </label>
                  <input
                    id="contact-phone"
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
                    htmlFor="contact-email"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    Email Address *
                  </label>
                  <input
                    id="contact-email"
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
                    htmlFor="contact-subject"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    Subject *
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    placeholder="e.g., Two-day Marriage Enquiry for Winter Season"
                    value={formValues.subject}
                    aria-invalid={Boolean(fieldErrors.subject)}
                    onChange={(e) => updateField('subject', e.target.value)}
                    className="min-h-[44px] px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:outline focus:outline-2 focus:outline-light-primary"
                  />
                  {fieldErrors.subject ? (
                    <span
                      role="alert"
                      className="font-body text-body-md text-light-error"
                    >
                      {fieldErrors.subject}
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label
                    htmlFor="contact-message"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    Message *
                  </label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    placeholder="Write your question or celebration requirements (minimum 10 characters)..."
                    value={formValues.message}
                    aria-invalid={Boolean(fieldErrors.message)}
                    onChange={(e) => updateField('message', e.target.value)}
                    className="px-3.5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:outline focus:outline-2 focus:outline-light-primary"
                  />
                  {fieldErrors.message ? (
                    <span
                      role="alert"
                      className="font-body text-body-md text-light-error"
                    >
                      {fieldErrors.message}
                    </span>
                  ) : null}
                </div>
              </div>

              {previewValidated ? (
                <div
                  role="status"
                  className="p-4 rounded-lg bg-status-available/10 border border-status-available/30 flex items-start gap-3"
                >
                  <CheckCircle2
                    className="w-5 h-5 text-status-available shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-lg text-status-available">
                      Enquiry Form Validated (Preview Mode — Not Sent)
                    </span>
                    <p className="font-body text-body-md text-light-on-surface">
                      All fields are valid. No enquiry has been transmitted or
                      stored yet; live email notifications activate once SMTP
                      and backend endpoints are integrated.
                    </p>
                  </div>
                </div>
              ) : null}

              <div>
                <Button type="submit" variant="primary" size="lg" icon={Send}>
                  Validate Enquiry Preview
                </Button>
              </div>
            </form>

            {/* Right: Verified Location & Map Panel (Zero Invented Coordinates) */}
            <aside className="lg:col-span-5 flex flex-col gap-6">
              <div className="bg-light-surface-container rounded-xl border border-light-outline-variant overflow-hidden shadow-ambient flex flex-col">
                <div className="bg-light-primary text-pure-white p-6 sm:p-8 flex flex-col items-center text-center gap-4 border-b border-champagne-gold/40">
                  <div className="w-14 h-14 rounded-full bg-light-primary-container border border-champagne-gold flex items-center justify-center">
                    <MapPin
                      className="w-7 h-7 text-champagne-gold"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-secondary uppercase tracking-widest">
                      Verified Venue Location
                    </span>
                    <h2 className="font-headline text-title-lg text-pure-white">
                      {venue.name}
                    </h2>
                    <p className="font-body text-body-md text-ivory">
                      {venue.location.fullAddress}
                    </p>
                  </div>
                </div>

                <div className="p-6 flex flex-col gap-4">
                  <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex flex-col gap-1.5">
                    <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                      Interactive Map Pin &amp; Coordinates
                    </span>
                    <span className="font-mono text-mono-md text-gold-text italic">
                      {CONFIG_PENDING}
                    </span>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      Exact Google Maps embed URL and GPS pin coordinates will
                      render here once configured by the owner in Website
                      Settings.
                    </p>
                  </div>

                  <Button
                    href={googleMapsSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="tertiary"
                    size="md"
                    iconRight={ExternalLink}
                    className="w-full"
                  >
                    Search Yaduvansh Nagar, Shikohabad on Google Maps
                  </Button>

                  <div className="pt-3 border-t border-light-outline-variant flex items-center gap-2.5 text-light-on-surface-variant">
                    <Mail
                      className="w-4 h-4 text-gold-text shrink-0"
                      aria-hidden="true"
                    />
                    <span className="font-body text-body-md">
                      Prefer an in-person tour? Visit our{' '}
                      <Link
                        to="/schedule-meeting"
                        className="text-light-primary font-bold hover:underline"
                      >
                        Meeting Scheduler
                      </Link>
                      .
                    </span>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <CtaBanner />
    </>
  );
}
