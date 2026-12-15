export const IST_TIMEZONE = 'Asia/Kolkata';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const istDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: IST_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function formatUtcDateToIso(utcDate) {
  const year = utcDate.getUTCFullYear();
  const month = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(utcDate.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayIsoIst(referenceDate = new Date()) {
  const dateObj =
    referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  if (Number.isNaN(dateObj.getTime())) return '';
  return istDateFormatter.format(dateObj);
}

export function toIsoDateString(date) {
  return getTodayIsoIst(date);
}

export function getTodayIsoLocal(referenceDate = new Date()) {
  return getTodayIsoIst(referenceDate);
}

export function parseIsoDate(isoString) {
  if (!isoString || typeof isoString !== 'string' || !ISO_DATE_REGEX.test(isoString)) {
    return null;
  }
  const [year, month, day] = isoString.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

export function addDaysToIsoDate(isoDate, days = 0) {
  const base = parseIsoDate(isoDate);
  if (!base) return '';
  const shifted = new Date(
    Date.UTC(
      base.getUTCFullYear(),
      base.getUTCMonth(),
      base.getUTCDate() + Number(days || 0)
    )
  );
  return formatUtcDateToIso(shifted);
}

export function getMinBookingIsoDate(noticeDays = 10, referenceDate = new Date()) {
  const safeNotice = Math.max(
    0,
    Number.isFinite(Number(noticeDays)) ? Number(noticeDays) : 10
  );
  return addDaysToIsoDate(getTodayIsoIst(referenceDate), safeNotice);
}

export function getMaxAdvanceIsoDate(
  monthsAhead = 18,
  referenceDate = new Date()
) {
  const todayIst = getTodayIsoIst(referenceDate);
  if (!todayIst) return '';
  const [year, month, day] = todayIst.split('-').map(Number);
  const targetMonthIndex = month - 1 + Number(monthsAhead || 18);
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const targetMonth = (targetMonthIndex % 12) + 1;
  const maxDayInTargetMonth = new Date(
    Date.UTC(targetYear, targetMonth, 0)
  ).getUTCDate();
  const clampedDay = Math.min(day, maxDayInTargetMonth);
  return `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(
    clampedDay
  ).padStart(2, '0')}`;
}

export function formatDisplayDate(isoString) {
  const utc = parseIsoDate(isoString);
  if (!utc) return '';
  const day = String(utc.getUTCDate()).padStart(2, '0');
  const month = SHORT_MONTH_NAMES[utc.getUTCMonth()];
  const year = utc.getUTCFullYear();
  return `${day} ${month} ${year}`;
}

export function formatIsoTimestampToDisplayDate(timestamp) {
  if (!timestamp) return '';
  const dateObj = timestamp instanceof Date ? timestamp : new Date(timestamp);
  if (Number.isNaN(dateObj.getTime())) return '';
  const istIso = getTodayIsoIst(dateObj);
  return formatDisplayDate(istIso);
}

export function getMonthYearLabel(year, monthIndex) {
  return `${MONTH_NAMES[monthIndex]} ${year}`;
}

export function getInclusiveDays(startIso, endIso) {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso || startIso);
  if (!start || !end) return null;
  const diffMs = end.getTime() - start.getTime();
  if (diffMs < 0) return null;
  return Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1;
}

export function buildMonthGrid(year, monthIndex) {
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1));
  const startWeekday = firstOfMonth.getUTCDay(); // 0 = Sun ... 6 = Sat
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();

  const cells = [];
  for (let i = 0; i < startWeekday; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const utcDate = new Date(Date.UTC(year, monthIndex, day));
    cells.push({
      day,
      iso: formatUtcDateToIso(utcDate),
    });
  }
  return cells;
}
