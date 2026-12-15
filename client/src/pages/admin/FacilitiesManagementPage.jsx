import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Plus,
  Sofa,
  Trash2,
} from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import { useVenueData } from '../../context/VenueDataContext';
import { CONFIG_PENDING } from '../../config/venueInfo';
import { FACILITY_CATEGORIES } from '../../config/publicCatalog';
import {
  createAdminAmenity,
  deleteAdminAmenity,
  fetchAdminAmenities,
  updateAdminAmenity,
} from '../../services/adminService';
import { formatPaiseToInr } from '../../utils/formatCurrency';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import AdminModal from '../../components/admin/AdminModal';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import ImageUploadField from '../../components/admin/ImageUploadField';

function toSlug(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const EMPTY_FORM = {
  name: '',
  slug: '',
  category: FACILITY_CATEGORIES[0],
  description: '',
  quantity: '',
  unitLabel: 'units',
  availabilityStatus: 'available',
  chargeType: 'included',
  additionalChargeInr: '',
  imageUrl: '',
  imagePublicId: null,
  isSelectableInBooking: false,
  displayOrder: '0',
  isActive: true,
};

export default function FacilitiesManagementPage() {
  useDocumentMeta({ title: 'Facilities & Inventory Management' });
  const { refreshVenueData } = useVenueData();

  const [amenities, setAmenities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAmenities = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAdminAmenities();
      setAmenities(list);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to load facilities.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAmenities();
  }, [loadAmenities]);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    const primaryAsset = item.imageAssets?.[0] || null;
    setForm({
      name: item.name || '',
      slug: item.slug || '',
      category: item.category || FACILITY_CATEGORIES[0],
      description: item.description || '',
      quantity:
        item.quantity !== null && item.quantity !== undefined
          ? String(item.quantity)
          : '',
      unitLabel: item.unitLabel || 'units',
      availabilityStatus: item.availabilityStatus || 'available',
      chargeType: item.chargeType || 'included',
      additionalChargeInr:
        item.isChargeConfigured && item.additionalChargePaise !== null
          ? String(item.additionalChargePaise / 100)
          : '',
      imageUrl: primaryAsset?.url || item.imageUrls?.[0] || '',
      imagePublicId: primaryAsset?.publicId || null,
      isSelectableInBooking: Boolean(item.isSelectableInBooking),
      displayOrder: String(item.displayOrder ?? 0),
      isActive: item.isActive !== false,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    if (form.name.trim().length < 2) {
      setFormError('Facility name must be at least 2 characters.');
      return;
    }
    if (form.description.trim().length < 5) {
      setFormError('Description must be at least 5 characters.');
      return;
    }

    const computedSlug = form.slug.trim() || toSlug(form.name);
    if (!computedSlug) {
      setFormError('Valid URL slug is required.');
      return;
    }

    let quantity = null;
    if (form.quantity.trim() !== '') {
      const parsedQty = Number(form.quantity);
      if (!Number.isInteger(parsedQty) || parsedQty < 0) {
        setFormError('Quantity must be a non-negative whole number.');
        return;
      }
      quantity = parsedQty;
    }

    let additionalChargePaise = null;
    let isChargeConfigured = false;
    if (form.chargeType === 'included') {
      additionalChargePaise = 0;
      isChargeConfigured = true;
    } else if (form.additionalChargeInr.trim() !== '') {
      const parsedInr = Number(form.additionalChargeInr);
      if (Number.isNaN(parsedInr) || parsedInr < 0) {
        setFormError('Additional charge in INR must be 0 or greater.');
        return;
      }
      additionalChargePaise = Math.round(parsedInr * 100);
      isChargeConfigured = true;
    }

    const trimmedImg = form.imageUrl.trim();
    const payload = {
      name: form.name.trim(),
      slug: computedSlug,
      category: form.category,
      description: form.description.trim(),
      quantity,
      unitLabel: form.unitLabel.trim() || 'units',
      availabilityStatus: form.availabilityStatus,
      chargeType: form.chargeType,
      additionalChargePaise,
      isChargeConfigured,
      imageUrls: trimmedImg ? [trimmedImg] : [],
      imageAssets: trimmedImg
        ? [{ url: trimmedImg, publicId: form.imagePublicId || null }]
        : [],
      isSelectableInBooking: form.isSelectableInBooking,
      displayOrder: Number.parseInt(form.displayOrder, 10) || 0,
      isActive: form.isActive,
    };

    setSaving(true);
    try {
      if (editingItem) {
        await updateAdminAmenity(editingItem._id, payload);
        setFeedback({ type: 'success', message: 'Facility record updated.' });
      } else {
        await createAdminAmenity(payload);
        setFeedback({ type: 'success', message: 'Facility record created.' });
      }
      setModalOpen(false);
      await loadAmenities();
      if (typeof refreshVenueData === 'function') refreshVenueData();
    } catch (err) {
      setFormError(err?.message || 'Unable to save facility.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteAdminAmenity(deleteTarget._id);
      setDeleteTarget(null);
      setFeedback({ type: 'success', message: 'Facility deleted.' });
      await loadAmenities();
      if (typeof refreshVenueData === 'function') refreshVenueData();
    } catch (err) {
      setDeleteTarget(null);
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to delete facility.',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-6 shadow-ambient flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-title text-title-lg text-light-on-surface">
            Facilities &amp; Venue Inventory
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage rooms, furniture, bedding, kitchen equipment, cooling,
            parking, stock quantities, and optional add-on charges.
          </p>
        </div>
        <Button
          variant="primary"
          size="md"
          icon={Plus}
          onClick={openCreateModal}
          className="shrink-0"
        >
          Add Facility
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

      {loading ? (
        <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-10 text-center font-body text-body-md text-light-on-surface-variant">
          Loading facilities and inventory...
        </div>
      ) : amenities.length === 0 ? (
        <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-12 text-center flex flex-col items-center gap-4">
          <Sofa className="w-10 h-10 text-gold-text" aria-hidden="true" />
          <h3 className="font-title text-title-lg text-light-on-surface">
            No Facilities Configured Yet
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
            Add your venue facilities and inventory items to replace the static
            public placeholders with verified counts and pricing.
          </p>
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={openCreateModal}
          >
            Add First Facility
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {amenities.map((item) => (
            <article
              key={item._id}
              className="bg-light-surface-container rounded-xl border border-light-outline-variant p-6 shadow-ambient flex flex-col justify-between gap-4"
            >
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="gold">{item.category}</Badge>
                  <Badge
                    variant={
                      !item.isActive
                        ? 'neutral'
                        : item.availabilityStatus === 'available'
                          ? 'available'
                          : 'pending'
                    }
                  >
                    {!item.isActive ? 'Inactive' : item.availabilityStatus}
                  </Badge>
                </div>

                <h3 className="font-title text-title-lg text-light-on-surface">
                  {item.name}
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {item.description}
                </p>

                <div className="p-3.5 rounded-lg bg-light-surface border border-light-outline-variant flex flex-col gap-1.5 font-body text-body-md">
                  <div className="flex justify-between gap-2">
                    <span className="text-light-on-surface-variant">Stock:</span>
                    <span className="font-mono text-mono-md text-light-on-surface">
                      {item.quantity !== null && item.quantity !== undefined
                        ? `${item.quantity} ${item.unitLabel || 'units'}`
                        : CONFIG_PENDING}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-light-on-surface-variant">
                      Charge ({item.chargeType}):
                    </span>
                    <span className="font-mono text-mono-md text-gold-text">
                      {item.chargeType === 'included' && item.isChargeConfigured
                        ? 'Included'
                        : item.isChargeConfigured &&
                            item.additionalChargePaise !== null
                          ? formatPaiseToInr(item.additionalChargePaise)
                          : CONFIG_PENDING}
                    </span>
                  </div>
                </div>
              </div>

              <footer className="pt-3 border-t border-light-outline-variant flex items-center justify-between gap-2">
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

      {/* Create / Edit Facility Modal */}
      <AdminModal
        isOpen={modalOpen}
        title={editingItem ? 'Edit Facility' : 'Add Facility'}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label
                htmlFor="fac-name"
                className="font-label text-label-lg text-light-on-surface"
              >
                Facility Name *
              </label>
              <input
                id="fac-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    name,
                    slug: editingItem ? prev.slug : toSlug(name),
                  }));
                }}
                placeholder="e.g., Royal Velvet Stage Sofas"
                className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="fac-category"
                className="font-label text-label-lg text-light-on-surface"
              >
                Category *
              </label>
              <select
                id="fac-category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              >
                {FACILITY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="fac-status"
                className="font-label text-label-lg text-light-on-surface"
              >
                Availability Status
              </label>
              <select
                id="fac-status"
                value={form.availabilityStatus}
                onChange={(e) =>
                  setForm({ ...form, availabilityStatus: e.target.value })
                }
                className="min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              >
                <option value="available">Available</option>
                <option value="limited">Limited</option>
                <option value="unavailable">Unavailable</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="fac-qty"
                className="font-label text-label-lg text-light-on-surface"
              >
                Stock Quantity (Leave blank if unconfigured)
              </label>
              <input
                id="fac-qty"
                type="number"
                min="0"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                placeholder="To be configured by owner"
                className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="fac-unit"
                className="font-label text-label-lg text-light-on-surface"
              >
                Unit Label
              </label>
              <input
                id="fac-unit"
                type="text"
                value={form.unitLabel}
                onChange={(e) =>
                  setForm({ ...form, unitLabel: e.target.value })
                }
                placeholder="e.g., chairs, rooms, sets"
                className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="fac-charge-type"
                className="font-label text-label-lg text-light-on-surface"
              >
                Charge Structure
              </label>
              <select
                id="fac-charge-type"
                value={form.chargeType}
                onChange={(e) =>
                  setForm({ ...form, chargeType: e.target.value })
                }
                className="min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              >
                <option value="included">Included in Venue</option>
                <option value="flat">Flat One-Time Charge</option>
                <option value="per_day">Per Celebration Day</option>
                <option value="per_unit">Per Requested Unit</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="fac-charge-inr"
                className="font-label text-label-lg text-light-on-surface"
              >
                Additional Charge (₹ INR)
              </label>
              <input
                id="fac-charge-inr"
                type="number"
                min="0"
                disabled={form.chargeType === 'included'}
                value={
                  form.chargeType === 'included' ? '0' : form.additionalChargeInr
                }
                onChange={(e) =>
                  setForm({ ...form, additionalChargeInr: e.target.value })
                }
                placeholder="Leave blank if unconfigured"
                className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md disabled:opacity-50"
              />
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label
                htmlFor="fac-desc"
                className="font-label text-label-lg text-light-on-surface"
              >
                Description *
              </label>
              <textarea
                id="fac-desc"
                rows={3}
                required
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                className="px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              />
            </div>

            <div className="sm:col-span-2">
              <ImageUploadField
                id="fac-img"
                label="Facility Photograph (Optional)"
                target="amenities"
                imageUrl={form.imageUrl}
                publicId={form.imagePublicId}
                onChange={({ imageUrl, publicId }) =>
                  setForm((prev) => ({
                    ...prev,
                    imageUrl,
                    imagePublicId: publicId,
                  }))
                }
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <label className="inline-flex items-center gap-2 font-label text-label-lg cursor-pointer">
              <input
                type="checkbox"
                checked={form.isSelectableInBooking}
                onChange={(e) =>
                  setForm({ ...form, isSelectableInBooking: e.target.checked })
                }
                className="w-4 h-4 accent-royal-navy"
              />
              <span>Selectable as Booking Add-On</span>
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
              <span>Active on Public Website</span>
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
              {saving ? 'Saving...' : 'Save Facility'}
            </Button>
          </div>
        </form>
      </AdminModal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Facility"
        message={`Permanently delete "${deleteTarget?.name}" from Facilities & Inventory?`}
        confirmLabel="Delete Facility"
        isBusy={deleting}
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
