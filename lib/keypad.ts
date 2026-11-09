export const MAX_DIAL_LENGTH = 40;
export function pressDialKey(current: string, key: string): string {
  if (key === "clear") return "";
  if (key === "delete") return current.slice(0, -1);
  if (key === "+") {
    if (current.startsWith("+") || current.length >= MAX_DIAL_LENGTH)
      return current;
    return `+${current}`;
  }
  if (!/^[0-9*#]$/.test(key) || current.length >= MAX_DIAL_LENGTH)
    return current;
  return current + key;
}
export function dialUrl(number: string): string | null {
  if (
    !/^\+?[\d*#]{1,40}$/.test(number) ||
    !/\d/.test(number) ||
    number.length > MAX_DIAL_LENGTH
  )
    return null;
  return `tel:${number.replace(/#/g, "%23")}`;
}
