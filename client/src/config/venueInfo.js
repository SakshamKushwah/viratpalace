/**
 * Verified venue identity constants only.
 * Any commercial figures, phone numbers, emails, visiting hours, or capacities
 * not yet supplied by the owner MUST remain CONFIG_PENDING ("To be configured by owner")
 * until loaded dynamically from the backend settings API in Phase 3/4.
 */
export const CONFIG_PENDING = 'To be configured by owner';

export const VENUE_IDENTITY = {
  name: 'Virat Palace',
  shortTagline: 'Wedding & Guest House',
  tagline: 'Where Every Celebration Becomes a Beautiful Memory.',
  location: {
    locality: 'Yaduvansh Nagar',
    city: 'Shikohabad',
    state: 'Uttar Pradesh',
    country: 'India',
    fullAddress: 'Yaduvansh Nagar, Shikohabad, Uttar Pradesh, India',
  },
  contact: {
    phone: null, // To be configured by owner
    email: null, // To be configured by owner
    whatsapp: null, // To be configured by owner
    visitingHours: null, // To be configured by owner
  },
  specs: {
    guestCapacity: null, // To be configured by owner
    guestRooms: null, // To be configured by owner
    parkingCapacity: null, // To be configured by owner
  },
};

export const PRIMARY_NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'About', to: '/about' },
  { label: 'Gallery', to: '/gallery' },
  { label: 'Facilities', to: '/facilities' },
  { label: 'Events & Pricing', to: '/events-pricing' },
  { label: 'Booking', to: '/booking' },
  { label: 'Contact', to: '/contact' },
];
