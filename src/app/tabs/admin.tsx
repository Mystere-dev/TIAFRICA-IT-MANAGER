import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { getDatabase } from '@/database';
import { loadSessionUser } from '@/services/auth/session';
import { PageHeader } from '@/components/ui/page-header';
import { getPhoneContacts, type PhoneContact } from '@/services/phone-contacts';

type Account = { id: number; nom: string; email: string; role: string; actif: number };

export default function AdminScreen() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Technicien');
  const [selectedContact, setSelectedContact] = useState<PhoneContact | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState('');
  const [contacts, setContacts] = useState<PhoneContact[]>([]);
  const [contactsOpen, setContactsOpen] = useState(false);
  const [contactSearch, setContactSearch] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactError, setContactError] = useState('');

  const load = useCallback(() => {
    setAccounts(getDatabase().getAllSync<Account>('SELECT id, nom, email, role, actif FROM utilisateurs ORDER BY id'));
  }, []);
  const visibleContacts = useMemo(() => {
    const query = contactSearch.trim().toLowerCase();
    return query ? contacts.filter((contact) => `${contact.name} ${contact.email ?? ''} ${contact.phone ?? ''}`.toLowerCase().includes(query)) : contacts;
  }, [contactSearch, contacts]);

  useEffect(() => {
    loadSessionUser().then((session) => setAllowed(session?.role === 'Administrateur'));
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  function createAccount() {
    const normalizedEmail = email.trim().toLowerCase();
    if (!name.trim() || !normalizedEmail) { setError('Le nom et une adresse e-mail sont obligatoires. Ajoutez manuellement l’adresse si le contact n’en a pas.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) { setError('Saisissez une adresse e-mail valide.'); return; }
    try {
      const db = getDatabase();
      db.withTransactionSync(() => {
        const inserted = db.runSync(
          'INSERT OR IGNORE INTO utilisateurs (nom, email, mot_de_passe, role) VALUES (?, ?, ?, ?)',
          [name.trim(), normalizedEmail, 'tia123', role]
        );
        if (inserted.changes === 0) throw new Error('Un compte existe déjà avec cette adresse e-mail.');
        if (selectedContact) {
          db.runSync(
            `INSERT INTO techniciens (nom, telephone, email, role)
             SELECT ?, ?, ?, ?
             WHERE NOT EXISTS (
               SELECT 1 FROM techniciens
               WHERE (email IS NOT NULL AND lower(email) = lower(?))
                  OR (? IS NOT NULL AND telephone = ?)
             )`,
            [name.trim(), selectedContact.phone, normalizedEmail, role, normalizedEmail, selectedContact.phone, selectedContact.phone]
          );
        }
      });
      setName(''); setEmail(''); setRole('Technicien'); setSelectedContact(null); setError('');
      setContactMessage(`Compte créé pour ${normalizedEmail}. Mot de passe initial : tia123.`);
      setFormOpen(false); load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  function resetPassword(account: Account) {
    const reset = () => {
      getDatabase().runSync("UPDATE utilisateurs SET mot_de_passe = 'tia123', updated_at = CURRENT_TIMESTAMP WHERE id = ?", [account.id]);
      Alert.alert('Mot de passe réinitialisé', `${account.email} utilise maintenant tia123.`);
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`Réinitialiser le mot de passe de ${account.email} ?`)) reset();
    } else {
      Alert.alert('Réinitialiser le mot de passe ?', account.email, [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Réinitialiser', onPress: reset },
      ]);
    }
  }

  function toggleAccount(account: Account) {
    getDatabase().runSync('UPDATE utilisateurs SET actif = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [account.actif ? 0 : 1, account.id]);
    load();
  }

  async function loadPhoneContacts() {
    setContactError('');
    setContactMessage('');
    if (Platform.OS === 'web') {
      setContactError('L’import des contacts nécessite l’application mobile.');
      return;
    }
    try {
      setContacts(await getPhoneContacts());
      setContactSearch('');
      setContactsOpen(true);
    } catch (reason) {
      setContactError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  function selectContact(contact: PhoneContact) {
    const existingAccount = contact.email && accounts.some((account) => account.email.toLowerCase() === contact.email);
    if (existingAccount) {
      setContactError('Un compte existe déjà avec l’adresse e-mail de ce contact.');
      return;
    }
    setSelectedContact(contact);
    setName(contact.name);
    setEmail(contact.email ?? '');
    setRole('Technicien');
    setError('');
    setContactError('');
    setContactMessage(contact.email
      ? 'Vérifiez les informations, choisissez un rôle puis confirmez la création du compte.'
      : 'Ce contact n’a pas d’adresse e-mail. Ajoutez-en une manuellement avant de confirmer.');
    setContactsOpen(false);
    setFormOpen(true);
  }

  if (allowed === false) {
    return (
      <SafeAreaView style={styles.page}>
        <View style={styles.forbidden}><Text style={styles.forbiddenTitle}>Accès administrateur requis</Text><Text style={styles.forbiddenText}>Cette page est réservée au compte administrateur.</Text></View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.content} persistentScrollbar keyboardShouldPersistTaps="handled">
        <PageHeader eyebrow="Administration · Comptes" title="Gestion des utilisateurs" subtitle="Créez les comptes, réinitialisez les mots de passe et gérez les accès."
          action={<Pressable style={styles.primary} onPress={() => setFormOpen((open) => !open)}><SymbolView name={{ ios: 'person.badge.plus', android: 'person_add', web: 'person_add' }} tintColor="#fff" size={16} /><Text style={styles.primaryText}>Créer un compte</Text></Pressable>} />
        <View style={styles.importCard}>
          <View style={styles.importCopy}>
            <Text style={styles.importTitle}>Ajouter des membres depuis les contacts</Text>
            <Text style={styles.importSubtitle}>Choisissez un contact pour préremplir le formulaire, complétez son adresse e-mail et attribuez-lui un rôle avant validation.</Text>
          </View>
          <Pressable style={styles.secondary} onPress={loadPhoneContacts}>
            <SymbolView name={{ ios: 'person.crop.circle.badge.plus', android: 'contact_page', web: 'contact_page' }} tintColor="#315f91" size={16} />
            <Text style={styles.secondaryText}>Importer des contacts</Text>
          </Pressable>
          {!!contactMessage && <Text style={styles.success}>{contactMessage}</Text>}
          {!!contactError && <Text style={styles.error}>{contactError}</Text>}
        </View>
        {formOpen && (
          <View style={styles.formCard}>
            {!!selectedContact && <Text style={styles.formHint}>Contact sélectionné : {selectedContact.name}{selectedContact.phone ? ` · ${selectedContact.phone}` : ''}</Text>}
            <TextInput value={name} onChangeText={setName} placeholder="Nom complet" style={styles.input} />
            <TextInput value={email} onChangeText={setEmail} placeholder="Adresse e-mail (obligatoire)" autoCapitalize="none" keyboardType="email-address" style={styles.input} />
            {!!selectedContact && !selectedContact.email && <Text style={styles.formHint}>Aucune adresse trouvée dans le contact : saisissez l’adresse e-mail manuellement pour créer le compte.</Text>}
            <View style={styles.roleRow}>
              {['Technicien', 'Manager IT', 'Administrateur'].map((item) => (
                <Pressable key={item} onPress={() => setRole(item)} style={[styles.roleChip, role === item && styles.roleChipActive]}><Text style={[styles.roleText, role === item && styles.roleTextActive]}>{item}</Text></Pressable>
              ))}
            </View>
            {!!error && <Text style={styles.error}>{error}</Text>}
            <Pressable style={styles.primary} onPress={createAccount}><Text style={styles.primaryText}>Enregistrer le compte</Text></Pressable>
          </View>
        )}
        <View style={styles.list}>
          {accounts.map((item) => (
            <View key={item.id} style={styles.accountCard}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{item.nom.slice(0, 2).toUpperCase()}</Text></View>
              <View style={styles.accountInfo}><Text style={styles.accountName}>{item.nom}</Text><Text style={styles.accountEmail}>{item.email}</Text></View>
              <View style={[styles.roleBadge, item.role === 'Administrateur' && styles.adminBadge]}><Text style={styles.roleBadgeText}>{item.role}</Text></View>
              <Pressable style={styles.actionButton} onPress={() => resetPassword(item)}><Text style={styles.actionText}>Réinitialiser</Text></Pressable>
              <Pressable style={[styles.statusButton, !item.actif && styles.statusDisabled]} onPress={() => toggleAccount(item)}><Text style={styles.statusText}>{item.actif ? 'Actif' : 'Désactivé'}</Text></Pressable>
            </View>
          ))}
        </View>
      </ScrollView>
      <Modal visible={contactsOpen} animationType="slide" onRequestClose={() => setContactsOpen(false)}>
        <SafeAreaView style={styles.contactPage}>
          <View style={styles.contactHeader}>
            <View style={styles.contactHeaderCopy}>
              <Text style={styles.contactTitle}>Importer l’équipe IT</Text>
              <Text style={styles.contactSubtitle}>{contacts.length} contact(s) · avec ou sans e-mail</Text>
            </View>
            <Pressable style={styles.closeButton} onPress={() => setContactsOpen(false)}><Text style={styles.closeText}>Fermer</Text></Pressable>
          </View>
          <TextInput value={contactSearch} onChangeText={setContactSearch} placeholder="Rechercher un nom ou un e-mail" autoCapitalize="none" style={styles.input} />
          <ScrollView contentContainerStyle={styles.contactList} persistentScrollbar>
            {visibleContacts.length === 0
              ? <Text style={styles.contactEmpty}>Aucun contact n’a été trouvé.</Text>
              : visibleContacts.map((contact) => {
                const exists = !!contact.email && accounts.some((account) => account.email.toLowerCase() === contact.email);
                return (
                  <Pressable key={contact.id} disabled={exists} onPress={() => selectContact(contact)} style={[styles.contactRow, exists && styles.contactRowExisting]}>
                    <View style={styles.contactAvatar}>
                      <SymbolView name={{ ios: 'person.fill', android: 'person', web: 'person' }} tintColor="#315f91" size={16} />
                    </View>
                    <View style={styles.contactInfo}>
                      <Text style={styles.contactName}>{contact.name || 'Contact sans nom'}</Text>
                      <Text style={styles.contactEmail}>{contact.email || contact.phone || 'Adresse e-mail à ajouter'}</Text>
                    </View>
                    <Text style={styles.contactStatus}>{exists ? 'Déjà membre' : 'Choisir'}</Text>
                  </Pressable>
                );
              })}
          </ScrollView>
          {!!contactError && <Text style={styles.error}>{contactError}</Text>}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f4f7fb' },
  content: { flexGrow: 1, width: '100%', maxWidth: 1200, alignSelf: 'center', padding: 16, paddingBottom: 110 },
  primary: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, alignSelf: 'flex-start', paddingHorizontal: 14, borderRadius: 9, backgroundColor: '#245b8f' },
  primaryText: { color: '#fff', fontSize: 10, fontWeight: '900' },
  primaryDisabled: { opacity: 0.5 },
  importCard: { marginBottom: 16, padding: 14, borderRadius: 13, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5ebf2', gap: 9 },
  importCopy: { gap: 4 },
  importTitle: { color: '#29435e', fontSize: 11, fontWeight: '900' },
  importSubtitle: { color: '#8190a2', fontSize: 9, lineHeight: 14 },
  secondary: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, alignSelf: 'flex-start', paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#edf3f9' },
  secondaryText: { color: '#315f91', fontSize: 9, fontWeight: '900' },
  success: { color: '#287654', fontSize: 10, lineHeight: 15 },
  formHint: { color: '#526b85', fontSize: 9, lineHeight: 14, marginBottom: 8 },
  formCard: { marginBottom: 16, padding: 16, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5ebf2' },
  input: { height: 42, marginBottom: 8, borderWidth: 1, borderColor: '#e1e8f0', borderRadius: 8, paddingHorizontal: 12, color: '#314b66', backgroundColor: '#fbfcfe', fontSize: 11 },
  roleRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  roleChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, backgroundColor: '#edf2f7' },
  roleChipActive: { backgroundColor: '#245b8f' },
  roleText: { color: '#718399', fontSize: 9, fontWeight: '800' },
  roleTextActive: { color: '#fff' },
  error: { color: '#b6514c', fontSize: 10, marginBottom: 8 },
  list: { gap: 8 },
  accountCard: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12, borderRadius: 13, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e7edf3' },
  avatar: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e8f0fa' },
  avatarText: { color: '#315f91', fontWeight: '900', fontSize: 12 },
  accountInfo: { flex: 1 },
  accountName: { color: '#29435e', fontSize: 11, fontWeight: '900' },
  accountEmail: { color: '#8795a5', fontSize: 9, marginTop: 4 },
  roleBadge: { borderRadius: 12, paddingHorizontal: 8, paddingVertical: 6, backgroundColor: '#edf2f7' },
  adminBadge: { backgroundColor: '#fff4df' },
  roleBadgeText: { color: '#65788e', fontSize: 8, fontWeight: '900' },
  actionButton: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 9, borderRadius: 8, backgroundColor: '#edf3f9' },
  actionText: { color: '#315f91', fontSize: 9, fontWeight: '900' },
  statusButton: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 9, borderRadius: 8, backgroundColor: '#e8f5ee' },
  statusDisabled: { backgroundColor: '#f1f3f6' },
  statusText: { color: '#287654', fontSize: 9, fontWeight: '900' },
  forbidden: { margin: 30, padding: 24, borderRadius: 15, backgroundColor: '#fff', alignItems: 'center' },
  forbiddenTitle: { color: '#183653', fontSize: 16, fontWeight: '900' },
  forbiddenText: { color: '#8795a5', marginTop: 8, fontSize: 10 },
  contactPage: { flex: 1, padding: 16, backgroundColor: '#f4f7fb', gap: 10 },
  contactHeader: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  contactHeaderCopy: { flex: 1 },
  contactTitle: { color: '#183653', fontSize: 16, fontWeight: '900' },
  contactSubtitle: { color: '#8190a2', fontSize: 10, marginTop: 4 },
  closeButton: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#edf2f7' },
  closeText: { color: '#65788e', fontSize: 9, fontWeight: '900' },
  contactList: { gap: 8, paddingBottom: 12 },
  contactRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 11, borderRadius: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5ebf2' },
  contactRowExisting: { opacity: 0.55 },
  contactAvatar: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#edf3f9', alignItems: 'center', justifyContent: 'center' },
  contactInfo: { flex: 1 },
  contactName: { color: '#29435e', fontSize: 10, fontWeight: '900' },
  contactEmail: { color: '#8795a5', fontSize: 9, marginTop: 3 },
  contactStatus: { color: '#718399', fontSize: 8, fontWeight: '800' },
  contactEmpty: { padding: 20, color: '#718399', textAlign: 'center', fontSize: 10 },
});
