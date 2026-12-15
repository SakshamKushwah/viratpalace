import useDocumentMeta from '../../hooks/useDocumentMeta';
import { useVenueData } from '../../context/VenueDataContext';
import { CONFIG_PENDING, VENUE_IDENTITY } from '../../config/venueInfo';
import { formatIsoTimestampToDisplayDate } from '../../utils/formatDate';
import LegalDocumentLayout from '../../components/legal/LegalDocumentLayout';

const DEFAULT_LAST_UPDATED = '01 Mar 2026';

export default function PrivacyPolicyPage() {
  const { venue } = useVenueData();
  const customContent = venue?.legalPolicies?.privacyPolicy?.content || '';
  const updatedRaw = venue?.legalPolicies?.privacyPolicy?.updatedAt;
  const formattedUpdated =
    updatedRaw && new Date(updatedRaw).getTime() <= Date.now()
      ? formatIsoTimestampToDisplayDate(updatedRaw)
      : '';
  const lastUpdated = formattedUpdated || DEFAULT_LAST_UPDATED;

  useDocumentMeta({
    title: 'Privacy Policy',
    description:
      'Review how Virat Palace in Yaduvansh Nagar, Shikohabad handles customer booking, meeting, and enquiry information.',
  });

  const sections = [
    {
      id: 'information-collected',
      heading: 'Information We May Collect',
      statusBadge: 'Operational Scope',
      content: (
        <>
          <p>
            When you explore celebration availability, request a venue
            walkthrough, or submit an enquiry on the {VENUE_IDENTITY.name}{' '}
            website (once backend form submission is enabled), the platform is
            designed to collect only the information relevant to coordinating
            your event:
          </p>
          <ul className="list-disc pl-5 flex flex-col gap-1.5 text-light-on-surface">
            <li>
              <strong>Contact Details:</strong> Full name, mobile phone number,
              and email address entered in booking, meeting, or contact enquiry
              forms.
            </li>
            <li>
              <strong>Celebration &amp; Booking Preferences:</strong> Selected
              event category, preferred start and end dates, expected guest
              count, optional facility/inventory selections, and voluntary notes
              or messages.
            </li>
            <li>
              <strong>Appointment Preferences:</strong> Preferred visit date,
              visit window, and meeting purpose when requesting an owner
              consultation.
            </li>
            <li>
              <strong>Payment References (When Online Checkout Is Active):</strong>{' '}
              Payment gateway order IDs, payment reference IDs, and payment
              status updates. {VENUE_IDENTITY.name} does not collect or store
              your raw credit/debit card numbers, CVV codes, or UPI PINs on its
              servers.
            </li>
            <li>
              <strong>Basic Technical &amp; Session Data:</strong> Standard HTTP
              request metadata (such as IP address and browser user-agent used
              for basic security and rate-limiting) and essential HTTP-only
              session cookies used strictly for authenticated owner dashboard
              access.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: 'how-information-is-used',
      heading: 'How Customer Information Is Used',
      content: (
        <>
          <p>
            Once live backend operations are activated by the venue owner,
            collected customer details are intended solely for legitimate venue
            hospitality and booking administration:
          </p>
          <ul className="list-disc pl-5 flex flex-col gap-1.5 text-light-on-surface">
            <li>
              Checking venue date availability and preparing itemized price
              quotations.
            </li>
            <li>
              Managing temporary booking holds, verifying advance payments, and
              issuing booking confirmations or receipts.
            </li>
            <li>
              Coordinating in-person venue tours, rescheduling notices, and
              direct owner consultations.
            </li>
            <li>
              Sending transactional email updates regarding your booking or
              meeting request.
            </li>
            <li>
              Maintaining internal booking records, payment reconciliation logs,
              and administrative audit history.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: 'storage-and-protection',
      heading: 'Information Storage & Protection Practices',
      statusBadge: 'Requires Owner / Legal Review',
      content: (
        <>
          <p>
            When connected to production services, booking and enquiry records
            are designed to be stored in managed cloud database infrastructure
            and served over standard HTTPS transport encryption. Access to
            customer records inside the administrative dashboard is restricted
            to authenticated venue management.
          </p>
          <p>
            We implement practical application safeguards—such as request
            validation, HTTP security headers, and administrative authentication
            controls—appropriate for a single-venue booking website. However,{' '}
            {VENUE_IDENTITY.name} does not claim third-party security
            certifications (such as ISO 27001 or SOC 2) or specialized
            compliance audits that have not been formally undertaken.
          </p>
          <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
              Hosting &amp; Data Residency Disclosure
            </span>
            <span className="font-mono text-mono-md text-gold-text italic">
              Requires Owner / Legal Review ({CONFIG_PENDING})
            </span>
          </div>
        </>
      ),
    },
    {
      id: 'data-sharing',
      heading: 'Data Sharing & Service Providers',
      content: (
        <>
          <p>
            {VENUE_IDENTITY.name} does not sell, rent, or trade family contact
            lists or event details to third-party advertisers. When full online
            services are active, limited data may be processed only through
            essential operational providers:
          </p>
          <ul className="list-disc pl-5 flex flex-col gap-1.5 text-light-on-surface">
            <li>
              <strong>Online Payment Gateway (Razorpay):</strong> To process
              advance booking payments and verify transaction status when online
              payments are enabled.
            </li>
            <li>
              <strong>Email Delivery Provider (SMTP):</strong> To deliver
              booking receipts, confirmation emails, and meeting status updates.
            </li>
            <li>
              <strong>Cloud Hosting &amp; Media Infrastructure:</strong> To host
              the website, database records, and venue photography.
            </li>
            <li>
              <strong>Legal or Statutory Authorities:</strong> Only where
              disclosure is required under applicable Indian law.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: 'data-retention',
      heading: 'Data Retention',
      statusBadge: 'Requires Owner / Legal Review',
      content: (
        <>
          <p>
            Retention durations for general enquiries, unconfirmed booking
            holds, completed event bookings, and financial/tax transaction
            records depend on the venue owner’s accounting practices and
            applicable Indian statutory requirements.
          </p>
          <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Enquiry &amp; Booking Retention Schedule
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                Requires Owner / Legal Review
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Financial &amp; Tax Record Retention Period
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                Requires Owner / Legal Review
              </span>
            </div>
          </div>
        </>
      ),
    },
    {
      id: 'customer-rights',
      heading: 'Customer Rights & Requests',
      statusBadge: 'Requires Owner / Legal Review',
      content: (
        <>
          <p>
            Customers who submit personal contact information to{' '}
            {VENUE_IDENTITY.name} may contact venue management to:
          </p>
          <ul className="list-disc pl-5 flex flex-col gap-1.5 text-light-on-surface">
            <li>
              Request confirmation or a summary of the booking/enquiry details
              associated with their mobile number or email address.
            </li>
            <li>
              Request correction of inaccurate contact details or event
              information.
            </li>
            <li>
              Request deletion of unconfirmed enquiry details, subject to active
              booking commitments or statutory accounting record retention.
            </li>
          </ul>
          <p>
            Formal response timelines and grievance officer designations under
            applicable Indian data protection laws must be reviewed and
            confirmed by the owner and legal counsel prior to live launch.
          </p>
        </>
      ),
    },
    {
      id: 'privacy-contact',
      heading: 'Privacy Contact Information',
      statusBadge: CONFIG_PENDING,
      content: (
        <>
          <p>
            For questions regarding customer privacy or data handling at{' '}
            {VENUE_IDENTITY.name}, please reach out to venue management at:
          </p>
          <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex flex-col gap-2 text-light-on-surface">
            <div>
              <strong>Venue Name:</strong> {VENUE_IDENTITY.name}
            </div>
            <div>
              <strong>Venue Address:</strong>{' '}
              {VENUE_IDENTITY.location.fullAddress}
            </div>
            <div>
              <strong>Designated Privacy Email:</strong>{' '}
              <span className="font-mono text-mono-md text-gold-text italic">
                {VENUE_IDENTITY.contact.email || CONFIG_PENDING}
              </span>
            </div>
            <div>
              <strong>Contact Phone:</strong>{' '}
              <span className="font-mono text-mono-md text-gold-text italic">
                {VENUE_IDENTITY.contact.phone || CONFIG_PENDING}
              </span>
            </div>
            <div>
              <strong>Last Updated:</strong>{' '}
              <span className="font-mono text-mono-md text-royal-navy font-semibold">
                {lastUpdated}
              </span>
            </div>
          </div>
        </>
      ),
    },
  ];

  return (
    <LegalDocumentLayout
      breadcrumbLabel="Privacy Policy"
      eyebrow="Data Transparency"
      title="Privacy Policy"
      lastUpdated={lastUpdated}
      customContent={customContent}
      description={`How ${VENUE_IDENTITY.name} handles personal contact and celebration details shared through booking, meeting, and enquiry channels.`}
      reviewBadgeText="Requires Owner & Legal Review"
      reviewNoticeTitle="Draft Privacy Framework — Business & Legal Details Pending Owner Confirmation"
      reviewNoticeBody="This document outlines the intended privacy structure of the Virat Palace platform without claiming unverified compliance certifications. Retention schedules, designated privacy contact details, and statutory disclosures require review and approval by the venue owner and legal advisor before production operations."
      sections={sections}
    />
  );
}
