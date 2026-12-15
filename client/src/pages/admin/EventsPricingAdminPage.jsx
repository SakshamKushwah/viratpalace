import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  IndianRupee,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import { useVenueData } from '../../context/VenueDataContext';
import { CONFIG_PENDING } from '../../config/venueInfo';
import {
  createAdminEvent,
  createAdminPricingRule,
  deleteAdminEvent,
  deleteAdminPricingRule,
  fetchAdminEvents,
  fetchAdminPricingRules,
  updateAdminEvent,
  updateAdminPricingRule,
} from '../../services/adminService';
import { formatPaiseToInr } from '../../utils/formatCurrency';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import AdminModal from '../../components/admin/AdminModal';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import ImageUploadField from '../../components/admin/ImageUploadField';

const WEEKDAY_LABELS = [
  { day: 0, label: 'Sun' },
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
  { day: 6, label: 'Sat' },
];

function toSlug(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const EMPTY_EVENT_FORM = {
  name: '',
  slug: '',
  eyebrow: '',
  description: '',
  basePriceInr: '',
  defaultCapacity: '',
  coverImageUrl: '',
  coverImagePublicId: null,
  highlightsText: '',
  displayOrder: '0',
  isActive: true,
};

const EMPTY_RULE_FORM = {
  name: '',
  ruleType: 'weekday_weekend',
  adjustmentType: 'percentage_increase',
  valueInput: '',
  daysOfWeek: [5, 6, 0],
  startDate: '',
  endDate: '',
  minDays: '1',
  priority: '10',
  isStackable: false,
  isPubliclyVisible: true,
  isActive: true,
};

export default function EventsPricingAdminPage() {
  useDocumentMeta({ title: 'Events & Pricing Management' });
  const { refreshVenueData } = useVenueData();

  const [activeTab, setActiveTab] = useState('events');
  const [events, setEvents] = useState([]);
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Event Modal State
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [eventForm, setEventForm] = useState(EMPTY_EVENT_FORM);
  const [eventFormError, setEventFormError] = useState('');
  const [savingEvent, setSavingEvent] = useState(false);

  // Rule Modal State
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [ruleForm, setRuleForm] = useState(EMPTY_RULE_FORM);
  const [ruleFormError, setRuleFormError] = useState('');
  const [savingRule, setSavingRule] = useState(false);

  // Delete Confirmation State
  const [deleteTarget, setDeleteTarget] = useState(null); // { kind: 'event' | 'rule', doc }
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [evts, rls] = await Promise.all([
        fetchAdminEvents(),
        fetchAdminPricingRules(),
      ]);
      setEvents(evts);
      setRules(rls);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to load events and pricing rules.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Event Handlers
  const openCreateEvent = () => {
    setEditingEvent(null);
    setEventForm(EMPTY_EVENT_FORM);
    setEventFormError('');
    setEventModalOpen(true);
  };

  const openEditEvent = (evt) => {
    setEditingEvent(evt);
    setEventForm({
      name: evt.name || '',
      slug: evt.slug || '',
      eyebrow: evt.eyebrow || '',
      description: evt.description || '',
      basePriceInr:
        evt.isPriceConfigured && evt.basePricePaise !== null
          ? String(evt.basePricePaise / 100)
          : '',
      defaultCapacity: evt.defaultCapacity ? String(evt.defaultCapacity) : '',
      coverImageUrl: evt.coverImageUrl || '',
      coverImagePublicId: evt.coverImagePublicId || null,
      highlightsText: (evt.highlights || []).join('\n'),
      displayOrder: String(evt.displayOrder ?? 0),
      isActive: evt.isActive !== false,
    });
    setEventFormError('');
    setEventModalOpen(true);
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    setEventFormError('');

    if (eventForm.name.trim().length < 2) {
      setEventFormError('Event name must be at least 2 characters.');
      return;
    }
    if (eventForm.description.trim().length < 5) {
      setEventFormError('Event description must be at least 5 characters.');
      return;
    }

    let basePricePaise = null;
    let isPriceConfigured = false;
    if (eventForm.basePriceInr.trim() !== '') {
      const parsedInr = Number(eventForm.basePriceInr);
      if (Number.isNaN(parsedInr) || parsedInr < 0) {
        setEventFormError('Base price in INR must be 0 or greater.');
        return;
      }
      basePricePaise = Math.round(parsedInr * 100);
      isPriceConfigured = true;
    }

    let defaultCapacity = null;
    if (eventForm.defaultCapacity.trim() !== '') {
      const cap = Number.parseInt(eventForm.defaultCapacity, 10);
      if (Number.isNaN(cap) || cap < 1) {
        setEventFormError('Default capacity must be at least 1.');
        return;
      }
      defaultCapacity = cap;
    }

    const payload = {
      name: eventForm.name.trim(),
      slug: eventForm.slug.trim() || toSlug(eventForm.name),
      eyebrow: eventForm.eyebrow.trim() || null,
      description: eventForm.description.trim(),
      basePricePaise,
      isPriceConfigured,
      defaultCapacity,
      coverImageUrl: eventForm.coverImageUrl.trim() || null,
      coverImagePublicId: eventForm.coverImageUrl.trim()
        ? eventForm.coverImagePublicId || null
        : null,
      highlights: eventForm.highlightsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      displayOrder: Number.parseInt(eventForm.displayOrder, 10) || 0,
      isActive: eventForm.isActive,
    };

    setSavingEvent(true);
    try {
      if (editingEvent) {
        await updateAdminEvent(editingEvent._id, payload);
        setFeedback({ type: 'success', message: 'Event category updated.' });
      } else {
        await createAdminEvent(payload);
        setFeedback({ type: 'success', message: 'Event category created.' });
      }
      setEventModalOpen(false);
      await loadData();
      if (typeof refreshVenueData === 'function') refreshVenueData();
    } catch (err) {
      setEventFormError(err?.message || 'Failed to save event category.');
    } finally {
      setSavingEvent(false);
    }
  };

  // Rule Handlers
  const openCreateRule = () => {
    setEditingRule(null);
    setRuleForm(EMPTY_RULE_FORM);
    setRuleFormError('');
    setRuleModalOpen(true);
  };

  const openEditRule = (rule) => {
    const isFixed = rule.adjustmentType?.startsWith('fixed_');
    setEditingRule(rule);
    setRuleForm({
      name: rule.name || '',
      ruleType: rule.ruleType || 'weekday_weekend',
      adjustmentType: rule.adjustmentType || 'percentage_increase',
      valueInput:
        rule.value !== undefined
          ? String(isFixed ? rule.value / 100 : rule.value)
          : '',
      daysOfWeek: rule.daysOfWeek || [],
      startDate: rule.startDate || '',
      endDate: rule.endDate || '',
      minDays: String(rule.minDays ?? 1),
      priority: String(rule.priority ?? 10),
      isStackable: Boolean(rule.isStackable),
      isPubliclyVisible: rule.isPubliclyVisible !== false,
      isActive: rule.isActive !== false,
    });
    setRuleFormError('');
    setRuleModalOpen(true);
  };

  const toggleRuleDay = (dayIndex) => {
    setRuleForm((prev) => ({
      ...prev,
      daysOfWeek: prev.daysOfWeek.includes(dayIndex)
        ? prev.daysOfWeek.filter((d) => d !== dayIndex)
        : [...prev.daysOfWeek, dayIndex].sort(),
    }));
  };

  const handleSaveRule = async (e) => {
    e.preventDefault();
    setRuleFormError('');

    if (ruleForm.name.trim().length < 2) {
      setRuleFormError('Rule name must be at least 2 characters.');
      return;
    }

    const rawVal = Number(ruleForm.valueInput);
    if (ruleForm.valueInput.trim() === '' || Number.isNaN(rawVal) || rawVal < 0) {
      setRuleFormError('Enter a valid non-negative adjustment value.');
      return;
    }

    const isFixed = ruleForm.adjustmentType.startsWith('fixed_');
    if (!isFixed && rawVal > 100) {
      setRuleFormError('Percentage adjustment cannot exceed 100%.');
      return;
    }

    if (
      ruleForm.ruleType === 'weekday_weekend' &&
      ruleForm.daysOfWeek.length === 0
    ) {
      setRuleFormError('Select at least one day of the week.');
      return;
    }

    if (
      (ruleForm.ruleType === 'seasonal' ||
        ruleForm.ruleType === 'special_date') &&
      (!ruleForm.startDate || !ruleForm.endDate)
    ) {
      setRuleFormError('Start date and end date are required for date rules.');
      return;
    }

    const payload = {
      name: ruleForm.name.trim(),
      ruleType: ruleForm.ruleType,
      adjustmentType: ruleForm.adjustmentType,
      value: isFixed ? Math.round(rawVal * 100) : rawVal,
      daysOfWeek:
        ruleForm.ruleType === 'weekday_weekend' ? ruleForm.daysOfWeek : [],
      startDate: ruleForm.startDate || null,
      endDate: ruleForm.endDate || null,
      minDays: Number.parseInt(ruleForm.minDays, 10) || 1,
      priority: Number.parseInt(ruleForm.priority, 10) || 10,
      isStackable: ruleForm.isStackable,
      isPubliclyVisible: ruleForm.isPubliclyVisible,
      isActive: ruleForm.isActive,
    };

    setSavingRule(true);
    try {
      if (editingRule) {
        await updateAdminPricingRule(editingRule._id, payload);
        setFeedback({ type: 'success', message: 'Pricing rule updated.' });
      } else {
        await createAdminPricingRule(payload);
        setFeedback({ type: 'success', message: 'Pricing rule created.' });
      }
      setRuleModalOpen(false);
      await loadData();
    } catch (err) {
      setRuleFormError(err?.message || 'Failed to save pricing rule.');
    } finally {
      setSavingRule(false);
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.kind === 'event') {
        await deleteAdminEvent(deleteTarget.doc._id);
        setFeedback({ type: 'success', message: 'Event category deleted.' });
      } else {
        await deleteAdminPricingRule(deleteTarget.doc._id);
        setFeedback({ type: 'success', message: 'Pricing rule deleted.' });
      }
      setDeleteTarget(null);
      await loadData();
      if (typeof refreshVenueData === 'function') refreshVenueData();
    } catch (err) {
      setDeleteTarget(null);
      setFeedback({
        type: 'error',
        message: err?.message || 'Deletion failed.',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Tabs & Primary Action */}
      <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-5 shadow-ambient flex flex-wrap items-center justify-between gap-4">
        <div role="tablist" className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'events'}
            onClick={() => setActiveTab('events')}
            className={`px-4 py-2.5 min-h-[44px] rounded-md font-label text-label-lg cursor-pointer transition-colors ${
              activeTab === 'events'
                ? 'bg-light-primary text-pure-white'
                : 'bg-light-surface text-light-on-surface border border-light-outline-variant'
            }`}
          >
            Event Categories ({events.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rules'}
            onClick={() => setActiveTab('rules')}
            className={`px-4 py-2.5 min-h-[44px] rounded-md font-label text-label-lg cursor-pointer transition-colors ${
              activeTab === 'rules'
                ? 'bg-light-primary text-pure-white'
                : 'bg-light-surface text-light-on-surface border border-light-outline-variant'
            }`}
          >
            Pricing Rules ({rules.length})
          </button>
        </div>

        {activeTab === 'events' ? (
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={openCreateEvent}
          >
            Add Event Category
          </Button>
        ) : (
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={openCreateRule}
          >
            Add Pricing Rule
          </Button>
        )}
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
          Loading events and pricing configuration...
        </div>
      ) : activeTab === 'events' ? (
        events.length === 0 ? (
          <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-12 text-center flex flex-col items-center gap-4">
            <IndianRupee className="w-10 h-10 text-gold-text" aria-hidden="true" />
            <h3 className="font-title text-title-lg text-light-on-surface">
              No Event Categories in Database Yet
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
              Create your celebration categories and set verified base prices in
              INR—no default prices are ever assumed.
            </p>
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={openCreateEvent}
            >
              Create First Event Category
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {events.map((evt) => {
              const configured =
                evt.isPriceConfigured && evt.basePricePaise !== null;
              return (
                <article
                  key={evt._id}
                  className="bg-light-surface-container rounded-xl border border-light-outline-variant p-6 shadow-ambient flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant={evt.isActive ? 'available' : 'neutral'}>
                        {evt.isActive ? 'Active' : 'Hidden'}
                      </Badge>
                      <Badge variant={configured ? 'gold' : 'pending'}>
                        {configured
                          ? 'Price Configured'
                          : 'Price Configuration Required'}
                      </Badge>
                    </div>

                    <h3 className="font-title text-title-lg text-light-on-surface">
                      {evt.name}
                    </h3>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {evt.description}
                    </p>

                    <div className="p-3.5 rounded-lg bg-light-surface border border-light-outline-variant flex items-center justify-between gap-2">
                      <span className="font-label text-label-sm uppercase text-light-on-surface-variant">
                        Base Per-Day Rate
                      </span>
                      <span className="font-mono text-mono-md font-bold text-light-primary">
                        {configured
                          ? formatPaiseToInr(evt.basePricePaise)
                          : CONFIG_PENDING}
                      </span>
                    </div>
                  </div>

                  <footer className="pt-3 border-t border-light-outline-variant flex items-center justify-between gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      icon={Edit3}
                      onClick={() => openEditEvent(evt)}
                    >
                      Configure Price / Edit
                    </Button>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({ kind: 'event', doc: evt })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-md text-status-booked hover:bg-status-booked/10 font-label text-label-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </footer>
                </article>
              );
            })}
          </div>
        )
      ) : rules.length === 0 ? (
        <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-12 text-center flex flex-col items-center gap-4">
          <Sparkles className="w-10 h-10 text-gold-text" aria-hidden="true" />
          <h3 className="font-title text-title-lg text-light-on-surface">
            No Dynamic Pricing Rules Added Yet
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
            Create weekday/weekend modifiers, seasonal wedding rate rules,
            auspicious special-date overrides, or multi-day discounts.
          </p>
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={openCreateRule}
          >
            Add First Pricing Rule
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {rules.map((rule) => {
            const isFixed = rule.adjustmentType?.startsWith('fixed_');
            const isDecrease = rule.adjustmentType?.endsWith('_decrease');
            const formattedValue = isFixed
              ? formatPaiseToInr(rule.value)
              : `${rule.value}%`;

            return (
              <article
                key={rule._id}
                className="bg-light-surface-container rounded-xl border border-light-outline-variant p-6 shadow-ambient flex flex-col justify-between gap-4"
              >
                <div className="flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="gold">
                      {rule.ruleType.replace('_', ' ')}
                    </Badge>
                    <Badge variant={rule.isActive ? 'available' : 'neutral'}>
                      {rule.isActive ? 'Active' : 'Disabled'}
                    </Badge>
                  </div>
                  <h3 className="font-title text-title-lg text-light-on-surface">
                    {rule.name}
                  </h3>
                  <div className="font-mono text-mono-md text-light-primary font-bold">
                    Adjustment: {isDecrease ? '-' : '+'} {formattedValue} (Priority{' '}
                    {rule.priority})
                  </div>
                  {rule.startDate ? (
                    <div className="font-body text-body-md text-light-on-surface-variant">
                      Dates: {rule.startDate} to {rule.endDate || rule.startDate}
                    </div>
                  ) : null}
                </div>

                <footer className="pt-3 border-t border-light-outline-variant flex items-center justify-between gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={Edit3}
                    onClick={() => openEditRule(rule)}
                  >
                    Edit Rule
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ kind: 'rule', doc: rule })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-md text-status-booked hover:bg-status-booked/10 font-label text-label-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
      )}

      {/* Event Modal */}
      <AdminModal
        isOpen={eventModalOpen}
        title={editingEvent ? 'Edit Event Category' : 'Add Event Category'}
        onClose={() => setEventModalOpen(false)}
      >
        <form onSubmit={handleSaveEvent} className="flex flex-col gap-4">
          {eventFormError ? (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-status-booked/10 border border-status-booked/30 text-status-booked font-body text-body-md"
            >
              {eventFormError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="evt-name"
                className="font-label text-label-lg text-light-on-surface"
              >
                Event Name *
              </label>
              <input
                id="evt-name"
                type="text"
                required
                value={eventForm.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setEventForm((prev) => ({
                    ...prev,
                    name,
                    slug: editingEvent ? prev.slug : toSlug(name),
                  }));
                }}
                placeholder="e.g., Marriage"
                className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="evt-price"
                className="font-label text-label-lg text-light-on-surface"
              >
                Base Rate per Day (₹ INR)
              </label>
              <input
                id="evt-price"
                type="number"
                min="0"
                value={eventForm.basePriceInr}
                onChange={(e) =>
                  setEventForm({ ...eventForm, basePriceInr: e.target.value })
                }
                placeholder="Leave blank if unconfigured"
                className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="evt-eyebrow"
                className="font-label text-label-lg text-light-on-surface"
              >
                Subtitle / Badge
              </label>
              <input
                id="evt-eyebrow"
                type="text"
                value={eventForm.eyebrow}
                onChange={(e) =>
                  setEventForm({ ...eventForm, eyebrow: e.target.value })
                }
                placeholder="e.g., Full-Estate Celebration"
                className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="evt-cap"
                className="font-label text-label-lg text-light-on-surface"
              >
                Suggested Guest Capacity
              </label>
              <input
                id="evt-cap"
                type="number"
                min="1"
                value={eventForm.defaultCapacity}
                onChange={(e) =>
                  setEventForm({
                    ...eventForm,
                    defaultCapacity: e.target.value,
                  })
                }
                placeholder="Optional"
                className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label
                htmlFor="evt-desc"
                className="font-label text-label-lg text-light-on-surface"
              >
                Description *
              </label>
              <textarea
                id="evt-desc"
                rows={2}
                required
                value={eventForm.description}
                onChange={(e) =>
                  setEventForm({ ...eventForm, description: e.target.value })
                }
                className="px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              />
            </div>

            <div className="sm:col-span-2">
              <ImageUploadField
                id="evt-cover"
                label="Event Cover Image (Optional)"
                target="events"
                imageUrl={eventForm.coverImageUrl}
                publicId={eventForm.coverImagePublicId}
                onChange={({ imageUrl, publicId }) =>
                  setEventForm((prev) => ({
                    ...prev,
                    coverImageUrl: imageUrl,
                    coverImagePublicId: publicId,
                  }))
                }
              />
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label
                htmlFor="evt-highlights"
                className="font-label text-label-lg text-light-on-surface"
              >
                Included Highlights (One per line)
              </label>
              <textarea
                id="evt-highlights"
                rows={3}
                value={eventForm.highlightsText}
                onChange={(e) =>
                  setEventForm({ ...eventForm, highlightsText: e.target.value })
                }
                className="px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 font-label text-label-lg cursor-pointer">
            <input
              type="checkbox"
              checked={eventForm.isActive}
              onChange={(e) =>
                setEventForm({ ...eventForm, isActive: e.target.checked })
              }
              className="w-4 h-4 accent-royal-navy"
            />
            <span>Active on Public Website</span>
          </label>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-light-outline-variant">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEventModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={savingEvent}
            >
              {savingEvent ? 'Saving...' : 'Save Event'}
            </Button>
          </div>
        </form>
      </AdminModal>

      {/* Pricing Rule Modal */}
      <AdminModal
        isOpen={ruleModalOpen}
        title={editingRule ? 'Edit Pricing Rule' : 'Add Pricing Rule'}
        onClose={() => setRuleModalOpen(false)}
      >
        <form onSubmit={handleSaveRule} className="flex flex-col gap-4">
          {ruleFormError ? (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-status-booked/10 border border-status-booked/30 text-status-booked font-body text-body-md"
            >
              {ruleFormError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label
                htmlFor="rule-name"
                className="font-label text-label-lg text-light-on-surface"
              >
                Rule Name *
              </label>
              <input
                id="rule-name"
                type="text"
                required
                value={ruleForm.name}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, name: e.target.value })
                }
                placeholder="e.g., Weekend Celebration Adjustment"
                className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="rule-type"
                className="font-label text-label-lg text-light-on-surface"
              >
                Rule Category *
              </label>
              <select
                id="rule-type"
                value={ruleForm.ruleType}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, ruleType: e.target.value })
                }
                className="min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              >
                <option value="weekday_weekend">Weekday / Weekend</option>
                <option value="seasonal">Seasonal Date Window</option>
                <option value="special_date">Special / Auspicious Date</option>
                <option value="discount">Multi-Day / Promo Discount</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="rule-adj"
                className="font-label text-label-lg text-light-on-surface"
              >
                Adjustment Type *
              </label>
              <select
                id="rule-adj"
                value={ruleForm.adjustmentType}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, adjustmentType: e.target.value })
                }
                className="min-h-[44px] px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              >
                <option value="percentage_increase">Percentage Increase (+%)</option>
                <option value="percentage_decrease">Percentage Decrease (-%)</option>
                <option value="fixed_increase">Fixed INR Increase (+₹)</option>
                <option value="fixed_decrease">Fixed INR Decrease (-₹)</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="rule-val"
                className="font-label text-label-lg text-light-on-surface"
              >
                {ruleForm.adjustmentType.startsWith('fixed_')
                  ? 'Amount (₹ INR) *'
                  : 'Percentage (0–100%) *'}
              </label>
              <input
                id="rule-val"
                type="number"
                min="0"
                required
                value={ruleForm.valueInput}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, valueInput: e.target.value })
                }
                className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="rule-priority"
                className="font-label text-label-lg text-light-on-surface"
              >
                Priority
              </label>
              <input
                id="rule-priority"
                type="number"
                value={ruleForm.priority}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, priority: e.target.value })
                }
                className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
              />
            </div>

            {ruleForm.ruleType === 'weekday_weekend' ? (
              <div className="flex flex-col gap-2 sm:col-span-2">
                <span className="font-label text-label-lg text-light-on-surface">
                  Applicable Days of Week *
                </span>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAY_LABELS.map((w) => {
                    const selected = ruleForm.daysOfWeek.includes(w.day);
                    return (
                      <button
                        key={w.day}
                        type="button"
                        onClick={() => toggleRuleDay(w.day)}
                        aria-pressed={selected}
                        className={`px-3.5 py-2 min-h-[40px] rounded-md font-label text-label-sm border cursor-pointer ${
                          selected
                            ? 'bg-light-primary text-pure-white border-light-primary'
                            : 'bg-light-surface text-light-on-surface border-light-outline-variant'
                        }`}
                      >
                        {w.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="rule-start"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    Start Date
                  </label>
                  <input
                    id="rule-start"
                    type="date"
                    value={ruleForm.startDate}
                    onChange={(e) =>
                      setRuleForm({ ...ruleForm, startDate: e.target.value })
                    }
                    className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="rule-end"
                    className="font-label text-label-lg text-light-on-surface"
                  >
                    End Date
                  </label>
                  <input
                    id="rule-end"
                    type="date"
                    value={ruleForm.endDate}
                    onChange={(e) =>
                      setRuleForm({ ...ruleForm, endDate: e.target.value })
                    }
                    className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
                  />
                </div>
              </>
            )}

            {ruleForm.ruleType === 'discount' ? (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="rule-min-days"
                  className="font-label text-label-lg text-light-on-surface"
                >
                  Minimum Booking Days
                </label>
                <input
                  id="rule-min-days"
                  type="number"
                  min="1"
                  value={ruleForm.minDays}
                  onChange={(e) =>
                    setRuleForm({ ...ruleForm, minDays: e.target.value })
                  }
                  className="min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md"
                />
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-1">
            <label className="inline-flex items-center gap-2 font-label text-label-lg cursor-pointer">
              <input
                type="checkbox"
                checked={ruleForm.isActive}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, isActive: e.target.checked })
                }
                className="w-4 h-4 accent-royal-navy"
              />
              <span>Active</span>
            </label>
            <label className="inline-flex items-center gap-2 font-label text-label-lg cursor-pointer">
              <input
                type="checkbox"
                checked={ruleForm.isPubliclyVisible}
                onChange={(e) =>
                  setRuleForm({
                    ...ruleForm,
                    isPubliclyVisible: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-royal-navy"
              />
              <span>Show on Public Pricing Page</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-light-outline-variant">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRuleModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={savingRule}
            >
              {savingRule ? 'Saving...' : 'Save Pricing Rule'}
            </Button>
          </div>
        </form>
      </AdminModal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title={
          deleteTarget?.kind === 'event'
            ? 'Delete Event Category'
            : 'Delete Pricing Rule'
        }
        message={`Permanently delete "${deleteTarget?.doc?.name}"?`}
        confirmLabel="Delete"
        isBusy={deleting}
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
