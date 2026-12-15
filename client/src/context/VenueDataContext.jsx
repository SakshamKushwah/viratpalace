import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { VENUE_IDENTITY } from '../config/venueInfo';
import {
  EVENT_ITEMS,
  FACILITY_ITEMS,
  GALLERY_ITEMS,
} from '../config/publicCatalog';
import {
  checkApiHealth,
  fetchPublicAmenities,
  fetchPublicEvents,
  fetchPublicGallery,
  fetchPublicSettings,
} from '../services/publicService';
import { formatPaiseToInr } from '../utils/formatCurrency';

const VenueDataContext = createContext(null);

function mergeVenueIdentity(apiSettings) {
  if (!apiSettings) return VENUE_IDENTITY;

  const locality =
    apiSettings.address?.locality || VENUE_IDENTITY.location.locality;
  const city = apiSettings.address?.city || VENUE_IDENTITY.location.city;
  const state = apiSettings.address?.state || VENUE_IDENTITY.location.state;
  const country =
    apiSettings.address?.country || VENUE_IDENTITY.location.country;
  const street = apiSettings.address?.streetLandmark;
  const pin = apiSettings.address?.pinCode;

  const addressParts = [street, locality, city, state, country].filter(Boolean);
  const fullAddress = pin
    ? `${addressParts.join(', ')} - ${pin}`
    : addressParts.join(', ');

  return {
    name: apiSettings.venueName || VENUE_IDENTITY.name,
    shortTagline: VENUE_IDENTITY.shortTagline,
    tagline: apiSettings.tagline || VENUE_IDENTITY.tagline,
    location: {
      streetLandmark: street || null,
      locality,
      city,
      state,
      country,
      pinCode: pin || null,
      fullAddress,
      googleMapsEmbedUrl: apiSettings.address?.googleMapsEmbedUrl || null,
      googleMapsLink: apiSettings.address?.googleMapsLink || null,
    },
    contact: {
      phone: apiSettings.contact?.phone || null,
      email: apiSettings.contact?.email || null,
      whatsapp: apiSettings.contact?.whatsapp || null,
      visitingHours: apiSettings.contact?.visitingHours || null,
      meetingTimeSlots: apiSettings.contact?.meetingTimeSlots || [],
    },
    ownerProfile: {
      name: apiSettings.ownerPublicProfile?.name || null,
      designation:
        apiSettings.ownerPublicProfile?.designation || 'Owner, Virat Palace',
      bio: apiSettings.ownerPublicProfile?.bio || null,
      photoUrl: apiSettings.ownerPublicProfile?.photoUrl || null,
    },
    specs: {
      aboutStory: apiSettings.venueSpecs?.aboutStory || null,
      guestCapacity: apiSettings.venueSpecs?.hallCapacity || null,
      lawnCapacity: apiSettings.venueSpecs?.lawnCapacity || null,
      totalArea: apiSettings.venueSpecs?.totalArea || null,
      guestRooms: apiSettings.venueSpecs?.totalRooms || null,
      parkingCapacity: apiSettings.venueSpecs?.parkingCapacity || null,
    },
    bookingConfig: apiSettings.bookingConfig || null,
    socialLinks: apiSettings.socialLinks || null,
    legalPolicies: apiSettings.legalPolicies || null,
  };
}

function mergeEvents(apiEvents) {
  if (!Array.isArray(apiEvents) || apiEvents.length === 0) return EVENT_ITEMS;

  return apiEvents.map((dbEvt) => {
    const fallback =
      EVENT_ITEMS.find((item) => item.slug === dbEvt.slug) || EVENT_ITEMS[0];
    return {
      ...fallback,
      id: dbEvt._id || dbEvt.id || fallback.id,
      dbId: dbEvt._id || dbEvt.id || null,
      slug: dbEvt.slug,
      name: dbEvt.name,
      eyebrow: dbEvt.eyebrow || fallback.eyebrow,
      description: dbEvt.description || fallback.description,
      highlights:
        dbEvt.highlights?.length > 0 ? dbEvt.highlights : fallback.highlights,
      imageSrc: dbEvt.coverImageUrl || fallback.imageSrc,
      defaultCapacity: dbEvt.defaultCapacity ?? null,
      basePrice: dbEvt.isPriceConfigured
        ? formatPaiseToInr(dbEvt.basePricePaise)
        : null,
      basePricePaise: dbEvt.isPriceConfigured ? dbEvt.basePricePaise : null,
      isPriceConfigured: Boolean(dbEvt.isPriceConfigured),
    };
  });
}

