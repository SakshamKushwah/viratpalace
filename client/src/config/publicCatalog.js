import {
  Armchair,
  Bed,
  BedDouble,
  Building2,
  CalendarHeart,
  Car,
  Crown,
  Fan,
  Gem,
  Layers,
  PartyPopper,
  Sofa,
  Sparkles,
  Table2,
  Users,
  UtensilsCrossed,
} from 'lucide-react';

/**
 * Strict 9 Gallery Categories defined in PRD Section 4.1
 */
export const GALLERY_CATEGORIES = [
  'Exterior',
  'Interior Hall',
  'Stage',
  'Rooms',
  'Kitchen',
  'Lawn and Garden',
  'Furniture',
  'Decoration',
  'Other',
];

/**
 * Curated initial visual showcase mapped strictly to existing local assets.
 * Categories without uploaded photography remain empty until configured by the owner.
 */
export const GALLERY_ITEMS = [
  {
    id: 'gal-exterior-twilight',
    title: 'Twilight Courtyard & Mandap View',
    caption:
      'Evening architectural illumination across the central courtyard and celebration mandap.',
    category: 'Exterior',
    imageSrc: '/assets/images/hero-courtyard.jpg',
    imageAlt:
      'Illuminated courtyard and royal wedding mandap at Virat Palace at twilight',
  },
  {
    id: 'gal-exterior-daylight',
    title: 'Sunlit Arched Colonnades',
    caption:
      'Daytime view of the sandstone arches and open courtyard suited for daytime haldi and welcome rituals.',
    category: 'Exterior',
    imageSrc: '/assets/images/about-courtyard.jpg',
    imageAlt: 'Sunlit royal courtyard and arched colonnades of Virat Palace',
  },
  {
    id: 'gal-hall-main',
    title: 'Indoor Banquet Hall',
    caption:
      'Air-conditioned indoor hall with crystal chandeliers, marble flooring, and clear sightlines.',
    category: 'Interior Hall',
    imageSrc: '/assets/images/gallery-banquet-hall.jpg',
    imageAlt: 'Grand indoor banquet hall with crystal chandeliers at Virat Palace',
  },
  {
    id: 'gal-hall-gala',
    title: 'Banquet Dining & Gala Layout',
    caption:
      'Architectural dining configuration designed for family receptions, anniversaries, and formal dinners.',
    category: 'Interior Hall',
    imageSrc: '/assets/images/event-anniversary-gala.svg',
    imageAlt: 'Anniversary and gala banquet layout illustration at Virat Palace',
  },
  {
    id: 'gal-stage-mandap',
    title: 'Royal Wedding Stage & Mandap',
    caption:
      'Elevated stage featuring champagne gold drapery, floral garlands, and ceremonial seating.',
    category: 'Stage',
    imageSrc: '/assets/images/gallery-wedding-stage.jpg',
    imageAlt: 'Decorated royal wedding stage and floral mandap',
  },
  {
    id: 'gal-rooms-suite',
    title: 'Guest House Accommodation',
    caption:
      'Private air-conditioned guest rooms reserved for family members and outstation elders.',
    category: 'Rooms',
    imageSrc: '/assets/images/gallery-guest-suite.svg',
    imageAlt: 'Guest house suite illustration at Virat Palace',
  },
  {
    id: 'gal-lawn-golden',
    title: 'Manicured Garden & Evening Lawn',
    caption:
      'Open landscaped garden space framed by heritage boundary arches and warm festoon lighting.',
    category: 'Lawn and Garden',
    imageSrc: '/assets/images/gallery-garden-lawn.jpg',
    imageAlt: 'Manicured outdoor wedding lawn at golden hour',
  },
  {
    id: 'gal-decor-engagement',
    title: 'Floral Ring Ceremony Backdrop',
    caption:
      'Custom floral stage styling, warm candlelight tables, and tufted sofa seating for intimate ceremonies.',
    category: 'Decoration',
    imageSrc: '/assets/images/event-engagement.jpg',
    imageAlt: 'Engagement and ring ceremony floral decoration setup',
  },
  {
    id: 'gal-decor-mandap-motif',
    title: 'Traditional Mandap Canopy Concept',
    caption:
      'Ceremonial mandap layout designed for sacred wedding pheras and family gatherings.',
    category: 'Decoration',
    imageSrc: '/assets/images/event-marriage.svg',
    imageAlt: 'Traditional wedding mandap architectural plate',
  },
];

