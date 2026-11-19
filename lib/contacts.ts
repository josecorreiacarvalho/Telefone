import { Contact, ContactField, ContactsSortOrder } from "expo-contacts";

const fields = [
  ContactField.FULL_NAME,
  ContactField.PHONES,
  ContactField.THUMBNAIL,
  ContactField.IS_FAVOURITE,
] as const;

export type ContactItem = {
  id: string;
  name: string;
  phones: { label: string; number: string }[];
  image: string | null;
  favorite: boolean;
};

export function normalizeName(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
}

export function matchesContact(contact: ContactItem, query: string): boolean {
  const term = normalizeName(query.trim());
  if (!term) return true;
  if (normalizeName(contact.name).includes(term)) return true;
  const digits = term.replace(/\D/g, "");
  return digits.length > 0 && /^[\d\s()+.\-]+$/.test(term) &&
    contact.phones.some((phone) => phone.number.replace(/\D/g, "").includes(digits));
}

export function initials(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => Array.from(part)[0]).join("").toLocaleUpperCase("pt-BR") || "?";
}

// Remove diferenças de formatação e o prefixo internacional brasileiro opcional.
// Mantém números distintos separados; não altera os números exibidos ou discados.
function phoneKey(value: string): string {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("0055") && (digits.length === 14 || digits.length === 15)) {
    digits = digits.slice(4);
  } else if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) {
    digits = digits.slice(2);
  }
  return digits;
}

export async function loadContacts(isCurrent: () => boolean): Promise<ContactItem[]> {
  const collected = new Map<string, ContactItem>();
  let offset = 0;
  while (isCurrent()) {
    const page = await Contact.getAllDetails(fields, {
      limit: 250,
      offset,
      sortOrder: ContactsSortOrder.GivenName,
    });
    if (!isCurrent()) return [];
    for (const item of page) {
      const phones: ContactItem["phones"] = [];
      const seen = new Set<string>();
      for (const phone of item.phones ?? []) {
        const number = phone.number?.trim();
        if (!number) continue;
        const key = phoneKey(number);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        phones.push({ label: phone.label || "Telefone", number });
      }
      collected.set(item.id, {
        id: item.id,
        name: item.fullName?.trim() || phones[0]?.number || "Sem nome",
        phones,
        image: item.thumbnail || null,
        favorite: item.isFavourite === true,
      });
    }
    if (page.length < 250) break;
    offset += page.length;
  }
  return [...collected.values()].sort((a, b) =>
    a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base", numeric: true }) ||
    a.id.localeCompare(b.id),
  );
}

export async function setContactFavorite(id: string, favorite: boolean): Promise<void> {
  const saved = await new Contact(id).setIsFavourite(favorite);
  if (!saved) throw new Error("O Android não confirmou a alteração deste contato.");
}
