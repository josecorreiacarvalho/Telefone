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
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}
export function matchesContact(contact: ContactItem, query: string): boolean {
  const term = normalizeName(query.trim());
  if (!term) return true;
  if (normalizeName(contact.name).includes(term)) return true;
  const digits = term.replace(/\D/g, "");
  return (
    digits.length > 0 &&
    /^[\d\s()+.\-]+$/.test(term) &&
    contact.phones.some((phone) =>
      phone.number.replace(/\D/g, "").includes(digits),
    )
  );
}
export function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => Array.from(part)[0])
      .join("")
      .toLocaleUpperCase("pt-BR") || "?"
  );
}
export async function loadContacts(
  isCurrent: () => boolean,
): Promise<ContactItem[]> {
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
      const phones = item.phones.flatMap((phone) =>
        phone.number?.trim()
          ? [{ label: phone.label || "Telefone", number: phone.number }]
          : [],
      );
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
  return [...collected.values()].sort(
    (a, b) =>
      a.name.localeCompare(b.name, "pt-BR", {
        sensitivity: "base",
        numeric: true,
      }) || a.id.localeCompare(b.id),
  );
}

export async function setContactFavorite(
  id: string,
  favorite: boolean,
): Promise<void> {
  const saved = await new Contact(id).setIsFavourite(favorite);
  if (!saved)
    throw new Error("O Android não confirmou a alteração deste contato.");
}
