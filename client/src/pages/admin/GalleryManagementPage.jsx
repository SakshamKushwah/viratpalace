import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  ImagePlus,
  Plus,
  Star,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import { useVenueData } from '../../context/VenueDataContext';
import { GALLERY_CATEGORIES } from '../../config/publicCatalog';
import {
  createAdminGalleryItem,
  deleteAdminGalleryItem,
  fetchAdminGallery,
  updateAdminGalleryItem,
} from '../../services/adminService';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import AdminModal from '../../components/admin/AdminModal';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import ImageUploadField from '../../components/admin/ImageUploadField';

const EMPTY_FORM = {
  title: '',
  caption: '',
  altText: '',
  category: GALLERY_CATEGORIES[0],
  imageUrl: '',
  publicId: null,
  displayOrder: '0',
  isFeatured: false,
  isActive: true,
};

export default function GalleryManagementPage() {
  useDocumentMeta({ title: 'Gallery Management' });
  const { refreshVenueData } = useVenueData();

  const [items, setItems] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadGallery = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAdminGallery();
      setItems(list);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to load gallery items.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGallery();
  }, [loadGallery]);

  const filteredItems = useMemo(() => {
    if (selectedCategory === 'All') return items;
    return items.filter((item) => item.category === selectedCategory);
  }, [items, selectedCategory]);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm({
      ...EMPTY_FORM,
      category:
        selectedCategory !== 'All' ? selectedCategory : GALLERY_CATEGORIES[0],
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setForm({
      title: item.title || '',
      caption: item.caption || '',
      altText: item.altText || '',
      category: item.category || GALLERY_CATEGORIES[0],
      imageUrl: item.imageUrl || '',
      publicId: item.publicId || null,
      displayOrder: String(item.displayOrder ?? 0),
      isFeatured: Boolean(item.isFeatured),
      isActive: item.isActive !== false,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    if (form.title.trim().length < 2) {
      setFormError('Title must be at least 2 characters.');
      return;
    }
    if (!form.imageUrl.trim()) {
      setFormError('Please upload an image or provide a valid image URL.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      caption: form.caption.trim(),
      altText: form.altText.trim() || form.title.trim(),
      category: form.category,
      imageUrl: form.imageUrl.trim(),
      publicId: form.publicId || null,
      displayOrder: Number.parseInt(form.displayOrder, 10) || 0,
      isFeatured: form.isFeatured,
      isActive: form.isActive,
    };

    setSaving(true);
    try {
      if (editingItem) {
        await updateAdminGalleryItem(editingItem._id, payload);
        setFeedback({ type: 'success', message: 'Gallery item updated.' });
      } else {
        await createAdminGalleryItem(payload);
        setFeedback({ type: 'success', message: 'Gallery item added.' });
      }
      setModalOpen(false);
      await loadGallery();
      if (typeof refreshVenueData === 'function') refreshVenueData();
    } catch (err) {
      setFormError(err?.message || 'Failed to save gallery item.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteAdminGalleryItem(deleteTarget._id);
      setDeleteTarget(null);
      setFeedback({ type: 'success', message: 'Gallery record deleted.' });
      await loadGallery();
      if (typeof refreshVenueData === 'function') refreshVenueData();
    } catch (err) {
      setDeleteTarget(null);
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to delete gallery item.',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Prepared Upload Interface Notice */}
      <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-6 shadow-ambient flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-md bg-light-secondary-container flex items-center justify-center shrink-0">
            <UploadCloud
              className="w-6 h-6 text-light-on-secondary-container"
              aria-hidden="true"
            />
          </div>
          <div className="flex flex-col gap-1">
            <h2 className="font-title text-title-lg text-light-on-surface">
              Venue Photo Gallery Records
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Upload verified JPEG, PNG, or WebP venue photographs directly to
              Cloudinary across all 9 categories, or link existing hosted asset
              URLs.
            </p>
          </div>
        </div>
        <Button
          variant="primary"
          size="md"
          icon={Plus}
          onClick={openCreateModal}
          className="shrink-0"
        >
          Add Gallery Item
        </Button>
      </div>

      {feedback.message ? (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`p-4 rounded-xl border flex items-center gap-2.5 font-body text-body-md ${
            feedback.type === 'error'
              ? 'bg-status-booked/10 border-status-booked/30 text-status-booked'
              : 'bg-status-available/10 border-status-available/30 text-status-available'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.message}</span>
        </div>
      ) : null}

      {/* Category Filter Bar */}
      <div
        role="group"
        aria-label="Filter gallery items by category"
        className="flex flex-wrap items-center gap-2"
      >
        {['All', ...GALLERY_CATEGORIES].map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              aria-pressed={active}
              className={`px-3.5 py-2 min-h-[40px] rounded-full font-label text-label-sm transition-colors cursor-pointer ${
                active
                  ? 'bg-light-primary text-pure-white'
                  : 'bg-light-surface-container text-light-on-surface-variant border border-light-outline-variant hover:border-light-primary'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Gallery Items Grid / Empty State */}
      {loading ? (
        <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-10 text-center font-body text-body-md text-light-on-surface-variant">
          Loading gallery database records...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-12 text-center flex flex-col items-center gap-4">
          <ImagePlus className="w-10 h-10 text-gold-text" aria-hidden="true" />
          <h3 className="font-title text-title-lg text-light-on-surface">
            No Gallery Records in{' '}
            {selectedCategory === 'All'
              ? 'Database'
              : `“${selectedCategory}”`}
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
            Add verified venue photograph entries so visitors can browse your
            curated gallery by category.
          </p>
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={openCreateModal}
          >
            Add First Gallery Item
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((item) => (
            <article
              key={item._id}
              className="bg-light-surface-container rounded-xl border border-light-outline-variant overflow-hidden shadow-ambient flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[4/3] w-full bg-light-surface-container-high relative overflow-hidden">
                  <img
                    src={item.imageUrl}
                    alt={item.altText || item.title}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    <Badge variant="gold">{item.category}</Badge>
                    {!item.isActive ? (
                      <Badge variant="neutral">Hidden</Badge>
                    ) : null}
                  </div>
                  {item.isFeatured ? (
                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-royal-navy/90 text-champagne-gold font-label text-label-sm inline-flex items-center gap-1">
                      <Star className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Featured</span>
                    </div>
                  ) : null}
                </div>

                <div className="p-5 flex flex-col gap-1.5">
                  <h3 className="font-title text-title-lg text-light-on-surface">
                    {item.title}
                  </h3>
                  {item.caption ? (
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {item.caption}
                    </p>
                  ) : null}
                  <span className="font-mono text-mono-md text-gold-text">
                    Display Order: {item.displayOrder ?? 0}
                  </span>
                </div>
              </div>

              <footer className="px-5 py-3.5 border-t border-light-outline-variant flex items-center justify-between gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  icon={Edit3}
                  onClick={() => openEditModal(item)}
                >
                  Edit
                </Button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(item)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-md text-status-booked hover:bg-status-booked/10 font-label text-label-lg cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              </footer>
            </article>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <AdminModal
        isOpen={modalOpen}
        title={editingItem ? 'Edit Gallery Item' : 'Add Gallery Item'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          {formError ? (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-status-booked/10 border border-status-booked/30 text-status-booked font-body text-body-md"
            >
              {formError}
            </div>
          ) : null}

          <ImageUploadField
            id="gal-image"
            label="Gallery Photograph"
            target="gallery"
            required
            imageUrl={form.imageUrl}
            publicId={form.publicId}
            onChange={({ imageUrl, publicId }) =>
              setForm((prev) => ({ ...prev, imageUrl, publicId }))
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label
                htmlFor="gal-title"
                className="font-label text-label-lg text-light-on-surface"
              >
                Photo Title *
              </label>
              <input
                id="gal-title"
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Main Banquet Hall Chandelier View"
                className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="gal-category"
                className="font-label text-label-lg text-light-on-surface"
              >
                Category *
              </label>
              <select
                id="gal-category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              >
                {GALLERY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="gal-order"
                className="font-label text-label-lg text-light-on-surface"
              >
                Display Order
              </label>
              <input
                id="gal-order"
                type="number"
                value={form.displayOrder}
                onChange={(e) =>
                  setForm({ ...form, displayOrder: e.target.value })
                }
                className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label
                htmlFor="gal-caption"
                className="font-label text-label-lg text-light-on-surface"
              >
                Caption
              </label>
              <textarea
                id="gal-caption"
                rows={2}
                value={form.caption}
                onChange={(e) => setForm({ ...form, caption: e.target.value })}
                className="px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label
                htmlFor="gal-alt"
                className="font-label text-label-lg text-light-on-surface"
              >
                Accessible Alt Text
              </label>
              <input
                id="gal-alt"
                type="text"
                value={form.altText}
                onChange={(e) => setForm({ ...form, altText: e.target.value })}
                placeholder="Brief visual description for screen readers"
                className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <label className="inline-flex items-center gap-2 font-label text-label-lg cursor-pointer">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) =>
                  setForm({ ...form, isFeatured: e.target.checked })
                }
                className="w-4 h-4 accent-royal-navy"
              />
              <span>Featured on Homepage</span>
            </label>
            <label className="inline-flex items-center gap-2 font-label text-label-lg cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) =>
                  setForm({ ...form, isActive: e.target.checked })
                }
                className="w-4 h-4 accent-royal-navy"
              />
              <span>Visible on Public Site</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-light-outline-variant">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={saving}>
              {saving ? 'Saving...' : 'Save Gallery Item'}
            </Button>
          </div>
        </form>
      </AdminModal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Gallery Item"
        message={`Permanently delete "${deleteTarget?.title}" from the gallery?`}
        confirmLabel="Delete Item"
        isBusy={deleting}
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
