import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { getDatabase } from '@/database';
import { saveSession } from '@/services/auth/session';

export default function LoginScreen() {
  const { width } = useWindowDimensions();
  const desktop = width >= 900;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function login() {
    if (!email.trim() || !password.trim()) {
      setError('Renseignez l’e-mail et le mot de passe.');
      return;
    }
    try {
      const account = getDatabase().getFirstSync<{ id: number; nom: string; email: string; role: 'Administrateur' | 'Manager IT' | 'Technicien'; actif: number }>(
        'SELECT id, nom, email, role, actif FROM utilisateurs WHERE lower(email) = lower(?) AND mot_de_passe = ?',
        [email.trim(), password]
      );
      if (!account) {
        setError('E-mail ou mot de passe incorrect.');
        return;
      }
      if (!account.actif) {
        setError('Ce compte est désactivé. Contactez l’administrateur.');
        return;
      }
      await saveSession({ email: account.email, name: account.nom, role: account.role });
      router.replace('/tabs');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  return (
    <SafeAreaView style={styles.page}>
      <View style={[styles.layout, desktop && styles.desktopLayout]}>
        {desktop && (
          <View style={styles.introPanel}>
            <View style={styles.brand}>
              <View style={styles.logo}><Text style={styles.logoText}>T</Text></View>
              <View><Text style={[styles.brandName, styles.mobileBrandName]}>TIAFRICA</Text><Text style={[styles.brandCaption, styles.mobileBrandCaption]}>IT MANAGER</Text></View>
            </View>
            <View style={styles.introContent}>
              <Text style={styles.kicker}>OUTIL INTERNE · DÉPARTEMENT IT</Text>
              <Text style={styles.introTitle}>Votre parc IT,{'\n'}sous contrôle.</Text>
              <Text style={styles.introText}>Un espace de travail dédié au suivi des équipements, des interventions et des demandes logistiques.</Text>
              <View style={styles.featureList}>
                {([
                  { icon: { ios: 'shippingbox.fill', android: 'inventory_2', web: 'inventory_2' }, title: 'Gestion du parc', description: 'Inventaire et état des équipements' },
                  { icon: { ios: 'wrench.and.screwdriver.fill', android: 'build', web: 'build' }, title: 'Suivi technique', description: 'Interventions et maintenances' },
                  { icon: { ios: 'tray.full.fill', android: 'receipt_long', web: 'receipt_long' }, title: 'Circuit logistique', description: 'Demandes et suivi des réceptions' },
                ] as const).map(({ icon, title, description }) => (
                  <View key={title} style={styles.featureRow}>
                    <View style={styles.featureIcon}><SymbolView name={icon} tintColor="#e6bf70" size={18} /></View>
                    <View><Text style={styles.featureTitle}>{title}</Text><Text style={styles.featureDescription}>{description}</Text></View>
                  </View>
                ))}
              </View>
            </View>
            <Text style={styles.panelFooter}>Université Protestante de Lubumbashi · Projet académique</Text>
          </View>
        )}
        <ScrollView contentContainerStyle={[styles.formColumn, !desktop && styles.mobileFormColumn]} keyboardShouldPersistTaps="handled">
          {!desktop && (
            <View style={styles.mobileBrand}>
              <View style={styles.logo}><Text style={styles.logoText}>T</Text></View>
              <View><Text style={styles.brandName}>TIAFRICA</Text><Text style={styles.brandCaption}>IT MANAGER</Text></View>
            </View>
          )}
          <View style={styles.card}>
            <View style={styles.formIcon}><SymbolView name={{ ios: 'person.crop.circle.fill', android: 'account_circle', web: 'account_circle' }} tintColor="#315f91" size={20} /></View>
            <Text style={styles.formEyebrow}>ESPACE SÉCURISÉ</Text>
            <Text style={styles.title}>Bon retour</Text>
            <Text style={styles.subtitle}>Connectez-vous à l’espace du département informatique.</Text>
            <Text style={styles.label}>Adresse e-mail</Text>
            <TextInput value={email} onChangeText={setEmail} placeholder="nom@tiafrica.com" placeholderTextColor="#94a3b8" style={styles.input} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
            <Text style={styles.label}>Mot de passe</Text>
            <TextInput value={password} onChangeText={setPassword} placeholder="Saisissez votre mot de passe" placeholderTextColor="#94a3b8" style={styles.input} secureTextEntry autoComplete="password" />
            {!!error && <Text style={styles.error}>{error}</Text>}
            <Pressable style={styles.button} onPress={login}>
              <Text style={styles.buttonText}>Accéder à mon espace</Text>
              <SymbolView name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }} tintColor="#ffffff" size={17} />
            </Pressable>
            <View style={styles.demoNote}>
              <SymbolView name={{ ios: 'info.circle.fill', android: 'info', web: 'info' }} tintColor="#9b762f" size={16} />
              <Text style={styles.demo}>
                {Platform.OS === 'web'
                  ? 'Session locale enregistrée dans ce navigateur.'
                  : 'Session locale enregistrée dans SecureStore sur cet appareil.'}
              </Text>
            </View>
          </View>
          {!desktop && <Text style={styles.mobileFooter}>TIAFRICA IT Manager · Projet académique</Text>}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f4f7fb' },
  layout: { flex: 1, width: '100%', maxWidth: 1440, alignSelf: 'center', justifyContent: 'center' },
  desktopLayout: { flexDirection: 'row', padding: 22, gap: 22 },
  introPanel: { flex: 1, minWidth: 0, backgroundColor: '#102d4f', borderRadius: 22, padding: 36, justifyContent: 'space-between', overflow: 'hidden' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  logo: { width: 43, height: 43, borderRadius: 14, backgroundColor: '#d9a64a', alignItems: 'center', justifyContent: 'center' },
  logoText: { color: '#102d4f', fontSize: 23, fontWeight: '900' },
  brandName: { color: '#ffffff', fontSize: 14, fontWeight: '900', letterSpacing: 0.8 },
  brandCaption: { color: '#9aacc2', fontWeight: '800', fontSize: 9, letterSpacing: 1.5, marginTop: 3 },
  introContent: { maxWidth: 480 },
  kicker: { color: '#e4ba65', fontWeight: '900', fontSize: 9, letterSpacing: 1.5 },
  introTitle: { color: '#ffffff', fontSize: 38, lineHeight: 44, fontWeight: '900', letterSpacing: -1, marginTop: 14 },
  introText: { color: '#c2d0de', fontSize: 13, lineHeight: 21, maxWidth: 405, marginTop: 14 },
  featureList: { gap: 18, marginTop: 35 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  featureIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: '#214566', alignItems: 'center', justifyContent: 'center' },
  featureTitle: { color: '#ffffff', fontSize: 11, fontWeight: '900' },
  featureDescription: { color: '#aebfd0', fontSize: 9, marginTop: 3 },
  panelFooter: { color: '#8fa3b8', fontSize: 9 },
  formColumn: { flex: 1, minWidth: 0, justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 28 },
  mobileFormColumn: { flexGrow: 1, width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 24 },
  mobileBrand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 11, marginBottom: 26 },
  mobileBrandName: { color: '#102d4f' },
  mobileBrandCaption: { color: '#8492a6' },
  card: { width: '100%', maxWidth: 430, alignSelf: 'center', borderRadius: 20, padding: 30, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e5ebf2', shadowColor: '#1e3a56', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.06, shadowRadius: 25, elevation: 3 },
  formIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#edf3f9', alignItems: 'center', justifyContent: 'center', marginBottom: 17 },
  formEyebrow: { color: '#66809a', fontSize: 9, letterSpacing: 1.3, fontWeight: '900' },
  title: { color: '#183653', fontSize: 26, fontWeight: '900', marginTop: 6 },
  subtitle: { color: '#8190a2', fontSize: 11, lineHeight: 18, marginTop: 6, marginBottom: 17 },
  label: { color: '#40566f', fontWeight: '800', fontSize: 10, marginBottom: 7, marginTop: 11 },
  input: { borderWidth: 1, borderColor: '#dfe6ee', borderRadius: 9, paddingHorizontal: 13, height: 46, backgroundColor: '#fbfcfe', color: '#29435e', fontSize: 11 },
  button: { backgroundColor: '#245b8f', minHeight: 48, borderRadius: 9, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10, marginTop: 20 },
  buttonText: { color: '#fff', fontWeight: '900', fontSize: 11 },
  error: { color: '#b6514c', marginTop: 10, fontSize: 10 },
  demoNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 11, borderRadius: 9, backgroundColor: '#fff8e9', marginTop: 17 },
  demo: { color: '#8a744c', flex: 1, fontSize: 9, lineHeight: 14 },
  mobileFooter: { color: '#99a5b3', fontSize: 9, textAlign: 'center', marginTop: 22 },
});
