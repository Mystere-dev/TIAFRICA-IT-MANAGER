import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { clearDemoSession, loadSessionUser } from '@/services/auth/session';
import { getDatabase } from '@/database';
import { PageHeader } from '@/components/ui/page-header';

export default function ProfileScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');

  useEffect(() => {
    loadSessionUser()
      .then((value) => setEmail(value?.email || 'Utilisateur local'))
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : String(reason)));
  }, []);

  async function logout() {
    setLoggingOut(true);
    try {
      await clearDemoSession();
      router.replace('/');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setLoggingOut(false);
    }
  }

  function changePassword() {
    setPasswordMessage('');
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordMessage('Complétez les trois champs.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMessage('La confirmation ne correspond pas.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordMessage('Le nouveau mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    try {
      const result = getDatabase().runSync(
        'UPDATE utilisateurs SET mot_de_passe = ?, updated_at = CURRENT_TIMESTAMP WHERE lower(email) = lower(?) AND mot_de_passe = ?',
        [newPassword, email, currentPassword]
      );
      if (!result.changes) {
        setPasswordMessage('Le mot de passe actuel est incorrect.');
        return;
      }
      setPasswordMessage('Mot de passe modifié avec succès.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (reason) {
      setPasswordMessage(reason instanceof Error ? reason.message : String(reason));
    }
  }

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView
        style={styles.pageScroll}
        contentContainerStyle={styles.content}
        persistentScrollbar
        keyboardShouldPersistTaps="handled">
        <PageHeader
          eyebrow="Préférences · Compte"
          title="Mon profil"
          subtitle="Informations de session et paramètres de démonstration."
        />
        <View style={styles.profileCard}>
          <View style={styles.profileIdentity}>
            <View style={styles.avatar}><Text style={styles.avatarText}>IT</Text></View>
            <View style={styles.identityCopy}>
              <Text style={styles.profileName}>Équipe informatique</Text>
              <Text style={styles.email}>{email || 'Chargement du compte…'}</Text>
              <View style={styles.roleBadge}><View style={styles.roleDot} /><Text style={styles.roleText}>Session locale active</Text></View>
            </View>
          </View>
          <View style={styles.identityDivider} />
          <View style={styles.detailRow}><Text style={styles.detailLabel}>Organisation</Text><Text style={styles.detailValue}>TIAFRICA</Text></View>
          <View style={styles.detailRow}><Text style={styles.detailLabel}>Rôle</Text><Text style={styles.detailValue}>Département informatique</Text></View>
        </View>
        <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>À propos de cette session</Text><Text style={styles.sectionSubtitle}>Les informations sont conservées sur l’appareil.</Text></View>
        <View style={styles.settingsCard}>
          <View style={styles.settingRow}>
            <View style={styles.settingIcon}><SymbolView name={{ ios: 'externaldrive.fill', android: 'database', web: 'database' }} tintColor="#315f91" size={18} /></View>
            <View style={styles.settingCopy}><Text style={styles.settingTitle}>Base de données</Text><Text style={styles.settingDescription}>Stockage local SQLite</Text></View>
            <Text style={styles.settingValue}>Locale</Text>
          </View>
          <View style={styles.settingDivider} />
          <View style={styles.settingRow}>
            <View style={[styles.settingIcon, styles.demoIcon]}><SymbolView name={{ ios: 'hammer.fill', android: 'construction', web: 'construction' }} tintColor="#9b762f" size={18} /></View>
            <View style={styles.settingCopy}><Text style={styles.settingTitle}>Mode de connexion</Text><Text style={styles.settingDescription}>Aucun serveur d’authentification connecté</Text></View>
            <Text style={[styles.settingValue, styles.demoValue]}>Démo</Text>
          </View>
        </View>
        <Pressable style={styles.passwordButton} onPress={() => setPasswordOpen((open) => !open)}>
          <View style={styles.settingIcon}><SymbolView name={{ ios: 'key.fill', android: 'key', web: 'key' }} tintColor="#315f91" size={17} /></View>
          <View style={styles.settingCopy}><Text style={styles.settingTitle}>Mot de passe</Text><Text style={styles.settingDescription}>Modifier votre mot de passe personnel</Text></View>
          <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor="#94a3b3" size={15} />
        </Pressable>
        {passwordOpen && (
          <View style={styles.passwordCard}>
            <TextInput value={currentPassword} onChangeText={setCurrentPassword} placeholder="Mot de passe actuel" secureTextEntry style={styles.passwordInput} />
            <TextInput value={newPassword} onChangeText={setNewPassword} placeholder="Nouveau mot de passe" secureTextEntry style={styles.passwordInput} />
            <TextInput value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Confirmer le nouveau mot de passe" secureTextEntry style={styles.passwordInput} />
            {!!passwordMessage && <Text style={[styles.passwordMessage, passwordMessage.includes('succès') && styles.passwordSuccess]}>{passwordMessage}</Text>}
            <Pressable style={styles.passwordSubmit} onPress={changePassword}><Text style={styles.passwordSubmitText}>Modifier le mot de passe</Text></Pressable>
          </View>
        )}
        {!!error && <Text style={styles.error}>{error}</Text>}
        <View style={styles.warning}>
          <SymbolView name={{ ios: 'info.circle.fill', android: 'info', web: 'info' }} tintColor="#9b762f" size={17} />
          <Text style={styles.warningText}>Cette session sert à la démonstration de l’application et ne constitue pas un mécanisme d’authentification de production.</Text>
        </View>
        <Pressable disabled={loggingOut} style={[styles.logout, loggingOut && styles.disabled]} onPress={logout}>
          <SymbolView name={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }} tintColor="#b6514c" size={16} />
          <Text style={styles.logoutText}>{loggingOut ? 'Déconnexion…' : 'Se déconnecter'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f4f7fb' },
  pageScroll: { flex: 1 },
  content: { flexGrow: 1, width: '100%', maxWidth: 1050, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 20, paddingBottom: 110, gap: 8 },
  profileCard: { padding: 20, borderRadius: 15, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e7edf3' },
  profileIdentity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 58, height: 58, borderRadius: 18, backgroundColor: '#e7eff8', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#315f91', fontSize: 20, fontWeight: '900' },
  identityCopy: { flex: 1 },
  profileName: { color: '#183653', fontSize: 15, fontWeight: '900' },
  email: { color: '#7c8da1', fontSize: 10, marginTop: 4 },
  roleBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 7 },
  roleDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#36a878' },
  roleText: { color: '#358262', fontSize: 9, fontWeight: '800' },
  identityDivider: { height: 1, backgroundColor: '#edf1f5', marginVertical: 17 },
  detailRow: { minHeight: 34, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  detailLabel: { color: '#8795a5', fontSize: 10 },
  detailValue: { color: '#40566f', fontSize: 10, fontWeight: '800' },
  sectionHeading: { marginTop: 25, marginBottom: 11 },
  sectionTitle: { color: '#183653', fontSize: 14, fontWeight: '900' },
  sectionSubtitle: { color: '#8997a8', fontSize: 10, marginTop: 4 },
  settingsCard: { paddingHorizontal: 17, borderRadius: 15, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e7edf3' },
  settingRow: { minHeight: 69, flexDirection: 'row', alignItems: 'center', gap: 11 },
  settingIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: '#eaf1f8', alignItems: 'center', justifyContent: 'center' },
  demoIcon: { backgroundColor: '#fff4df' },
  settingCopy: { flex: 1 },
  settingTitle: { color: '#29435e', fontSize: 10, fontWeight: '900' },
  settingDescription: { color: '#8997a8', fontSize: 9, marginTop: 4 },
  settingValue: { color: '#315f91', fontSize: 9, fontWeight: '900', paddingHorizontal: 9, paddingVertical: 6, borderRadius: 12, backgroundColor: '#edf3f9' },
  demoValue: { color: '#946a24', backgroundColor: '#fff4df' },
  settingDivider: { height: 1, backgroundColor: '#edf1f5' },
  passwordButton: { minHeight: 69, flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 17, marginTop: 10, borderRadius: 15, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e7edf3' },
  passwordCard: { marginTop: 10, padding: 15, borderRadius: 15, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e7edf3' },
  passwordInput: { height: 42, marginBottom: 8, borderRadius: 8, borderWidth: 1, borderColor: '#e1e8f0', paddingHorizontal: 12, color: '#314b66', backgroundColor: '#fbfcfe', fontSize: 10 },
  passwordMessage: { color: '#b6514c', fontSize: 10, marginTop: 3 },
  passwordSuccess: { color: '#287654' },
  passwordSubmit: { alignSelf: 'flex-start', minHeight: 38, justifyContent: 'center', marginTop: 8, paddingHorizontal: 13, borderRadius: 8, backgroundColor: '#245b8f' },
  passwordSubmitText: { color: '#ffffff', fontSize: 10, fontWeight: '900' },
  warning: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, padding: 13, borderRadius: 11, backgroundColor: '#fff8e9', marginTop: 15 },
  warningText: { color: '#867752', flex: 1, fontSize: 9, lineHeight: 15 },
  error: { color: '#b6514c', marginTop: 10, fontSize: 10 },
  logout: { minHeight: 42, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 13, borderRadius: 9, backgroundColor: '#fff0ef', marginTop: 17 },
  logoutText: { color: '#b6514c', fontWeight: '900', fontSize: 10 },
  disabled: { opacity: 0.6 },
});