function mergeFacilities(apiAmenities) {
  if (!Array.isArray(apiAmenities) || apiAmenities.length === 0) {
    return FACILITY_ITEMS;
  }

  return apiAmenities.map((dbAm) => {
    const fallback =
      FACILITY_ITEMS.find((item) => item.category === dbAm.category) ||
      FACILITY_ITEMS[0];
    return {
      ...fallback,
      id: dbAm._id || dbAm.id || fallback.id,
      dbId: dbAm._id || dbAm.id || null,
      name: dbAm.name,
      category: dbAm.category,
      description: dbAm.description || fallback.description,
      imageSrc: dbAm.imageUrls?.[0] || fallback.imageSrc,
      rawQuantity: dbAm.quantity ?? null,
      unitLabel: dbAm.unitLabel || 'units',
      availabilityStatus: dbAm.availabilityStatus || 'available',
      chargeType: dbAm.chargeType || 'included',
      additionalChargePaise: dbAm.additionalChargePaise ?? null,
      isChargeConfigured: Boolean(dbAm.isChargeConfigured),
      quantity:
        dbAm.quantity !== null && dbAm.quantity !== undefined
          ? `${dbAm.quantity} ${dbAm.unitLabel || 'units'}`
          : null,
      additionalCharge:
        dbAm.chargeType === 'included'
          ? 'Included in Venue'
          : dbAm.isChargeConfigured && dbAm.additionalChargePaise !== null
            ? formatPaiseToInr(dbAm.additionalChargePaise)
            : null,
      selectableAddon: Boolean(dbAm.isSelectableInBooking),
    };
  });
}

function mergeGallery(apiGalleryItems) {
  if (!Array.isArray(apiGalleryItems) || apiGalleryItems.length === 0) {
    return GALLERY_ITEMS;
  }

  return apiGalleryItems.map((item) => ({
    id: item._id || item.id,
    title: item.title,
    caption: item.caption || '',
    category: item.category,
    imageSrc: item.imageUrl,
    imageAlt: item.altText || item.title,
  }));
}

export function VenueDataProvider({ children }) {
  const [apiConnected, setApiConnected] = useState(false);
  const [dbConnected, setDbConnected] = useState(false);
  const [rawSettings, setRawSettings] = useState(null);
  const [rawEvents, setRawEvents] = useState([]);
  const [rawAmenities, setRawAmenities] = useState([]);
  const [rawGallery, setRawGallery] = useState([]);

  const refreshVenueData = useCallback(async () => {
    try {
      const health = await checkApiHealth();
      setApiConnected(true);

      if (health?.database !== 'connected') {
        setDbConnected(false);
        return;
      }

      setDbConnected(true);

      const [settings, events, amenities, galleryRes] = await Promise.all([
        fetchPublicSettings().catch(() => null),
        fetchPublicEvents().catch(() => []),
        fetchPublicAmenities().catch(() => []),
        fetchPublicGallery({ limit: 50 }).catch(() => ({ items: [] })),
      ]);

      setRawSettings(settings);
      setRawEvents(events);
      setRawAmenities(amenities);
      setRawGallery(galleryRes.items);
    } catch {
      // Silent graceful fallback when backend server is offline during frontend-only runs
      setApiConnected(false);
      setDbConnected(false);
    }
  }, []);

  useEffect(() => {
    refreshVenueData();
  }, [refreshVenueData]);

  const value = useMemo(
    () => ({
      apiConnected,
      dbConnected,
      venue: mergeVenueIdentity(rawSettings),
      events: mergeEvents(rawEvents),
      facilities: mergeFacilities(rawAmenities),
      galleryItems: mergeGallery(rawGallery),
      refreshVenueData,
    }),
    [
      apiConnected,
      dbConnected,
      rawSettings,
      rawEvents,
      rawAmenities,
      rawGallery,
      refreshVenueData,
    ]
  );

  return (
    <VenueDataContext.Provider value={value}>
      {children}
    </VenueDataContext.Provider>
  );
}

export function useVenueData() {
  const ctx = useContext(VenueDataContext);
  if (!ctx) {
    return {
      apiConnected: false,
      dbConnected: false,
      venue: VENUE_IDENTITY,
      events: EVENT_ITEMS,
      facilities: FACILITY_ITEMS,
      galleryItems: GALLERY_ITEMS,
    };
  }
  return ctx;
}
