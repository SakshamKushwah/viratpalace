import { CONFIG_PENDING } from '../../config/venueInfo';

const LEGEND_ITEMS = [
  {
    label: 'Available',
    dotClass: 'bg-status-available',
    borderClass: 'border-status-available/30 bg-status-available/10 text-status-available',
  },
  {
    label: 'Booked',
    dotClass: 'bg-status-booked',
    borderClass: 'border-status-booked/30 bg-status-booked/10 text-status-booked',
  },
  {
    label: 'Temporary Hold',
    dotClass: 'bg-status-reserved',
    borderClass: 'border-status-reserved/30 bg-status-reserved/10 text-status-reserved',
  },
  {
    label: 'Blocked',
    dotClass: 'bg-status-blocked',
    borderClass: 'border-status-blocked/30 bg-status-blocked/10 text-status-blocked',
  },
];

export default function CalendarLegend() {
  return (
    <div className="flex flex-col gap-3 pt-4 border-t border-light-outline-variant">
      <div className="flex flex-wrap items-center gap-2.5" aria-label="Calendar availability status legend">
        {LEGEND_ITEMS.map((item) => (
          <span
            key={item.label}
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border font-label text-label-sm ${item.borderClass}`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.dotClass}`}
              aria-hidden="true"
            />
            <span>{item.label}</span>
          </span>
        ))}
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-light-primary bg-light-primary text-pure-white font-label text-label-sm">
          <span
            className="w-2.5 h-2.5 rounded-full bg-champagne-gold shrink-0"
            aria-hidden="true"
          />
          <span>Selected Date</span>
        </span>
      </div>

      <p className="font-body text-body-md text-light-on-surface-variant">
        Live calendar availability feed:{' '}
        <span className="font-mono text-mono-md text-gold-text italic">
          {CONFIG_PENDING}
        </span>{' '}
        (all future dates are selectable below for booking summary preview;
        actual date availability must be confirmed by Virat Palace).
      </p>
    </div>
  );
}
