import {
  Accessibility,
  ArrowRight,
  BadgeCheck,
  BedDouble,
  Calendar,
  Car,
  Compass,
  Handshake,
  Images,
  Landmark,
  MapPin,
  Maximize2,
  ReceiptText,
  Trees,
  Users,
} from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import { CONFIG_PENDING, VENUE_IDENTITY } from '../../config/venueInfo';
import PageHero from '../../components/common/PageHero';
import SectionHeading from '../../components/common/SectionHeading';
import FeatureCard from '../../components/common/FeatureCard';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import CtaBanner from '../../components/common/CtaBanner';

const VENUE_SPECIFICATIONS = [
  {
    icon: Users,
    label: 'Indoor Banquet Hall Capacity',
    value: VENUE_IDENTITY.specs.guestCapacity,
  },
  {
    icon: Trees,
    label: 'Outdoor Lawn Capacity',
    value: null,
  },
  {
    icon: Maximize2,
    label: 'Total Property Area',
    value: null,
  },
  {
    icon: BedDouble,
    label: 'Air-Conditioned Guest Rooms',
    value: VENUE_IDENTITY.specs.guestRooms,
  },
  {
    icon: Car,
    label: 'On-Site Parking Capacity',
    value: VENUE_IDENTITY.specs.parkingCapacity,
  },
  {
    icon: BadgeCheck,
    label: 'Celebration Exclusivity',
    value: 'One Family Event at a Time',
  },
];

const VALUE_PILLARS = [
  {
    icon: MapPin,
    title: 'Convenient Yaduvansh Nagar Setting',
    description:
      'Located in Yaduvansh Nagar, Shikohabad, Uttar Pradesh, offering straightforward access for local hosts and visiting outstation relatives.',
  },
  {
    icon: ReceiptText,
    title: 'Transparent Pricing Structure',
    description:
      'Every event rate, seasonal rule, optional facility charge, and advance booking amount is itemized clearly without hidden surprises.',
  },
  {
    icon: Accessibility,
    title: 'Multi-Generational Comfort',
    description:
      'Thoughtful ground-level movement, serene seating zones, and on-site guest stay rooms keep elders and children comfortable throughout long ceremonies.',
  },
  {
    icon: Handshake,
    title: 'Direct Owner Involvement',
    description:
      'From your initial venue walkthrough to celebration day logistics, you coordinate directly with the Virat Palace owner and dedicated staff.',
  },
];

