import { useState, useMemo } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import { CONFIG_PENDING } from '../../config/venueInfo';
import { FACILITY_CATEGORIES } from '../../config/publicCatalog';
import { useVenueData } from '../../context/VenueDataContext';
import PageHero from '../../components/common/PageHero';
import SectionHeading from '../../components/common/SectionHeading';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import CtaBanner from '../../components/common/CtaBanner';

const GROUP_FILTERS = [
  { id: 'all', label: 'All Facilities' },
  { id: 'infrastructure', label: 'Core Venue Spaces' },
  { id: 'inventory', label: 'Event Inventory & Add-Ons' },
];

export default function FacilitiesPage() {
  useDocumentMeta({
    title: 'Facilities & Amenities',
    description:
      'Explore rooms, furniture, catering kitchen setup, lawn, cooling, parking, and configurable event inventory at Virat Palace in Shikohabad.',
  });

  const { facilities } = useVenueData();
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedGroup, setSelectedGroup] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredFacilities = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return facilities.filter((item) => {
      const matchesCategory =
        selectedCategory === 'All' || item.category === selectedCategory;
      const matchesGroup =
        selectedGroup === 'all' || item.group === selectedGroup;
      const matchesQuery =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query);
      return matchesCategory && matchesGroup && matchesQuery;
    });
  }, [facilities, selectedCategory, selectedGroup, searchQuery]);

  const handleResetFilters = () => {
    setSelectedCategory('All');
    setSelectedGroup('all');
    setSearchQuery('');
  };

  const categoryTabs = ['All', ...FACILITY_CATEGORIES];

  return (
    <>
      <PageHero
        breadcrumbLabel="Facilities & Amenities"
        eyebrow="Venue Infrastructure & Inventory"
        title="Thoughtful Facilities for Effortless Hosting"
        description="Discover every spatial comfort and inventory category available at Virat Palace—from air-conditioned guest rooms and catering kitchen facilities to stage sofas, seating, and bedding."
        actions={
          <>
            <Button
              to="/booking"
              variant="secondary"
              size="lg"
              icon={Calendar}
            >
              Check Dates &amp; Select Facilities
            </Button>
            <Button
              to="/schedule-meeting"
              variant="outline-light"
              size="lg"
              iconRight={ArrowRight}
            >
              Inspect Venue in Person
            </Button>
          </>
        }
      />

      <section className="py-16 lg:py-24 bg-light-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <SectionHeading
            eyebrow="Complete Directory"
            title="10 Facility & Inventory Categories"
            description="Stock quantities and optional add-on charges are dynamically managed by the owner so your quotation always reflects live venue availability."
          />

          {/* Search & Group Filter Bar */}
          <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-5 sm:p-6 shadow-ambient flex flex-col gap-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Search Box */}
              <div className="relative flex-1 max-w-lg">
                <label htmlFor="facility-search" className="sr-only">
                  Search facilities and inventory
                </label>
                <Search
                  className="w-5 h-5 text-light-outline absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="facility-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search rooms, sofas, chairs, kitchen, parking..."
                  className="w-full min-h-[44px] pl-11 pr-4 py-2.5 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-body text-body-md placeholder:text-light-outline focus:outline focus:outline-2 focus:outline-light-primary"
                />
              </div>

              {/* Group Toggle */}
              <div
                role="group"
                aria-label="Filter by facility group"
                className="flex flex-wrap items-center gap-2"
              >
                <SlidersHorizontal
                  className="w-4 h-4 text-gold-text mr-1 hidden sm:inline"
                  aria-hidden="true"
                />
                {GROUP_FILTERS.map((group) => {
                  const active = selectedGroup === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => setSelectedGroup(group.id)}
                      aria-pressed={active}
                      className={`px-3.5 py-2 min-h-[44px] rounded-md font-label text-label-lg transition-colors duration-150 cursor-pointer ${
                        active
                          ? 'bg-light-primary text-pure-white'
                          : 'bg-light-surface text-light-on-surface-variant border border-light-outline-variant hover:border-light-primary hover:text-light-primary'
                      }`}
                    >
                      {group.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 10 Category Filter Chips */}
            <div
              role="group"
              aria-label="Filter by facility category"
              className="flex flex-wrap items-center gap-2 pt-4 border-t border-light-outline-variant"
            >
              {categoryTabs.map((category) => {
                const isActive = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    aria-pressed={isActive}
                    className={`px-3.5 py-1.5 min-h-[40px] rounded-full font-label text-label-sm transition-colors duration-150 cursor-pointer ${
                      isActive
                        ? 'bg-champagne-gold text-royal-navy font-bold'
                        : 'bg-light-surface text-light-on-surface-variant border border-light-outline-variant hover:border-light-primary hover:text-light-primary'
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Facilities Cards Grid */}
          {filteredFacilities.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
              {filteredFacilities.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.id}
                    className="bg-light-surface-container rounded-lg border border-light-outline-variant overflow-hidden shadow-ambient flex flex-col justify-between h-full"
                  >
                    <div>
                      {/* Card Visual Header */}
                      {item.imageSrc ? (
                        <div className="aspect-[16/10] w-full overflow-hidden bg-light-surface-container-high relative">
                          <img
                            src={item.imageSrc}
                            alt={item.name}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute top-3 left-3">
                            <Badge variant="gold">{item.category}</Badge>
                          </div>
                        </div>
                      ) : (
                        <div className="px-6 pt-6 pb-2 flex items-center justify-between gap-3">
                          <div className="w-12 h-12 rounded-md bg-light-secondary-container flex items-center justify-center shrink-0">
                            <Icon
                              className="w-6 h-6 text-light-on-secondary-container"
                              aria-hidden="true"
                            />
                          </div>
                          <Badge variant="gold">{item.category}</Badge>
                        </div>
                      )}

                      {/* Card Body */}
                      <div className="p-6 flex flex-col gap-2.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge
                            variant={item.selectableAddon ? 'neutral' : 'available'}
                          >
                            {item.selectableAddon
                              ? 'Configurable Add-On / Inventory'
                              : 'Core Venue Facility'}
                          </Badge>
                        </div>
                        <h3 className="font-title text-title-lg text-light-on-surface">
                          {item.name.trim()}
                        </h3>
                        <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    {/* Inventory & Pricing Metadata Footer */}
                    <footer className="px-6 py-4 bg-light-surface-container-low border-t border-light-outline-variant flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2 text-body-md">
                        <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
                          Quantity / Stock
                        </span>
                        <span className="font-mono text-mono-md text-gold-text italic">
                          {item.quantity ?? CONFIG_PENDING}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-body-md">
                        <span className="font-label text-label-sm text-light-on-surface-variant uppercase">
                          Additional Charges
                        </span>
                        <span className="font-mono text-mono-md text-gold-text italic">
                          {item.additionalCharge ?? CONFIG_PENDING}
                        </span>
                      </div>
                    </footer>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-10 shadow-ambient text-center flex flex-col items-center gap-4 max-w-xl mx-auto w-full">
              <h3 className="font-title text-title-lg text-light-on-surface">
                No Matching Facilities Found
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Try clearing your search term or resetting the selected category
                filter.
              </p>
              <Button
                variant="tertiary"
                size="sm"
                icon={RotateCcw}
                onClick={handleResetFilters}
              >
                Reset All Filters
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* Catering & Inventory Note */}
      <section className="py-14 bg-light-primary text-light-on-primary">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 flex flex-col gap-3">
              <span className="font-label text-label-sm text-light-secondary uppercase tracking-widest">
                Flexible Event Setup
              </span>
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-md text-pure-white">
                Need Specific Furniture Counts or Extra Overnight Bedding?
              </h2>
              <p className="font-body text-body-md text-ivory text-pretty">
                Exact stock counts and optional per-unit or per-day facility
                charges are finalized according to your guest list and owner
                configuration. You can note special requirements directly during
                booking or discuss them in person with the owner.
              </p>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-ivory">
                <span className="inline-flex items-center gap-2 font-body text-body-md">
                  <CheckCircle2
                    className="w-4 h-4 text-light-secondary"
                    aria-hidden="true"
                  />
                  External family halwai &amp; decorator friendly
                </span>
                <span className="inline-flex items-center gap-2 font-body text-body-md">
                  <CheckCircle2
                    className="w-4 h-4 text-light-secondary"
                    aria-hidden="true"
                  />
                  Itemized facility summary before payment
                </span>
              </div>
            </div>
            <div className="lg:col-span-4 flex lg:justify-end">
              <Button
                to="/events-pricing"
                variant="secondary"
                size="lg"
                iconRight={ArrowRight}
              >
                View Events &amp; Pricing
              </Button>
            </div>
          </div>
        </div>
      </section>

      <CtaBanner />
    </>
  );
}
