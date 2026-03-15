export function currentMonthUtc() {
  return new Date().toISOString().slice(0, 7);
}

export function normalizeMonth(value: unknown) {
  if (typeof value !== "string") return currentMonthUtc();
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}$/.test(trimmed)) return trimmed;
  return currentMonthUtc();
}

export function monthRange(month: string) {
  const [yearStr, monthStr] = month.split("-");
  const year = Number.parseInt(yearStr, 10);
  const monthIndex = Number.parseInt(monthStr, 10) - 1; // 0-based

  const start = new Date(Date.UTC(year, monthIndex, 1)).toISOString().slice(0, 10);
  const end = new Date(Date.UTC(year, monthIndex + 1, 1)).toISOString().slice(0, 10);

  return { start, end };
}

export function todayUtc() {
  return new Date().toISOString().slice(0, 10);
}

export function monthStartDate(month: string) {
  return `${month}-01`;
}

export function defaultPaymentDate() {
  return todayUtc();
}
