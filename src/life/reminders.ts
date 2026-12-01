import { formatMeasure } from "./measure";

export const SHOPPING_SHORTCUT = "Add to Shopping";

/** One Reminders line: quantity, unit, then the item. A missing quantity is just the item. */
export function reminderLine(quantity: number | null, unit: string, item: string): string {
  const amount = formatMeasure(quantity, unit);
  const name = item.trim();
  return amount ? `${amount} ${name}` : name;
}

export function reminderText(lines: string[]): string {
  return lines.map((line) => line.trim()).filter(Boolean).join("\n");
}

export function shoppingShortcutUrl(text: string): string {
  return `shortcuts://run-shortcut?name=${encodeURIComponent(SHOPPING_SHORTCUT)}&input=text&text=${encodeURIComponent(text)}`;
}

export function shortcutsLikely(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  if (/Macintosh|Mac OS X/i.test(ua)) return true;
  return false;
}
