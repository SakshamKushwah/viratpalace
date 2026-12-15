import useDocumentMeta from '../../hooks/useDocumentMeta';
import { useVenueData } from '../../context/VenueDataContext';
import { VENUE_IDENTITY } from '../../config/venueInfo';
import { formatIsoTimestampToDisplayDate } from '../../utils/formatDate';
import LegalDocumentLayout from '../../components/legal/LegalDocumentLayout';

const OWNER_CONFIRM_PENDING = 'To be confirmed by owner';
const DEFAULT_LAST_UPDATED = '01 Mar 2026';

export default function CancellationPolicyPage() {
  const { venue } = useVenueData();
  const customContent = venue?.legalPolicies?.cancellationPolicy?.content || '';
  const updatedRaw = venue?.legalPolicies?.cancellationPolicy?.updatedAt;
  const formattedUpdated =
    updatedRaw && new Date(updatedRaw).getTime() <= Date.now()
      ? formatIsoTimestampToDisplayDate(updatedRaw)
      : '';
  const lastUpdated = formattedUpdated || DEFAULT_LAST_UPDATED;

  useDocumentMeta({
    title: 'Cancellation & Refund Policy',
    description:
      'Review the editable cancellation, rescheduling, and refund policy structure for Virat Palace in Yaduvansh Nagar, Shikohabad.',
  });

  const sections = [
    {
      id: 'customer-cancellation',
      heading: 'Customer-Initiated Cancellation',
      statusBadge: OWNER_CONFIRM_PENDING,
      content: (
        <>
          <p>
            If a booking host needs to cancel a confirmed celebration at{' '}
            {VENUE_IDENTITY.name}, cancellation requests must be submitted
            through the official contact channels or booking reference workflow
            established by the owner. Applicable notice windows and deduction
            rules are structured below for owner configuration:
          </p>

          <div className="overflow-x-auto rounded-lg border border-light-outline-variant">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface border-b border-light-outline-variant">
                  <th className="p-3.5 font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                    Cancellation Notice Tier
                  </th>
                  <th className="p-3.5 font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                    Notice Deadline Before Event
                  </th>
                  <th className="p-3.5 font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                    Refund / Charge Rule
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant bg-light-surface-container">
                <tr>
                  <td className="p-3.5 font-label text-label-lg text-light-on-surface">
                    Early Notice Cancellation
                  </td>
                  <td className="p-3.5 font-mono text-mono-md text-gold-text italic">
                    {OWNER_CONFIRM_PENDING}
                  </td>
                  <td className="p-3.5 font-mono text-mono-md text-gold-text italic">
                    {OWNER_CONFIRM_PENDING}
                  </td>
                </tr>
                <tr>
                  <td className="p-3.5 font-label text-label-lg text-light-on-surface">
                    Standard Notice Cancellation
                  </td>
                  <td className="p-3.5 font-mono text-mono-md text-gold-text italic">
                    {OWNER_CONFIRM_PENDING}
                  </td>
                  <td className="p-3.5 font-mono text-mono-md text-gold-text italic">
                    {OWNER_CONFIRM_PENDING}
                  </td>
                </tr>
                <tr>
                  <td className="p-3.5 font-label text-label-lg text-light-on-surface">
                    Short-Notice / Peak Date Cancellation
                  </td>
                  <td className="p-3.5 font-mono text-mono-md text-gold-text italic">
                    {OWNER_CONFIRM_PENDING}
                  </td>
                  <td className="p-3.5 font-mono text-mono-md text-gold-text italic">
                    {OWNER_CONFIRM_PENDING}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </>
      ),
    },
    {
      id: 'owner-cancellation',
      heading: 'Owner Cancellation & Unforeseen Circumstances',
      statusBadge: OWNER_CONFIRM_PENDING,
      content: (
        <>
          <p>
            In rare situations where {VENUE_IDENTITY.name} cannot host an event
            due to unforeseen structural emergencies, natural calamities,
            government directives, or administrative cancellation initiated by
            the venue, customer remedies and advance payment refund handling
            follow the owner’s confirmed policy:
          </p>
          <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Owner-Initiated Cancellation Refund Terms
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                {OWNER_CONFIRM_PENDING}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Force Majeure / Statutory Closure Policy
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                {OWNER_CONFIRM_PENDING}
              </span>
            </div>
          </div>
        </>
      ),
    },
    {
      id: 'rescheduling-policy',
      heading: 'Date Rescheduling & Postponement',
      statusBadge: OWNER_CONFIRM_PENDING,
      content: (
        <>
          <p>
            Families requesting to shift a confirmed booking to new celebration
            dates are subject to real-time calendar availability and any
            difference in seasonal or special-date pricing on the new dates.
          </p>
          <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Minimum Notice Required for Rescheduling
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                {OWNER_CONFIRM_PENDING}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Advance Credit Transfer Validity Window
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                {OWNER_CONFIRM_PENDING}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Rescheduling Administrative Charge (If Any)
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                {OWNER_CONFIRM_PENDING}
              </span>
            </div>
          </div>
        </>
      ),
    },
    {
      id: 'refund-eligibility',
      heading: 'Refund Eligibility & Deductions',
      statusBadge: OWNER_CONFIRM_PENDING,
      content: (
        <>
          <p>
            Where a booking qualifies for a full or partial refund after owner
            verification, the refundable sum depends on the confirmed advance
            paid, any non-recoverable custom arrangements already committed on
            the host’s behalf, and applicable tax/gateway rules:
          </p>
          <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Advance Payment Refund Percentage Tiers
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                {OWNER_CONFIRM_PENDING}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Custom Facility / Third-Party Commitment Deductions
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                {OWNER_CONFIRM_PENDING}
              </span>
            </div>
          </div>
        </>
      ),
    },
    {
      id: 'payment-processing',
      heading: 'Refund & Payment Processing',
      statusBadge: OWNER_CONFIRM_PENDING,
      content: (
        <>
          <p>
            Once online Razorpay advance payments and administrative refund
            workflows are active, approved online refunds are designed to be
            returned to the original payment source (or via verified bank
            settlement for offline advance receipts recorded by the owner).
          </p>
          <div className="p-4 rounded-lg bg-light-surface border border-light-outline-variant flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Estimated Refund Processing Turnaround
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                {OWNER_CONFIRM_PENDING}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Payment Gateway / Bank Fee Handling
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                {OWNER_CONFIRM_PENDING}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface">
                Cancellation Request Contact Channel
              </span>
              <span className="font-mono text-mono-md text-gold-text italic">
                {OWNER_CONFIRM_PENDING}
              </span>
            </div>
          </div>
        </>
      ),
    },
  ];

  return (
    <LegalDocumentLayout
      breadcrumbLabel="Cancellation & Refund Policy"
      eyebrow="Booking Changes & Refunds"
      title="Cancellation & Refund Policy"
      lastUpdated={lastUpdated}
      customContent={customContent}
      description={`Editable policy framework covering booking cancellations, date rescheduling, and refund processing for ${VENUE_IDENTITY.name}.`}
      reviewBadgeText={OWNER_CONFIRM_PENDING}
      reviewNoticeTitle="Editable Policy Template — Commercial Rules To Be Confirmed by Owner"
      reviewNoticeBody="No refund percentages, notice deadlines, or cancellation charges have been invented on this page. Every commercial tier below is marked 'To be confirmed by owner' and will be populated from the owner's official Website Settings before online advance bookings go live."
      sections={sections}
    />
  );
}