/**
 * Strict 10 Facility & Inventory Categories defined in PRD Section 5.1
 */
export const FACILITY_CATEGORIES = [
  'Sofas',
  'Chairs',
  'Tables',
  'Blankets',
  'Mattresses',
  'Kitchen Equipment',
  'Rooms',
  'AC and Fans',
  'Parking',
  'Other facilities',
];

/**
 * Dynamic facility & inventory placeholders.
 * Quantities and additional charges are intentionally uninvented (null)
 * so the UI displays "To be configured by owner".
 */
export const FACILITY_ITEMS = [
  {
    id: 'fac-rooms',
    name: 'AC Guest Rooms & Family Suites',
    category: 'Rooms',
    group: 'infrastructure',
    icon: BedDouble,
    imageSrc: '/assets/images/gallery-guest-suite.svg',
    description:
      'Private on-site rooms with attached washrooms so close relatives and elders can rest comfortably steps away from the ceremonies.',
    quantity: null,
    additionalCharge: null,
    selectableAddon: true,
  },
  {
    id: 'fac-sofas',
    name: 'Royal Stage & Lounge Sofas',
    category: 'Sofas',
    group: 'inventory',
    icon: Sofa,
    imageSrc: '/assets/images/gallery-wedding-stage.jpg',
    description:
      'Upholstered ceremonial stage sofas and comfortable family lounge seating sets arranged for VIP guests and elders.',
    quantity: null,
    additionalCharge: null,
    selectableAddon: true,
  },
  {
    id: 'fac-chairs',
    name: 'Banquet & Lawn Guest Chairs',
    category: 'Chairs',
    group: 'inventory',
    icon: Armchair,
    imageSrc: '/assets/images/gallery-banquet-hall.jpg',
    description:
      'Uniform banquet seating suitable for indoor ceremonies, stage viewing, and outdoor lawn receptions.',
    quantity: null,
    additionalCharge: null,
    selectableAddon: true,
  },
  {
    id: 'fac-tables',
    name: 'Dining & Buffet Service Tables',
    category: 'Tables',
    group: 'inventory',
    icon: Table2,
    imageSrc: '/assets/images/event-engagement.jpg',
    description:
      'Round dining tables and buffet counters configured according to your catering and guest seating plan.',
    quantity: null,
    additionalCharge: null,
    selectableAddon: true,
  },
  {
    id: 'fac-mattresses',
    name: 'Extra Guest Mattresses',
    category: 'Mattresses',
    group: 'inventory',
    icon: Bed,
    imageSrc: null,
    description:
      'Clean floor and room bedding mattresses available for extended multi-day wedding stays and family groups.',
    quantity: null,
    additionalCharge: null,
    selectableAddon: true,
  },
  {
    id: 'fac-blankets',
    name: 'Fresh Blankets & Winter Bedding',
    category: 'Blankets',
    group: 'inventory',
    icon: Layers,
    imageSrc: null,
    description:
      'Warm blankets and clean bedding linen stocked for overnight winter wedding celebrations.',
    quantity: null,
    additionalCharge: null,
    selectableAddon: true,
  },
  {
    id: 'fac-kitchen',
    name: 'Commercial Catering Kitchen & Equipment',
    category: 'Kitchen Equipment',
    group: 'infrastructure',
    icon: UtensilsCrossed,
    imageSrc: null,
    description:
      'Dedicated culinary preparation zone with water access, wash areas, and commercial kitchen equipment options for your halwai or caterer.',
    quantity: null,
    additionalCharge: null,
    selectableAddon: true,
  },
  {
    id: 'fac-cooling',
    name: 'Air Conditioning, Fans & Power Support',
    category: 'AC and Fans',
    group: 'infrastructure',
    icon: Fan,
    imageSrc: null,
    description:
      'Indoor hall climate control, room air conditioning, ceiling fans, and power backup arrangements.',
    quantity: null,
    additionalCharge: null,
    selectableAddon: true,
  },
  {
    id: 'fac-parking',
    name: 'On-Site Guest Vehicle Parking',
    category: 'Parking',
    group: 'infrastructure',
    icon: Car,
    imageSrc: null,
    description:
      'Dedicated parking space at Virat Palace in Yaduvansh Nagar, Shikohabad for family and guest vehicles.',
    quantity: null,
    additionalCharge: null,
    selectableAddon: false,
  },
  {
    id: 'fac-other',
    name: ' Courtyard, Lawn & Stage Utilities',
    category: 'Other facilities',
    group: 'infrastructure',
    icon: Sparkles,
    imageSrc: '/assets/images/gallery-garden-lawn.jpg',
    description:
      'Exclusive access to the landscaped garden, arched courtyard, lighting points, and washroom amenities.',
    quantity: null,
    additionalCharge: null,
    selectableAddon: false,
  },
];

