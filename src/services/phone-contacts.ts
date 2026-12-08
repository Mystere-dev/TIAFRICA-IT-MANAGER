import { Contact, ContactField, ContactsSortOrder, requestPermissionsAsync } from 'expo-contacts';

const CONTACT_FIELDS = [
  ContactField.FULL_NAME,
  ContactField.EMAILS,
  ContactField.PHONES,
] as const;

export type PhoneContact = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
};

export async function getPhoneContacts(): Promise<PhoneContact[]> {
  const permission = await requestPermissionsAsync();
  if (!permission.granted) {
    throw new Error('L’autorisation Contacts est nécessaire pour importer des membres.');
  }

  const contacts = await Contact.getAllDetails(CONTACT_FIELDS, {
    sortOrder: ContactsSortOrder.GivenName,
  });

  return contacts.map((contact) => ({
    id: contact.id,
    name: contact.fullName?.trim() || '',
    email: contact.emails.find((entry) => entry.address?.trim())?.address?.trim().toLowerCase() || null,
    phone: contact.phones.find((entry) => entry.number?.trim())?.number?.trim() || null,
  }));
}
