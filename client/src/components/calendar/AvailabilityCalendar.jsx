import { useState, useMemo, useEffect } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import {
  buildMonthGrid,
  formatDisplayDate,
  getMaxAdvanceIsoDate,
  getMonthYearLabel,
  getTodayIsoLocal,
} from '../../utils/formatDate';
import { useVenueData } from '../../context/VenueDataContext';
import { fetchMonthlyAvailability } from '../../services/publicService';
import CalendarLegend from './CalendarLegend';

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function AvailabilityCalendar({
  startDate,
  endDate,
  onSelectRange,
  onRangeConflict,
  minBookingDate = '',
  maxBookingDate = '',
  maxAdvanceMonths = 18,
  refreshKey = 0,
}) {
  const todayIso = useMemo(() => getTodayIsoLocal(), []);
  const [todayYear, todayMonthNum] = useMemo(
    () => todayIso.split('-').map(Number),
    [todayIso]
  );
  const effectiveMinDate =
    minBookingDate && minBookingDate > todayIso ? minBookingDate : todayIso;
  const effectiveMaxDate = useMemo(
    () => maxBookingDate || getMaxAdvanceIsoDate(maxAdvanceMonths),
    [maxBookingDate, maxAdvanceMonths]
  );

  const minMonth = useMemo(() => {
    const [y, m] = effectiveMinDate.split('-').map(Number);
    if (y && m) {
      return { year: y, month: m - 1 };
    }
    return { year: todayYear, month: todayMonthNum - 1 };
  }, [effectiveMinDate, todayYear, todayMonthNum]);

  const maxMonth = useMemo(() => {
    const [y, m] = effectiveMaxDate.split('-').map(Number);
    if (y && m) {
      return { year: y, month: m - 1 };
    }
    const targetMonthIndex = todayMonthNum - 1 + maxAdvanceMonths;
    return {
      year: todayYear + Math.floor(targetMonthIndex / 12),
      month: targetMonthIndex % 12,
    };
  }, [effectiveMaxDate, todayYear, todayMonthNum, maxAdvanceMonths]);

  const { dbConnected } = useVenueData();
  const [viewMonth, setViewMonth] = useState({
    year: minMonth.year,
    month: minMonth.month,
  });
  const [awaitingEndDate, setAwaitingEndDate] = useState(false);
  const [statusMap, setStatusMap] = useState({});
  const [rangeConflictMessage, setRangeConflictMessage] = useState('');

  useEffect(() => {
    setViewMonth((prev) => {
      const beforeMin =
        prev.year < minMonth.year ||
        (prev.year === minMonth.year && prev.month < minMonth.month);
      if (beforeMin) {
        return { year: minMonth.year, month: minMonth.month };
      }
      return prev;
    });
  }, [minMonth.year, minMonth.month]);

  const currentMonthKey = `${viewMonth.year}-${String(
    viewMonth.month + 1
  ).padStart(2, '0')}`;

  useEffect(() => {
    if (!dbConnected) return undefined;
    let cancelled = false;
    fetchMonthlyAvailability(currentMonthKey)
      .then((data) => {
        if (!cancelled && data?.statusMap) {
          setStatusMap(data.statusMap);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [dbConnected, currentMonthKey, refreshKey]);

  const cells = useMemo(
    () => buildMonthGrid(viewMonth.year, viewMonth.month),
    [viewMonth.year, viewMonth.month]
  );

  const canGoPrev =
    viewMonth.year > minMonth.year ||
    (viewMonth.year === minMonth.year && viewMonth.month > minMonth.month);

  const canGoNext =
    viewMonth.year < maxMonth.year ||
    (viewMonth.year === maxMonth.year && viewMonth.month < maxMonth.month);

  const handlePrevMonth = () => {
    if (!canGoPrev) return;
    setViewMonth((prev) => {
      if (prev.month === 0) return { year: prev.year - 1, month: 11 };
      return { year: prev.year, month: prev.month - 1 };
    });
  };

  const handleNextMonth = () => {
    if (!canGoNext) return;
    setViewMonth((prev) => {
      if (prev.month === 11) return { year: prev.year + 1, month: 0 };
      return { year: prev.year, month: prev.month + 1 };
    });
  };

  const handleDateClick = (iso) => {
    const outOfWindow =
      iso < effectiveMinDate || (effectiveMaxDate && iso > effectiveMaxDate);
    if (outOfWindow || statusMap[iso]) return;

    if (!startDate || !awaitingEndDate || iso < startDate) {
      setRangeConflictMessage('');
      onRangeConflict?.(null);
      onSelectRange(iso, iso);
      setAwaitingEndDate(true);
    } else {
      // Prevent spanning across booked/held/blocked dates and explain clearly
      const conflictingDates = Object.keys(statusMap)
        .filter((lockedDate) => lockedDate >= startDate && lockedDate <= iso)
        .sort()
        .map((date) => ({ date, status: statusMap[date] }));

      if (conflictingDates.length > 0) {
        const formattedList = conflictingDates
          .map(
            (c) =>
              `${formatDisplayDate(c.date)} (${String(c.status).replace(
                '_',
                ' '
              )})`
          )
          .join(', ');
        const msg = `Cannot select ${formatDisplayDate(startDate)} – ${formatDisplayDate(iso)} because the range includes unavailable dates: ${formattedList}. Please select a different date range.`;
        setRangeConflictMessage(msg);
        onRangeConflict?.({
          startDate,
          endDate: iso,
          conflictingDates,
          message: msg,
        });
        return;
      }
      setRangeConflictMessage('');
      onRangeConflict?.(null);
      onSelectRange(startDate, iso);
      setAwaitingEndDate(false);
    }
  };

  const handleClear = () => {
    setRangeConflictMessage('');
    onRangeConflict?.(null);
    onSelectRange('', '');
    setAwaitingEndDate(false);
  };

  return (
    <div className="bg-light-surface-container rounded-xl border border-light-outline-variant p-4 sm:p-6 shadow-ambient flex flex-col gap-5">
      {/* Calendar Header & Month Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-headline text-title-lg text-light-on-surface">
            {getMonthYearLabel(viewMonth.year, viewMonth.month)}
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {!startDate
              ? 'Select a date for a single-day event, or click a second date for a multi-day range.'
              : awaitingEndDate && startDate === endDate
                ? `Selected ${formatDisplayDate(startDate)}. Click a later date to extend into a multi-day range.`
                : `Selected range: ${formatDisplayDate(startDate)} to ${formatDisplayDate(endDate)}`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {startDate ? (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-sm hover:border-light-primary transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={handlePrevMonth}
            disabled={!canGoPrev}
            aria-label="Previous month"
            className="inline-flex items-center justify-center w-11 h-11 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface hover:border-light-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            disabled={!canGoNext}
            aria-label="Next month"
            className="inline-flex items-center justify-center w-11 h-11 rounded-md border border-light-outline-variant bg-light-surface text-light-on-surface hover:border-light-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center">
        {WEEKDAY_HEADERS.map((weekday) => (
          <div
            key={weekday}
            className="font-label text-label-sm text-gold-text uppercase py-1"
          >
            {weekday}
          </div>
        ))}

        {/* Calendar Day Cells */}
        {cells.map((cell, index) => {
          if (!cell) {
            return <div key={`empty-${index}`} className="h-11 sm:h-12" aria-hidden="true" />;
          }

          const isPast = cell.iso < todayIso;
          const isBeforeMinNotice =
            cell.iso >= todayIso && cell.iso < effectiveMinDate;
          const isAfterMaxWindow =
            Boolean(effectiveMaxDate) && cell.iso > effectiveMaxDate;
          const isOutOfWindow = isPast || isBeforeMinNotice || isAfterMaxWindow;
          const liveStatus = statusMap[cell.iso] || null;
          const isUnavailableLive = Boolean(liveStatus);
          const isCellDisabled = isOutOfWindow || isUnavailableLive;
          const isStart = Boolean(startDate && cell.iso === startDate);
          const isEnd = Boolean(endDate && cell.iso === endDate);
          const isInRange = Boolean(
            startDate &&
              endDate &&
              cell.iso > startDate &&
              cell.iso < endDate
          );
          const isToday = cell.iso === todayIso;

          let cellClasses =
            'bg-light-surface text-light-on-surface border-light-outline-variant hover:border-light-primary hover:bg-light-secondary-container/40';
          if (isOutOfWindow) {
            cellClasses =
              'bg-light-surface-container-low text-light-outline/60 border-transparent cursor-not-allowed';
          } else if (liveStatus === 'booked') {
            cellClasses =
              'bg-status-booked/12 text-status-booked border-status-booked/40 cursor-not-allowed';
          } else if (liveStatus === 'temporary_hold') {
            cellClasses =
              'bg-status-reserved/12 text-status-reserved border-status-reserved/40 cursor-not-allowed';
          } else if (liveStatus === 'blocked') {
            cellClasses =
              'bg-status-blocked/15 text-status-blocked border-status-blocked/40 cursor-not-allowed';
          } else if (isStart || isEnd) {
            cellClasses =
              'bg-light-primary text-pure-white border-champagne-gold ring-2 ring-champagne-gold/60 font-bold';
          } else if (isInRange) {
            cellClasses =
              'bg-light-secondary-container text-light-on-secondary-container border-champagne-gold/60 font-bold';
          }

          let disabledReason = ' (Selectable)';
          if (isPast) {
            disabledReason = ' (Past date, unavailable)';
          } else if (isBeforeMinNotice) {
            disabledReason = ' (Within minimum advance notice window, unavailable)';
          } else if (isAfterMaxWindow) {
            disabledReason = ' (Beyond maximum advance booking window, unavailable)';
          } else if (liveStatus) {
            disabledReason = ` (${liveStatus.replace('_', ' ')})`;
          } else if (isStart || isEnd) {
            disabledReason = ' (Selected)';
          }

          return (
            <button
              key={cell.iso}
              type="button"
              disabled={isCellDisabled}
              onClick={() => handleDateClick(cell.iso)}
              title={disabledReason.trim().replace(/^\(|\)$/g, '')}
              aria-label={`${formatDisplayDate(cell.iso)}${disabledReason}`}
              aria-pressed={isStart || isEnd || isInRange}
              className={`relative h-11 sm:h-12 w-full rounded-md border font-body text-body-md tabular-nums flex flex-col items-center justify-center transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-light-primary ${
                isCellDisabled ? '' : 'cursor-pointer'
              } ${cellClasses}`}
            >
              <span>{cell.day}</span>
              {isToday && !isStart && !isEnd ? (
                <span
                  className="w-1.5 h-1.5 rounded-full bg-gold-text mt-0.5"
                  aria-hidden="true"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      {rangeConflictMessage ? (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-status-booked/10 border border-status-booked/30 text-status-booked font-body text-body-md flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="w-5 h-5 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{rangeConflictMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setRangeConflictMessage('');
              onRangeConflict?.(null);
            }}
            className="text-label-sm font-label underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <CalendarLegend />
    </div>
  );
}
