import type { CallEntry } from "../modules/phone-history";

export function describeCall(type: number): string {
  switch (type) {
    case 1:
      return "Recebida";
    case 2:
      return "Feita";
    case 3:
      return "Perdida";
    case 4:
      return "Correio de voz";
    case 5:
      return "Recusada";
    case 6:
      return "Bloqueada";
    case 7:
      return "Atendida em outro aparelho";
    default:
      return "Chamada";
  }
}
export function formatCallDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  const value = Math.floor(seconds);
  const h = Math.floor(value / 3600);
  const m = Math.floor(value / 60) % 60;
  const s = value % 60;
  return h ? `${h}h ${m}min ${s}s` : m ? `${m}min ${s}s` : `${s}s`;
}
export function mergeCallPages(
  current: CallEntry[],
  next: CallEntry[],
): CallEntry[] {
  const unique = new Map(current.map((item) => [item.id, item]));
  for (const item of next) unique.set(item.id, item);
  return [...unique.values()];
}
