import { CURRENCY } from "@/lib/constants";

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function formatPrice(price: number | null): string | null {
  if (price === null) return null;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: CURRENCY,
    maximumFractionDigits: 0,
  }).format(price);
}

// Sizes are stored in centimetres (the database and "View on a wall" use cm). Artists enter and buyers
// mostly read inches, so the form converts on the way in and out.
const CM_PER_INCH = 2.54;
const round = (value: number, places: number) => Math.round(value * 10 ** places) / 10 ** places;

/** For the form: stored centimetres as inches, to 2 decimals (12.5 in survives the round trip exactly). */
export const cmToInches = (cm: number | null): number | null => (cm === null ? null : round(cm / CM_PER_INCH, 2));

/** For saving: entered inches as centimetres, to 2 decimals (the database keeps 2). Blank stays blank. */
export const inchesToCm = (inches: number | null): number | null =>
  inches === null || Number.isNaN(inches) ? inches : round(inches * CM_PER_INCH, 2);

/** "12 × 16 in (30.5 × 40.6 cm)", from stored centimetres. */
export function formatDimensions(widthCm: number | null, heightCm: number | null): string | null {
  if (!widthCm || !heightCm) return null;
  const inches = `${cmToInches(widthCm)} × ${cmToInches(heightCm)} in`;
  return `${inches} (${round(widthCm, 1)} × ${round(heightCm, 1)} cm)`;
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(iso));
}

export function truncate(text: string | null, max: number): string {
  if (!text) return "";
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
