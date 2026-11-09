export function dialNumber(value: string): string | null {
  const compact = value.trim().replace(/[\s().-]/g, "");
  return /^\+?\d{2,20}$/.test(compact) ? compact : null;
}

// Local Brazilian numbers need a visible country-code suggestion before opening WhatsApp.
export function suggestWhatsAppNumber(value: string): string {
  const trimmed = value.trim();
  if (!/^[+\d\s().-]+$/.test(trimmed)) return "";
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) return `+${digits}`;
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;
  if (/^55\d{10,11}$/.test(digits)) return `+${digits}`;
  if (/^[1-9]\d{9,10}$/.test(digits)) return `+55${digits}`;
  return digits ? `+${digits}` : "";
}

export function internationalNumber(value: string): string | null {
  const compact = value.trim().replace(/[\s().-]/g, "");
  return /^\+[1-9]\d{7,14}$/.test(compact) ? compact.slice(1) : null;
}
