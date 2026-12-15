import {
  Accessibility,
  ArrowRight,
  BadgeCheck,
  BedDouble,
  Calendar,
  CalendarCheck,
  Car,
  Handshake,
  Headphones,
  Images,
  MessageSquareQuote,
  ReceiptText,
  ShieldCheck,
  Snowflake,
  Sofa,
  Trees,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { CONFIG_PENDING, VENUE_IDENTITY } from '../../config/venueInfo';
import Button from '../../components/common/Button';
import SectionHeading from '../../components/common/SectionHeading';
import ImageCard from '../../components/common/ImageCard';
import FeatureCard from '../../components/common/FeatureCard';
import CtaBanner from '../../components/common/CtaBanner';

const CREDENTIAL_ITEMS = [
  {
    icon: Users,
    value: VENUE_IDENTITY.specs.guestCapacity || CONFIG_PENDING,
    label: 'Lawn & Banquet Capacity',
    isPending: !VENUE_IDENTITY.specs.guestCapacity,
  },
  {
    icon: BedDouble,
    value: VENUE_IDENTITY.specs.guestRooms || CONFIG_PENDING,
    label: 'AC Rooms & Guest Stay',
    isPending: !VENUE_IDENTITY.specs.guestRooms,
  },
  {
    icon: Car,
    value: VENUE_IDENTITY.specs.parkingCapacity || CONFIG_PENDING,
    label: 'Dedicated Parking',
    isPending: !VENUE_IDENTITY.specs.parkingCapacity,
  },
  {
    icon: BadgeCheck,
    value: '100% Exclusive',
    label: 'One Celebration at a Time',
    isPending: false,
  },
];

const FEATURED_SPACES = [
  {
    title: 'Interior Banquet Hall',
    description:
      'Spacious air-conditioned hall with crystal chandeliers, polished marble flooring, and versatile seating.',
    imageSrc: '/assets/images/gallery-banquet-hall.jpg',
    imageAlt: 'Grand indoor banquet hall with crystal chandeliers at Virat Palace',
  },
  {
    title: 'Royal Wedding Stage',
    description:
      'Bespoke floral mandaps and warm champagne gold backdrops crafted for memorable ceremonies.',
    imageSrc: '/assets/images/gallery-wedding-stage.jpg',
    imageAlt: 'Decorated royal wedding stage and floral mandap',
  },
  {
    title: 'Guest House Suites',
    description:
      'Serene air-conditioned guest rooms designed for visiting family members and elders.',
    imageSrc: '/assets/images/gallery-guest-suite.svg',
    imageAlt: 'Air-conditioned guest house bedroom suite at Virat Palace',
  },
  {
    title: 'Garden & Lawn',
    description:
      'Expansive manicured lawns illuminated under warm festoon evening lights.',
    imageSrc: '/assets/images/gallery-garden-lawn.jpg',
    imageAlt: 'Manicured outdoor wedding lawn at golden hour',
  },
];

const EVENT_HIGHLIGHTS = [
  {
    eyebrow: 'Full Estate Access',
    title: 'Marriage & Wedding',
    description:
      'Single-day or multi-day wedding celebrations with access to the lawn, banquet hall, stage, and guest rooms.',
    imageSrc: '/assets/images/event-marriage.svg',
    imageAlt: 'Grand Indian wedding ceremony setup at Virat Palace',
  },
  {
    eyebrow: 'Intimate & Regal',
    title: 'Engagement & Ring Ceremony',
    description:
      'Elegant indoor hall or courtyard celebration with custom stage backdrop, sofa seating, and dining hospitality.',
    imageSrc: '/assets/images/event-engagement.jpg',
    imageAlt: 'Engagement and ring ceremony setup inside banquet hall',
  },
  {
    eyebrow: 'Family & Corporate',
    title: 'Anniversaries & Galas',
    description:
      'Silver jubilees, milestone birthdays, family functions, and corporate gatherings with full dining support.',
    imageSrc: '/assets/images/event-anniversary-gala.svg',
    imageAlt: 'Anniversary and corporate gala banquet dining setup',
  },
];

const FACILITY_HIGHLIGHTS = [
  {
    icon: BedDouble,
    title: 'AC Rooms & Guest Suites',
    description:
      'Clean attached rooms equipped with mattresses, blankets, and comfortable family stay amenities.',
  },
  {
    icon: Sofa,
    title: 'Sofas, Chairs & Tables',
    description:
      'On-site royal sofa sets, banquet chairs, and dining tables arranged to match your celebration layout.',
  },
  {
    icon: UtensilsCrossed,
    title: 'Dedicated Kitchen Setup',
    description:
      'Hygienic catering preparation zone with commercial kitchen equipment and water supply.',
  },
  {
    icon: Snowflake,
    title: 'Cooling & Power Support',
    description:
      'Air conditioning, ceiling fans, and reliable backup arrangements for uninterrupted festivities.',
  },
  {
    icon: Trees,
    title: 'Lush Lawn & Lighting',
    description:
      'Well-maintained outdoor garden paired with warm architectural illumination for evening receptions.',
  },
  {
    icon: Car,
    title: 'Dedicated Parking Area',
    description:
      'Organized guest vehicle parking within the venue premises in Yaduvansh Nagar, Shikohabad.',
  },
];

const PROMISE_PILLARS = [
  {
    icon: ReceiptText,
    title: 'Transparent, Clear Pricing',
    description:
      'Every date rate, facility add-on, and advance payment milestone is itemized upfront—no hidden surprises.',
  },
  {
    icon: ShieldCheck,
    title: 'Complete Family Privacy',
    description:
      'We host one celebration per booking window so your guests never share halls, lawns, or parking.',
  },
  {
    icon: Headphones,
    title: 'Owner-Guided Visits',
    description:
      'Schedule a personal tour with the property owner to walk the grounds, inspect rooms, and plan your setup.',
  },
];

export default function HomePage() {
  return (
    <>
      {/* 1. Cinematic Hero Section & Quick Venue Credentials Strip */}
      <section className="relative bg-light-primary overflow-hidden">
        <div className="relative min-h-[560px] lg:min-h-[660px] flex items-center">
          <img
            src="/assets/images/hero-courtyard.jpg"
            alt="Illuminated courtyard and royal wedding mandap at Virat Palace at twilight"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-royal-navy/70" aria-hidden="true" />

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 w-full">
            <div className="max-w-3xl flex flex-col gap-6">
              <div className="inline-flex items-center gap-2 self-start px-3.5 py-1.5 rounded-full bg-royal-navy/80 border border-champagne-gold">
                <span className="w-2 h-2 rounded-full bg-champagne-gold" aria-hidden="true" />
                <span className="font-label text-label-sm text-pure-white uppercase tracking-wider">
                  {VENUE_IDENTITY.tagline}
                </span>
              </div>

              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-pure-white text-balance">
                Celebrate Your Special Moments at Virat Palace.
              </h1>

              <p className="font-body text-body-lg text-ivory max-w-2xl text-pretty">
                A premier Indian marriage home and event venue in{' '}
                {VENUE_IDENTITY.location.locality}, {VENUE_IDENTITY.location.city},{' '}
                {VENUE_IDENTITY.location.state}—crafted for grand weddings, sacred
                ceremonies, and cherished family celebrations with landscaped lawns,
                an indoor banquet hall, and guest rooms.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Button
                  to="/booking"
                  variant="secondary"
                  size="lg"
                  icon={Calendar}
                >
                  Check Availability
                </Button>

                <Button
                  href="#gallery"
                  variant="outline-light"
                  size="lg"
                  iconRight={ArrowRight}
                >
                  Explore Venue
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Venue Credentials Strip */}
        <div className="bg-light-surface-container border-b border-light-outline-variant">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {CREDENTIAL_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="flex items-center gap-3">
                    <Icon
                      className="w-7 h-7 text-gold-text shrink-0"
                      aria-hidden="true"
                    />
                    <div className="flex flex-col">
                      <span
                        className={`font-body text-title-md tabular-nums ${
                          item.isPending
                            ? 'text-light-on-surface-variant italic text-body-md'
                            : 'text-light-on-surface'
                        }`}
                      >
                        {item.value}
                      </span>
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        {item.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 2. About Virat Palace Section */}
      <section id="about" className="py-16 lg:py-24 bg-light-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6">
              <div className="rounded-xl overflow-hidden border border-light-outline-variant shadow-ambient bg-light-surface-container">
                <img
                  src="/assets/images/about-courtyard.jpg"
                  alt="Sunlit royal courtyard and arched colonnades of Virat Palace"
                  loading="lazy"
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col gap-5">
              <span className="font-label text-label-sm text-gold-text uppercase tracking-widest">
                About Virat Palace
              </span>
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                A Sanctuary of Royal Indian Hospitality
              </h2>
              <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
                Designed around the warmth of traditional Indian family celebrations,
                Virat Palace in Yaduvansh Nagar, Shikohabad blends timeless palace
                architecture with thoughtful comfort—ensuring privacy, serenity, and
                attentive care for guests of every generation.
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                From morning haldi rituals in the sunlit courtyard to grand evening
                receptions beneath the stars, every corner of Virat Palace is
                maintained with pride and personal oversight.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <FeatureCard
                  variant="highlight"
                  icon={Accessibility}
                  title="Elder-Friendly Design"
                  description="Accessible ground layouts & serene seating lounges."
                />
                <FeatureCard
                  variant="highlight"
                  icon={Handshake}
                  title="Personal Host Care"
                  description="Direct coordination with our owner & venue team."
                />
              </div>

              <div className="pt-2">
                <Button
                  to="/owner-profile"
                  variant="tertiary"
                  size="md"
                  iconRight={ArrowRight}
                >
                  Meet the Owner &amp; Story
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Featured Gallery Section */}
      <section
        id="gallery"
        className="py-16 lg:py-24 bg-light-surface-container-low border-y border-light-outline-variant"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <SectionHeading
            eyebrow="Featured Spaces"
            title="Glimpses of Virat Palace"
            actionLabel="View Full Gallery"
            actionTo="/gallery"
            actionIcon={Images}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
            {FEATURED_SPACES.map((space) => (
              <ImageCard
                key={space.title}
                imageSrc={space.imageSrc}
                imageAlt={space.imageAlt}
                title={space.title}
                description={space.description}
                zoomOnHover
              />
            ))}
          </div>
        </div>
      </section>

      {/* 4. Event Categories Section */}
      <section id="events" className="py-16 lg:py-24 bg-light-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <SectionHeading
            align="center"
            eyebrow="Celebrations We Host"
            title="Tailored for Every Milestone"
            description="Pricing is dynamically configured by the owner based on your selected dates, seasonal preferences, and guest requirements."
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
            {EVENT_HIGHLIGHTS.map((event) => (
              <ImageCard
                key={event.title}
                eyebrow={event.eyebrow}
                title={event.title}
                description={event.description}
                imageSrc={event.imageSrc}
                imageAlt={event.imageAlt}
                footer={
                  <>
                    <Button to="/booking" variant="primary" size="sm">
                      Book Now
                    </Button>
                    <Button to="/events-pricing" variant="outline" size="sm">
                      View Details
                    </Button>
                  </>
                }
              />
            ))}
          </div>
        </div>
      </section>

      {/* 5. Facilities & Amenities Highlights */}
      <section
        id="facilities"
        className="py-16 lg:py-24 bg-light-surface-container-low border-y border-light-outline-variant"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <SectionHeading
            eyebrow="Property Amenities"
            title="Thoughtful Facilities for Effortless Hosting"
            actionLabel="Explore All Facilities"
            actionTo="/facilities"
            actionIcon={ArrowRight}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FACILITY_HIGHLIGHTS.map((facility) => (
              <FeatureCard
                key={facility.title}
                variant="amenity"
                icon={facility.icon}
                title={facility.title}
                description={facility.description}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 6. Why Choose Virat Palace Section (Royal Navy Anchor) */}
      <section className="py-16 lg:py-24 bg-light-primary text-light-on-primary">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <SectionHeading
              theme="dark"
              eyebrow="The Virat Palace Promise"
              title="Why Families Trust Us With Their Most Important Days"
            />
            <Button
              to="/booking"
              variant="secondary"
              size="lg"
              icon={CalendarCheck}
              className="self-start lg:self-auto shrink-0"
            >
              Check Live Calendar
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PROMISE_PILLARS.map((pillar) => (
              <FeatureCard
                key={pillar.title}
                variant="promise"
                icon={pillar.icon}
                title={pillar.title}
                description={pillar.description}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 7. Guest Stories Section (Owner-Configurable — No Fabricated Reviews) */}
      <section className="py-16 lg:py-24 bg-light-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <SectionHeading
            align="center"
            eyebrow="Guest Stories"
            title="Memories Shared by Our Families"
          />

          <div className="max-w-2xl mx-auto w-full bg-light-surface-container rounded-lg border border-light-outline-variant p-8 shadow-ambient text-center flex flex-col items-center gap-4">
            <div className="w-12 h-12 rounded-md bg-light-secondary-container flex items-center justify-center">
              <MessageSquareQuote
                className="w-6 h-6 text-light-on-secondary-container"
                aria-hidden="true"
              />
            </div>
            <h3 className="font-title text-title-lg text-light-on-surface">
              Verified Family Stories
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              {CONFIG_PENDING} — Verified celebration stories and family reviews
              will be published here directly by the Virat Palace owner.
            </p>
            <Button to="/schedule-meeting" variant="tertiary" size="sm">
              Visit Venue in Person
            </Button>
          </div>
        </div>
      </section>

      {/* 8. Booking & Contact Quick Action Banner */}
      <CtaBanner />
    </>
  );
}
