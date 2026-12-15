import { useState, useMemo, useCallback } from 'react';
import { Calendar, ImageOff, Maximize2, RotateCcw } from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import { CONFIG_PENDING } from '../../config/venueInfo';
import { GALLERY_CATEGORIES } from '../../config/publicCatalog';
import { useVenueData } from '../../context/VenueDataContext';
import PageHero from '../../components/common/PageHero';
import SectionHeading from '../../components/common/SectionHeading';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import CtaBanner from '../../components/common/CtaBanner';
import LightboxModal from '../../components/gallery/LightboxModal';

export default function GalleryPage() {
  useDocumentMeta({
    title: 'Photo Gallery',
    description:
      'Browse categorized photography of Virat Palace in Yaduvansh Nagar, Shikohabad—including banquet hall, stage, lawn, rooms, and decorations.',
  });

  const { galleryItems } = useVenueData();
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [lightboxIndex, setLightboxIndex] = useState(null);

  const categoryCounts = useMemo(() => {
    const counts = { All: galleryItems.length };
    for (const cat of GALLERY_CATEGORIES) {
      counts[cat] = galleryItems.filter((item) => item.category === cat).length;
    }
    return counts;
  }, [galleryItems]);

  const filteredItems = useMemo(() => {
    if (selectedCategory === 'All') return galleryItems;
    return galleryItems.filter((item) => item.category === selectedCategory);
  }, [selectedCategory, galleryItems]);

  const handleCategoryChange = (category) => {
    setSelectedCategory(category);
    setLightboxIndex(null);
  };

  const handleCloseLightbox = useCallback(() => {
    setLightboxIndex(null);
  }, []);

  const handlePrevLightbox = useCallback(() => {
    setLightboxIndex((prev) => {
      if (prev === null || filteredItems.length === 0) return null;
      return (prev - 1 + filteredItems.length) % filteredItems.length;
    });
  }, [filteredItems.length]);

  const handleNextLightbox = useCallback(() => {
    setLightboxIndex((prev) => {
      if (prev === null || filteredItems.length === 0) return null;
      return (prev + 1) % filteredItems.length;
    });
  }, [filteredItems.length]);

  const filterTabs = ['All', ...GALLERY_CATEGORIES];

  return (
    <>
      <PageHero
        breadcrumbLabel="Photo Gallery"
        eyebrow="Visual Tour"
        title="Glimpses of Virat Palace"
        description="Explore our indoor banquet hall, ceremonial stages, sunlit courtyards, manicured lawns, and guest spaces across categorized views."
        actions={
          <Button
            to="/schedule-meeting"
            variant="secondary"
            size="lg"
            icon={Calendar}
          >
            Book an In-Person Tour
          </Button>
        }
      />

      <section className="py-16 lg:py-24 bg-light-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-10">
          <SectionHeading
            eyebrow="Browse by Space"
            title="Venue Photography & Architectural Views"
            description="Select any category below to filter spaces, or click a card to inspect full-size imagery."
          />

          {/* Category Filter Pills */}
          <div
            role="group"
            aria-label="Filter gallery by category"
            className="flex flex-wrap items-center gap-2.5"
          >
            {filterTabs.map((category) => {
              const isActive = selectedCategory === category;
              const count = categoryCounts[category] ?? 0;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => handleCategoryChange(category)}
                  aria-pressed={isActive}
                  className={`inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-full font-label text-label-lg transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary ${
                    isActive
                      ? 'bg-light-primary text-pure-white border border-light-primary'
                      : 'bg-light-surface-container text-light-on-surface-variant border border-light-outline-variant hover:border-light-primary hover:text-light-primary'
                  }`}
                >
                  <span>{category}</span>
                  <span
                    className={`font-mono text-mono-md px-2 py-0.5 rounded-full ${
                      isActive
                        ? 'bg-light-primary-container text-light-secondary'
                        : 'bg-light-surface text-light-on-surface-variant'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Gallery Cards Grid or Polite Empty Category State */}
          {filteredItems.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
              {filteredItems.map((item, index) => (
                <article
                  key={item.id}
                  className="group bg-light-surface-container rounded-lg border border-light-outline-variant overflow-hidden shadow-ambient flex flex-col justify-between h-full"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(index)}
                    aria-label={`Open full-screen preview for ${item.title}`}
                    className="text-left flex flex-col flex-1 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-light-primary"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-light-surface-container-high relative">
                      <img
                        src={item.imageSrc}
                        alt={item.imageAlt}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-300 ease-surface-enter group-hover:scale-105"
                      />
                      <div className="absolute top-3 left-3">
                        <Badge variant="gold">{item.category}</Badge>
                      </div>
                      <div className="absolute bottom-3 right-3 w-10 h-10 rounded-md bg-royal-navy/85 border border-champagne-gold/60 text-pure-white flex items-center justify-center opacity-95 group-hover:bg-champagne-gold group-hover:text-royal-navy transition-colors duration-150">
                        <Maximize2 className="w-4 h-4" aria-hidden="true" />
                      </div>
                    </div>

                    <div className="p-5 flex flex-col gap-1.5 flex-1">
                      <h3 className="font-title text-title-lg text-light-on-surface group-hover:text-gold-text transition-colors duration-150">
                        {item.title}
                      </h3>
                      <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                        {item.caption}
                      </p>
                    </div>
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-10 shadow-ambient text-center flex flex-col items-center gap-4 max-w-2xl mx-auto w-full">
              <div className="w-12 h-12 rounded-md bg-light-secondary-container flex items-center justify-center">
                <ImageOff
                  className="w-6 h-6 text-light-on-secondary-container"
                  aria-hidden="true"
                />
              </div>
              <Badge variant="pending">{CONFIG_PENDING}</Badge>
              <h3 className="font-title text-title-lg text-light-on-surface">
                No Photos Uploaded in “{selectedCategory}” Yet
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-lg text-pretty">
                Official venue photographs for the{' '}
                <strong>{selectedCategory}</strong> category will appear here as
                soon as they are uploaded by the owner through the Gallery
                Management dashboard.
              </p>
              <Button
                variant="tertiary"
                size="sm"
                icon={RotateCcw}
                onClick={() => handleCategoryChange('All')}
              >
                Show All Gallery Photos
              </Button>
            </div>
          )}
        </div>
      </section>

      <LightboxModal
        items={filteredItems}
        activeIndex={lightboxIndex}
        onClose={handleCloseLightbox}
        onPrev={handlePrevLightbox}
        onNext={handleNextLightbox}
      />

      <CtaBanner />
    </>
  );
}