export default function AboutPage() {
  useDocumentMeta({
    title: 'About Virat Palace',
    description:
      'Learn about Virat Palace, a premier marriage home and celebration venue in Yaduvansh Nagar, Shikohabad, Uttar Pradesh.',
  });

  return (
    <>
      <PageHero
        breadcrumbLabel="About Virat Palace"
        eyebrow="Heritage & Hospitality"
        title="A Sanctuary Built for Family Milestones"
        description={`Located in ${VENUE_IDENTITY.location.fullAddress}, ${VENUE_IDENTITY.name} brings together traditional Indian warmth, private architectural spaces, and attentive host care.`}
        actions={
          <>
            <Button
              to="/schedule-meeting"
              variant="secondary"
              size="lg"
              icon={Calendar}
            >
              Schedule a Venue Visit
            </Button>
            <Button
              to="/gallery"
              variant="outline-light"
              size="lg"
              icon={Images}
            >
              Explore Photo Gallery
            </Button>
          </>
        }
      />

      {/* 1. Story & Hospitality Philosophy */}
      <section className="py-16 lg:py-24 bg-light-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6 flex flex-col gap-6">
              <div className="rounded-xl overflow-hidden border border-light-outline-variant shadow-ambient bg-light-surface-container">
                <img
                  src="/assets/images/about-courtyard.jpg"
                  alt="Sunlit royal courtyard and arched colonnades at Virat Palace"
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
              <div className="p-5 rounded-lg bg-light-surface-container border border-light-outline-variant flex items-start gap-3.5">
                <Landmark
                  className="w-6 h-6 text-gold-text shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1">
                  <span className="font-headline text-title-lg text-light-on-surface">
                    “{VENUE_IDENTITY.tagline}”
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                    {VENUE_IDENTITY.name} • {VENUE_IDENTITY.location.city}
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col gap-5">
              <span className="font-label text-label-sm text-gold-text uppercase tracking-widest">
                Our Story &amp; Vision
              </span>
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                Crafted Around Privacy, Warmth, and Dignified Hosting
              </h2>
              <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
                Indian weddings and family celebrations are deeply personal
                occasions where three generations gather under one roof. Virat
                Palace was envisioned as a calm, refined celebration home in
                Shikohabad where your family enjoys undivided privacy rather than
                sharing spaces with unrelated crowds.
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                Whether hosting daytime rituals in the sunlit courtyard, formal
                stage ceremonies inside the air-conditioned banquet hall, or
                evening receptions across the illuminated lawn, every zone flows
                naturally so hosts can focus on welcoming their guests.
              </p>

              <div className="p-4 rounded-lg bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Extended Venue History &amp; Founder Note
                  </span>
                  <Badge variant="pending">{CONFIG_PENDING}</Badge>
                </div>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Additional founder narrative and milestone highlights can be
                  personalized directly by the owner from the Website Settings
                  panel.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Button
                  to="/owner-profile"
                  variant="primary"
                  size="md"
                  iconRight={ArrowRight}
                >
                  View Owner Profile
                </Button>
                <Button to="/facilities" variant="tertiary" size="md">
                  Inspect All Facilities
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Venue Specifications */}
      <section className="py-16 lg:py-24 bg-light-surface-container-low border-y border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <SectionHeading
            align="center"
            eyebrow="Property Overview"
            title="Venue Specifications at a Glance"
            description="Exact capacities and room counts are maintained dynamically by the venue owner to ensure complete accuracy."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {VENUE_SPECIFICATIONS.map((spec) => {
              const Icon = spec.icon;
              const isConfigured = Boolean(spec.value);
              return (
                <div
                  key={spec.label}
                  className="bg-light-surface-container rounded-lg border border-light-outline-variant p-6 shadow-ambient flex items-start gap-4"
                >
                  <div className="w-12 h-12 rounded-md bg-light-secondary-container flex items-center justify-center shrink-0">
                    <Icon
                      className="w-6 h-6 text-light-on-secondary-container"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                      {spec.label}
                    </span>
                    {isConfigured ? (
                      <span className="font-title text-title-lg text-light-on-surface">
                        {spec.value}
                      </span>
                    ) : (
                      <span className="font-mono text-mono-md text-gold-text italic">
                        {CONFIG_PENDING}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Why Families Choose Virat Palace */}
      <section className="py-16 lg:py-24 bg-light-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <SectionHeading
            eyebrow="Our Commitments"
            title="Why Families Choose Virat Palace"
            description="Built around reliability, clarity, and gracious hospitality for hosts across Shikohabad and neighboring districts."
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {VALUE_PILLARS.map((pillar) => (
              <FeatureCard
                key={pillar.title}
                variant="amenity"
                icon={pillar.icon}
                title={pillar.title}
                description={pillar.description}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 4. Location Advantage (Royal Navy Band) */}
      <section className="py-16 lg:py-24 bg-light-primary text-light-on-primary">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 flex flex-col gap-5">
              <span className="font-label text-label-sm text-light-secondary uppercase tracking-widest">
                Location &amp; Connectivity
              </span>
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-pure-white text-balance">
                Welcoming Guests in Yaduvansh Nagar, Shikohabad
              </h2>
              <p className="font-body text-body-lg text-ivory text-pretty">
                Positioned in Yaduvansh Nagar, Shikohabad, Uttar Pradesh, Virat
                Palace offers a recognizable destination for wedding processions
                (baraat), family vehicles, and outstation guests arriving from
                nearby towns and highways.
              </p>
              <div className="p-5 rounded-lg bg-light-primary-container border border-light-secondary/30 flex items-start gap-3.5">
                <Compass
                  className="w-6 h-6 text-light-secondary shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1">
                  <span className="font-body text-title-md text-pure-white">
                    {VENUE_IDENTITY.location.fullAddress}
                  </span>
                  <span className="font-body text-body-md text-ivory/80">
                    Detailed street landmarks, PIN code, and interactive map
                    directions: <em className="text-light-secondary">{CONFIG_PENDING}</em>
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Button
                  to="/contact"
                  variant="secondary"
                  size="md"
                  icon={MapPin}
                >
                  Contact &amp; Directions
                </Button>
                <Button
                  to="/events-pricing"
                  variant="outline-light"
                  size="md"
                  iconRight={ArrowRight}
                >
                  Explore Events &amp; Pricing
                </Button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-xl overflow-hidden border border-champagne-gold/40 bg-light-primary-container">
                <img
                  src="/assets/images/hero-courtyard.jpg"
                  alt="Evening twilight view of Virat Palace courtyard"
                  loading="lazy"
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <CtaBanner />
    </>
  );
}
