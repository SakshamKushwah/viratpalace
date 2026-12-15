import {
  Calendar,
  Clock,
  Handshake,
  Landmark,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ReceiptText,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import { CONFIG_PENDING } from '../../config/venueInfo';
import { useVenueData } from '../../context/VenueDataContext';
import PageHero from '../../components/common/PageHero';
import SectionHeading from '../../components/common/SectionHeading';
import FeatureCard from '../../components/common/FeatureCard';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import CtaBanner from '../../components/common/CtaBanner';

const HOST_COMMITMENTS = [
  {
    icon: Handshake,
    title: 'Personal Venue Walkthroughs',
    description:
      'Tour the banquet hall, lawn, rooms, and kitchen directly with the host to plan your ceremony flow comfortably.',
  },
  {
    icon: ReceiptText,
    title: 'Clear, Honest Quotations',
    description:
      'Discuss single-day or multi-day celebration dates, optional inventory, and custom requirements transparently.',
  },
  {
    icon: ShieldCheck,
    title: 'Attentive Celebration Oversight',
    description:
      'Dedicated coordination ensures cleanliness, guest comfort, and smooth logistics throughout your family occasion.',
  },
];

export default function OwnerProfilePage() {
  useDocumentMeta({
    title: 'Owner Profile',
    description:
      'Meet the owner and host of Virat Palace in Yaduvansh Nagar, Shikohabad, Uttar Pradesh, and schedule an in-person consultation.',
  });

  const { venue } = useVenueData();
  const ownerName = venue.ownerProfile?.name || null;
  const ownerBio = venue.ownerProfile?.bio || null;

  const contactItems = [
    {
      icon: Phone,
      label: 'Direct Contact Number',
      value: venue.contact.phone,
    },
    {
      icon: MessageCircle,
      label: 'WhatsApp Contact',
      value: venue.contact.whatsapp,
    },
    {
      icon: Mail,
      label: 'Email Address',
      value: venue.contact.email,
    },
    {
      icon: Clock,
      label: 'Visiting Hours',
      value: venue.contact.visitingHours,
    },
  ];

  return (
    <>
      <PageHero
        breadcrumbLabel="Owner Profile"
        eyebrow="Personal Host Leadership"
        title="Meet the Host Behind Virat Palace"
        description={`At ${venue.name} in ${venue.location.locality}, ${venue.location.city}, every family celebration is welcomed with personal attention and dignified hospitality.`}
        actions={
          <>
            <Button
              to="/schedule-meeting"
              variant="secondary"
              size="lg"
              icon={Calendar}
            >
              Schedule a Meeting
            </Button>
            <Button
              to="/contact"
              variant="outline-light"
              size="lg"
              icon={MapPin}
            >
              Contact &amp; Location
            </Button>
          </>
        }
      />

      {/* Owner Introduction Card */}
      <section className="py-16 lg:py-24 bg-light-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-6 sm:p-10 lg:p-12 shadow-ambient grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Dignified Portrait Placeholder (No Fake Stock Portrait) */}
            <div className="lg:col-span-5">
              <div className="aspect-[4/5] w-full rounded-xl bg-light-primary border-2 border-champagne-gold/70 p-8 flex flex-col items-center justify-center text-center gap-5 relative overflow-hidden">
                <div className="w-24 h-24 rounded-full bg-light-primary-container border-2 border-champagne-gold flex items-center justify-center">
                  <UserRound
                    className="w-12 h-12 text-champagne-gold"
                    aria-hidden="true"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="font-headline text-title-lg text-pure-white">
                    Owner Photograph
                  </span>
                  <span className="font-mono text-mono-md text-champagne-gold italic">
                    {CONFIG_PENDING}
                  </span>
                </div>
                <p className="font-body text-body-md text-ivory/80 max-w-xs">
                  The verified portrait of the Virat Palace owner will appear
                  here once uploaded via the Profile Management dashboard.
                </p>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-light-primary-container border border-champagne-gold/40">
                  <Landmark
                    className="w-3.5 h-3.5 text-champagne-gold"
                    aria-hidden="true"
                  />
                  <span className="font-label text-label-sm text-ivory uppercase tracking-wider">
                    {venue.name}
                  </span>
                </div>
              </div>
            </div>

            {/* Owner Details, Bio & Contact Grid */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <span className="font-label text-label-sm text-gold-text uppercase tracking-widest">
                  Owner &amp; Venue Host
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
                    {ownerName || 'Owner Name:'}
                  </h2>
                  {!ownerName ? (
                    <Badge variant="pending">{CONFIG_PENDING}</Badge>
                  ) : null}
                </div>
                <span className="font-body text-title-md text-light-on-surface-variant">
                  Proprietor &amp; Host • {venue.name}, {venue.location.city}
                </span>
              </div>

              {/* Biography Section */}
              <div className="p-5 rounded-lg bg-light-surface border border-light-outline-variant flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Owner Biography &amp; Welcome Message
                  </span>
                  {!ownerBio ? (
                    <span className="font-mono text-mono-md text-gold-text italic">
                      {CONFIG_PENDING}
                    </span>
                  ) : null}
                </div>
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                  {ownerBio ||
                    'The owner’s personal introduction, hospitality background, and welcome note for families visiting Virat Palace will be configured directly from the Admin Profile settings—ensuring every detail shared here is genuine and verified.'}
                </p>
              </div>

              {/* Verified Venue Address */}
              <div className="p-4 rounded-lg bg-light-secondary-container/45 border border-champagne-gold/50 flex items-start gap-3">
                <MapPin
                  className="w-5 h-5 text-gold-text shrink-0 mt-1"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-label-sm text-gold-text uppercase tracking-wider">
                    Verified Venue Address
                  </span>
                  <span className="font-body text-title-md text-light-on-surface">
                    {venue.location.fullAddress}
                  </span>
                </div>
              </div>

              {/* Configurable Contact & Visiting Hours Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {contactItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="p-4 rounded-lg bg-light-surface-container-low border border-light-outline-variant flex items-start gap-3"
                    >
                      <Icon
                        className="w-5 h-5 text-gold-text shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="flex flex-col gap-1 min-w-0">
                        <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                          {item.label}
                        </span>
                        <span className="font-mono text-mono-md text-gold-text italic break-words">
                          {item.value || CONFIG_PENDING}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Button
                  to="/schedule-meeting"
                  variant="primary"
                  size="lg"
                  icon={Calendar}
                >
                  Schedule a Meeting with the Owner
                </Button>
                <Button to="/contact" variant="tertiary" size="lg">
                  Send an Enquiry
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Host Commitments */}
      <section className="py-16 lg:py-24 bg-light-surface-container-low border-t border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <SectionHeading
            align="center"
            eyebrow="Personal Assurance"
            title="What to Expect When You Meet With Us"
            description="Every family milestone begins with an unhurried conversation and a transparent walkthrough of Virat Palace."
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {HOST_COMMITMENTS.map((item) => (
              <FeatureCard
                key={item.title}
                variant="amenity"
                icon={item.icon}
                title={item.title}
                description={item.description}
              />
            ))}
          </div>
        </div>
      </section>

      <CtaBanner />
    </>
  );
}
