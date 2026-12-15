const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatPaiseToInr(paise) {
  if (paise === null || paise === undefined || !Number.isFinite(paise)) {
    return null;
  }
  return inrFormatter.format(Math.round(paise / 100));
}
