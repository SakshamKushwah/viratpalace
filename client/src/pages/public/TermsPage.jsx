import useDocumentMeta from '../../hooks/useDocumentMeta';
import { useVenueData } from '../../context/VenueDataContext';
import { CONFIG_PENDING, VENUE_IDENTITY } from '../../config/venueInfo';
import { formatIsoTimestampToDisplayDate } from '../../utils/formatDate';
import LegalDocumentLayout from '../../components/legal/LegalDocumentLayout';

const DEFAULT_LAST_UPDATED = '01 Mar 2026';

export default function TermsPage() {
  const { venue } = useVenueData();
  const customContent = venue?.legalPolicies?.termsAndConditions?.content || '';
  const updatedRaw = venue?.legalPolicies?.termsAndConditions?.updatedAt;
  const formattedUpdated =
    updatedRaw && new Date(updatedRaw).getTime() <= Date.now()
      ? formatIsoTimestampToDisplayDate(updatedRaw)
      : '';
  const lastUpdated = formattedUpdated || DEFAULT_LAST_UPDATED;

  useDocumentMeta({
    title: 'Terms & Conditions',
    description:
      'Review the proposed booking, payment, venue usage, and celebration terms framework for Virat Palace in Yaduvansh Nagar, Shikohabad.',
  });

  const sections = [
    {
      id: 'booking-enquiries',
      heading: 'Venue Booking Enquiries & Quotations',
      statusBadge: 'Proposed Term',
      content: (
        <>
          <p>
            Browsing the {VENUE_IDENTITY.name} website, using the price
            breakdown preview, submitting a contact enquiry, or requesting an
            owner meeting does not create a binding reservation or lock calendar
            dates.
          </p>
          <p>
            All event rates, weekday/weekend adjustments, seasonal/auspicious
            date charges, and optional facility fees are determined solely by
            the official pricing configured or quoted in writing by the venue
            owner.
          </p>
        </>
      ),
    },
    {
      id: 'booking-confirmation',
      heading: 'Booking Confirmation & Temporary Holds',
      statusBadge: CONFIG_PENDING,
      content: (
        <>
          <p>
            Under the platform’s proposed booking workflow, initiating an online
            booking request places selected dates on a short temporary hold
            while advance payment is completed. A booking is treated as
            confirmed only after payment verification (or formal manual
            confirmation recorded by the owner).
          </p>
          <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Temporary Hold Expiry Window
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                {CONFIG_PENDING}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Maximum Advance Booking Horizon
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                {CONFIG_PENDING}
              </span>
            </div>
          </div>
        </>
      ),
    },
    {
      id: 'advance-payments',
      heading: 'Advance Payments',
      statusBadge: CONFIG_PENDING,
      content: (
        <>
          <p>
            Confirming celebration dates at {VENUE_IDENTITY.name} requires an
            advance booking payment as configured by the owner. Failed,
            incomplete, or unverified payment attempts do not confirm a
            reservation.
          </p>
          <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Required Advance Percentage / Amount
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                {CONFIG_PENDING}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Applicable Taxes / GST Treatment
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                {CONFIG_PENDING}
              </span>
            </div>
          </div>
        </>
      ),
    },
    {
      id: 'remaining-payments',
      heading: 'Remaining Balance & Final Settlement',
      statusBadge: CONFIG_PENDING,
      content: (
        <>
          <p>
            The remaining balance (total confirmed booking amount plus any
            approved additional inventory or extra hours requested later, minus
            the verified advance paid) must be settled according to the
            owner’s confirmed payment schedule.
          </p>
          <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Remaining Balance Due Timeline
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                {CONFIG_PENDING}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Accepted Balance Settlement Modes
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                {CONFIG_PENDING}
              </span>
            </div>
          </div>
        </>
      ),
    },
    {
      id: 'event-responsibilities',
      heading: 'Host & Event Responsibilities',
      statusBadge: 'Proposed Term',
      content: (
        <>
          <p>
            Under proposed venue guidelines, the booking host is responsible for:
          </p>
          <ul className="list-disc pl-5 flex flex-col gap-1.5 text-light-on-surface">
            <li>
              Providing accurate guest count estimates and notifying management
              in advance of major changes in attendance or ceremony timings.
            </li>
            <li>
              Ensuring external service providers engaged by the family (such as
              caterers/halwais, decorators, photographers, or DJs, where
              permitted by the owner) coordinate respectfully with venue staff.
            </li>
            <li>
              Safeguarding personal valuables, jewellery, gifts, and family
              belongings brought onto the premises.
            </li>
            <li>
              Complying with local civic regulations, sound/music timing rules,
              and required permissions applicable in Shikohabad, Uttar Pradesh.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: 'venue-rules',
      heading: 'Venue Rules & Operational Timings',
      statusBadge: CONFIG_PENDING,
      content: (
        <>
          <p>
            Specific check-in/check-out timings, sound curfew limits, catering
            hygiene expectations, and restrictions on hazardous materials (such
            as indoor pyrotechnics, Structural nails/adhesives on walls, or
            prohibited substances) are subject to confirmed house rules set by
            the owner.
          </p>
          <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Standard Check-In &amp; Handover Hours
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                {CONFIG_PENDING}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Confirmed House &amp; Vendor Rules
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                {CONFIG_PENDING}
              </span>
            </div>
          </div>
        </>
      ),
    },
    {
      id: 'damages-and-liability',
      heading: 'Damages & Property Care',
      statusBadge: CONFIG_PENDING,
      content: (
        <>
          <p>
            Hosts and their invited guests/vendors are expected to treat the
            banquet hall, courtyard, lawns, guest rooms, furniture, bedding, and
            kitchen equipment with care. Any refundable security deposit,
            inspection process, or actual repair/replacement recovery policy for
            property damage must be confirmed by the owner prior to booking.
          </p>
          <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex flex-wrap items-center justify-between gap-2">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
              Security Deposit &amp; Damage Assessment Terms
            </span>
            <span className="font-mono text-mono-md text-gold-text italic">
              {CONFIG_PENDING}
            </span>
          </div>
        </>
      ),
    },
    {
      id: 'permitted-usage',
      heading: 'Permitted Usage',
      statusBadge: 'Proposed Term',
      content: (
        <>
          <p>
            {VENUE_IDENTITY.name} may be used solely for the lawful celebration
            category and dates approved in the confirmed booking (such as
            marriages, engagements, ring ceremonies, birthdays, anniversaries,
            family functions, or approved corporate gatherings).
          </p>
          <p>
            Sub-leasing the venue, transferring confirmed dates to unrelated
            third parties, or conducting unlawful or unapproved commercial
            ticketed events is not permitted without explicit written consent
            from the owner.
          </p>
        </>
      ),
    },
    {
      id: 'disputes-and-jurisdiction',
      heading: 'Disputes & Governing Terms',
      statusBadge: 'Pending Legal Review',
      content: (
        <>
          <p>
            In the event of any misunderstanding or operational concern, families
            and venue management aim to resolve matters amicably through direct
            discussion.
          </p>
          <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Venue Location
              </span>
              <span className="font-body text-body-md text-light-on-surface">
                {VENUE_IDENTITY.location.fullAddress}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Governing Jurisdiction &amp; Legal Clause
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                Pending Owner &amp; Legal Review
              </span>
            </div>
          </div>
        </>
      ),
    },
  ];

  return (
    <LegalDocumentLayout
      breadcrumbLabel="Terms & Conditions"
      eyebrow="Venue Usage Framework"
      title="Terms & Conditions"
      lastUpdated={lastUpdated}
      customContent={customContent}
      description={`Proposed celebration booking, payment, and venue usage guidelines for ${VENUE_IDENTITY.name} in ${VENUE_IDENTITY.location.locality}, ${VENUE_IDENTITY.location.city}.`}
      reviewBadgeText="Proposed Draft • Pending Owner Approval"
      reviewNoticeTitle="Proposed Terms vs. Confirmed Business Policies"
      reviewNoticeBody="To maintain complete honesty, this page separates proposed platform guidelines from commercial commitments. No payment percentages, deadlines, penalties, or legal obligations have been invented—all business-specific clauses are marked 'To be configured by owner' until formally approved."
      sections={sections}
    />
  );
}