/**
 * Strict 8 Event Categories defined in PRD Section 6.1
 */
export const EVENT_ITEMS = [
  {
    id: 'evt-marriage',
    slug: 'marriage',
    name: 'Marriage',
    eyebrow: 'Signature Full-Estate Celebration',
    icon: Crown,
    imageSrc: '/assets/images/event-marriage.svg',
    imageAlt: 'Marriage celebration illustration at Virat Palace',
    description:
      'Single-day or multi-day wedding celebrations combining the outdoor lawn, indoor banquet hall, courtyard rituals, and guest rooms.',
    highlights: [
      'Exclusive one-family estate privacy',
      'Courtyard haldi, stage varmala & mandap pheras',
      'On-site rooms & catering kitchen access',
    ],
    basePrice: null,
  },
  {
    id: 'evt-engagement',
    slug: 'engagement',
    name: 'Engagement',
    eyebrow: 'Pre-Wedding Milestone',
    icon: Gem,
    imageSrc: '/assets/images/event-engagement.jpg',
    imageAlt: 'Engagement celebration setup inside banquet hall',
    description:
      'Graceful indoor hall or evening lawn engagement ceremonies with stage backdrop, sofa seating, and family dining.',
    highlights: [
      'Air-conditioned banquet hall & stage',
      'Custom sofa & round-table layout',
      'Dedicated guest parking & kitchen area',
    ],
    basePrice: null,
  },
  {
    id: 'evt-ring-ceremony',
    slug: 'ring-ceremony',
    name: 'Ring Ceremony',
    eyebrow: 'Intimate & Regal',
    icon: Sparkles,
    imageSrc: '/assets/images/gallery-wedding-stage.jpg',
    imageAlt: 'Decorated royal stage for ring ceremony',
    description:
      'Refined ring exchange gatherings featuring elevated floral stage presentation, music-friendly hall acoustics, and warm hospitality.',
    highlights: [
      'Elevated ceremonial stage & lighting',
      'Comfortable lounge seating for elders',
      'Flexible daytime or evening slots',
    ],
    basePrice: null,
  },
  {
    id: 'evt-anniversary',
    slug: 'anniversary',
    name: 'Anniversary',
    eyebrow: 'Family Tribute',
    icon: CalendarHeart,
    imageSrc: '/assets/images/event-anniversary-gala.svg',
    imageAlt: 'Anniversary gala banquet setup illustration',
    description:
      'Celebrate silver and golden wedding anniversaries with multi-generational comfort, formal dining setups, and serene courtyard photo spots.',
    highlights: [
      'Step-friendly ground access for seniors',
      'Indoor banquet or illuminated garden dinner',
      'Optional guest rooms for outstation relatives',
    ],
    basePrice: null,
  },
  {
    id: 'evt-birthday',
    slug: 'birthday',
    name: 'Birthday',
    eyebrow: 'Joyful Gatherings',
    icon: PartyPopper,
    imageSrc: '/assets/images/gallery-banquet-hall.jpg',
    imageAlt: 'Indoor banquet hall ready for milestone birthday celebration',
    description:
      'First birthdays, milestone celebrations, and family get-togethers hosted in a safe, private, and spacious venue environment.',
    highlights: [
      'Customizable stage & theme decor space',
      'Indoor AC hall with spacious buffet zone',
      'Gated compound safe for children & families',
    ],
    basePrice: null,
  },
  {
    id: 'evt-corporate',
    slug: 'corporate-events',
    name: 'Corporate Events',
    eyebrow: 'Conferences & Formal Dinners',
    icon: Building2,
    imageSrc: '/assets/images/about-courtyard.jpg',
    imageAlt: 'Virat Palace courtyard and event architecture',
    description:
      'Dignified venue setting in Shikohabad for institutional seminars, dealer meets, annual dinners, and award functions.',
    highlights: [
      'Clear-span hall for theatre or cluster seating',
      'Power backup & dedicated parking compound',
      'Custom corporate quotation support',
    ],
    basePrice: null,
  },
  {
    id: 'evt-family-functions',
    slug: 'family-functions',
    name: 'Family Functions',
    eyebrow: 'Traditions & Rituals',
    icon: Users,
    imageSrc: '/assets/images/gallery-garden-lawn.jpg',
    imageAlt: 'Outdoor garden and courtyard for traditional family functions',
    description:
      'Ideal for mundan, tilak, baby showers, festive reunions, and sacred family ceremonies requiring attentive care.',
    highlights: [
      'Sunlit courtyard & indoor hall flexibility',
      'Dedicated catering preparation space',
      'Tailored single-day or multi-day options',
    ],
    basePrice: null,
  },
  {
    id: 'evt-other',
    slug: 'other-events',
    name: 'Other Events',
    eyebrow: 'Bespoke Celebrations',
    icon: Sparkles,
    imageSrc: '/assets/images/hero-courtyard.jpg',
    imageAlt: 'Evening view of Virat Palace celebration estate',
    description:
      'Planning a community gathering, cultural showcase, or custom multi-event celebration? Discuss your requirements directly with the owner.',
    highlights: [
      'Flexible spatial combinations',
      'Selectable furniture & stay inventory',
      'Personalized quotation by owner',
    ],
    basePrice: null,
  },
];

export const PRICING_DIMENSIONS = [
  {
    title: 'Base Event Pricing',
    description:
      'Each celebration category has an owner-configured per-day base venue rate reflecting the spaces included.',
  },
  {
    title: 'Weekday & Weekend Rates',
    description:
      'Pricing rules automatically adjust between weekday schedules and high-demand weekend dates.',
  },
  {
    title: 'Seasonal & Auspicious Dates',
    description:
      'Peak wedding seasons and special auspicious (Sawa) dates carry dedicated calendar rate configurations.',
  },
  {
    title: 'Additional Facility Charges',
    description:
      'Optional inventory items—such as extra rooms, bedding, furniture, or kitchen equipment—are itemized transparently.',
  },
  {
    title: 'Multi-Day & Special Discounts',
    description:
      'Eligible multi-day wedding bookings and promotional periods apply configured discounts automatically.',
  },
  {
    title: 'Custom Owner Quotations',
    description:
      'For bespoke multi-ceremony requirements, the owner can issue a tailored custom quotation after consultation.',
  },
];
