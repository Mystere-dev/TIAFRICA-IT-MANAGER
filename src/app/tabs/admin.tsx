import { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { getDatabase } from '@/database';
import { loadSessionUser } from '@/services/auth/session';
import { PageHeader } from '@/components/ui/page-header';

type Account = { id: number; nom: string; email: string; role: string; actif: number };

export default function AdminScreen() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Technicien');
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setAccounts(getDatabase().getAllSync<Account>('SELECT id, nom, email, role, actif FROM utilisateurs ORDER BY id'));
  }, []);

  useEffect(() => {
    loadSessionUser().then((session) => setAllowed(session?.role === 'Administrateur'));
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  function createAccount() {
    if (!name.trim() || !email.trim()) { setError('Nom et e-mail obligatoires.'); return; }
    try {
      getDatabase().runSync(
        'INSERT INTO utilisateurs (nom, email, mot_de_passe, role) VALUES (?, ?, ?, ?)',
        [name.trim(), email.trim().toLowerCase(), 'tia123', role]
      );
      setName(''); setEmail(''); setRole('Technicien'); setError(''); setFormOpen(false); load();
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

  if (allowed === false) {
    return (
      <SafeAreaView style={styles.page}>
        <View style={styles.forbidden}><Text style={styles.forbiddenTitle}>Accès administrateur requis</Text><Text style={styles.forbiddenText}>Cette page est réservée au compte administrateur.</Text></View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.content}>
        <PageHeader eyebrow="Administration · Comptes" title="Gestion des utilisateurs" subtitle="Créez les comptes, réinitialisez les mots de passe et gérez les accès."
          action={<Pressable style={styles.primary} onPress={() => setFormOpen((open) => !open)}><SymbolView name={{ ios: 'person.badge.plus', android: 'person_add', web: 'person_add' }} tintColor="#fff" size={16} /><Text style={styles.primaryText}>Créer un compte</Text></Pressable>} />
        {formOpen && (
          <View style={styles.formCard}>
            <TextInput value={name} onChangeText={setName} placeholder="Nom complet" style={styles.input} />
            <TextInput value={email} onChangeText={setEmail} placeholder="adresse@tiafrica.com" autoCapitalize="none" keyboardType="email-address" style={styles.input} />
            <View style={styles.roleRow}>
              {['Technicien', 'Administrateur'].map((item) => (
                <Pressable key={item} onPress={() => setRole(item)} style={[styles.roleChip, role === item && styles.roleChipActive]}><Text style={[styles.roleText, role === item && styles.roleTextActive]}>{item}</Text></Pressable>
              ))}
            </View>
            {!!error && <Text style={styles.error}>{error}</Text>}
            <Pressable style={styles.primary} onPress={createAccount}><Text style={styles.primaryText}>Enregistrer le compte</Text></Pressable>
          </View>
        )}
        <FlatList
          data={accounts}
          scrollEnabled={false}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={styles.accountCard}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{item.nom.slice(0, 2).toUpperCase()}</Text></View>
              <View style={styles.accountInfo}><Text style={styles.accountName}>{item.nom}</Text><Text style={styles.accountEmail}>{item.email}</Text></View>
              <View style={[styles.roleBadge, item.role === 'Administrateur' && styles.adminBadge]}><Text style={styles.roleBadgeText}>{item.role}</Text></View>
              <Pressable style={styles.actionButton} onPress={() => resetPassword(item)}><Text style={styles.actionText}>Réinitialiser</Text></Pressable>
              <Pressable style={[styles.statusButton, !item.actif && styles.statusDisabled]} onPress={() => toggleAccount(item)}><Text style={styles.statusText}>{item.actif ? 'Actif' : 'Désactivé'}</Text></Pressable>
            </View>
          )}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f4f7fb' },
  content: { width: '100%', maxWidth: 1200, alignSelf: 'center', padding: 28 },
  primary: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, alignSelf: 'flex-start', paddingHorizontal: 14, borderRadius: 9, backgroundColor: '#245b8f' },
  primaryText: { color: '#fff', fontSize: 10, fontWeight: '900' },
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
});
