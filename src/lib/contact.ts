export function contactHref(contact: string | null): string | undefined {
  if (!contact) return undefined;
  if (/^https?:\/\//i.test(contact) || /^mailto:[^\s@]+@[^\s@]+$/i.test(contact)) return contact;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) return 'mailto:' + contact;
  if (/^@[a-z\d_]{5,32}$/i.test(contact)) return 'https://t.me/' + contact.slice(1);
}
