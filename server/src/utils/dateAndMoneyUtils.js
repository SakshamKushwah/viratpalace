export const IST_TIMEZONE = 'Asia/Kolkata';
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const istDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: IST_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const istDateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: IST_TIMEZONE,
  year: 'numeric',
  month: 'short',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
});

export function getTodayIstDate() {
  return istDateFormatter.format(new Date());
}

export function addDaysToIstDate(isoDate, days = 0) {
  if (!isValidIsoDateString(isoDate)) return null;
  const [year, month, day] = isoDate.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utc.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMinBookingIstDate(noticeDays = 10) {
  const safeNotice = Math.max(0, Number.isFinite(Number(noticeDays)) ? Number(noticeDays) : 10);
  return addDaysToIstDate(getTodayIstDate(), safeNotice);
}

export function getMaxAdvanceIstDate(monthsAhead = 18) {
  const todayIst = getTodayIstDate();
  const [year, month, day] = todayIst.split('-').map(Number);
  const targetMonthIndex = month - 1 + monthsAhead;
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

export function normalizeIndianMobile(raw) {
  return String(raw || '')
    .replace(/[\s\-()]/g, '')
    .replace(/^(\+91|91)(?=\d{10}$)/, '');
}

export function formatIstDateTime(dateInput = new Date()) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return null;
  return `${istDateTimeFormatter.format(date)} IST`;
}

export function isValidIsoDateString(value) {
  if (typeof value !== 'string' || !ISO_DATE_REGEX.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

export function enumerateIsoDateRange(startDate, endDate) {
  if (!isValidIsoDateString(startDate) || !isValidIsoDateString(endDate)) {
    return [];
  }
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  if (endUtc < startUtc) return [];

  const dates = [];
  const oneDayMs = 24 * 60 * 60 * 1000;
  for (let ts = startUtc; ts <= endUtc; ts += oneDayMs) {
    const d = new Date(ts);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${day}`);
  }
  return dates;
}

export function getDayOfWeekFromIso(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sun .. 6 = Sat
}

export function isNonNegativeIntegerPaise(value) {
  return Number.isInteger(value) && value >= 0;
}

export function paiseToRupees(paise) {
  if (paise === null || paise === undefined) return null;
  return Number((paise / 100).toFixed(2));
}
