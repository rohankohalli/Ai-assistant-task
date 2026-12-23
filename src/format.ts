import i18n from "./i18n";

/** Amounts are whole rupees. Intl follows the active language (en-IN, gu-IN later). */
export function formatRupees(amount: number): string {
  const locale = i18n.language === "gu" ? "gu-IN" : "en-IN";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(iso: string): string {
  const locale = i18n.language === "gu" ? "gu-IN" : "en-IN";
  // Parse YYYY-MM-DD as local calendar date so timezone offsets don't shift the day.
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(iso);
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date);
}

export function formatPercent(ratio: number): string {
  const locale = i18n.language === "gu" ? "gu-IN" : "en-IN";
  return new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 0,
  }).format(ratio);
}
