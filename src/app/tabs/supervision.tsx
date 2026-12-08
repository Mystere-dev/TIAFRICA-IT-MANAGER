import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNetworkState } from 'expo-network';
import { SymbolView } from 'expo-symbols';
import { PageHeader } from '@/components/ui/page-header';

export default function SupervisionScreen() {
  const network = useNetworkState();
  const [result, setResult] = useState<{ ip?: string; status?: number; elapsed?: number; error?: string; json?: string }>({});
  const [loading, setLoading] = useState(false);

  async function diagnose() {
    setLoading(true);
    const started = Date.now();
    try {
      const response = await fetch('https://api.ipify.org?format=json');
      const text = await response.text();
      if (!response.ok) throw new Error(`Le service de diagnostic a répondu avec le statut HTTP ${response.status}.`);
      const parsed = JSON.parse(text) as { ip: string };
      setResult({ ip: parsed.ip, status: response.status, elapsed: Date.now() - started, json: text });
    } catch (error) {
      setResult({ error: error instanceof Error ? error.message : 'Diagnostic impossible' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.content} persistentScrollbar>
        <PageHeader
          eyebrow="Diagnostic · Connectivité"
          title="Supervision réseau"
          subtitle="Consultez l’état réseau disponible et lancez un test de connectivité externe."
        />
        <View style={styles.statusBanner}>
          <View style={[styles.statusIndicator, { backgroundColor: network?.isConnected ? '#45b585' : '#c45b55' }]} />
          <View style={styles.bannerCopy}>
            <Text style={styles.bannerTitle}>
              {network.isConnected === undefined
                ? 'État de connexion en cours de détection'
                : network.isConnected ? 'Appareil connecté' : 'Appareil déconnecté'}
            </Text>
            <Text style={styles.bannerDescription}>Informations réseau fournies par le système de l’appareil.</Text>
          </View>
          <View style={styles.connectionBadge}><Text style={styles.connectionBadgeText}>{network.type || 'Inconnu'}</Text></View>
        </View>
        <View style={styles.cardsRow}>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardIcon}><SymbolView name={{ ios: 'wifi', android: 'wifi', web: 'wifi' }} tintColor="#315f91" size={19} /></View>
              <Text style={styles.sectionTitle}>État de la connexion</Text>
            </View>
            <View style={styles.detailRow}><Text style={styles.detailLabel}>Réseau</Text><Text style={styles.detailValue}>{network.type || 'Indisponible'}</Text></View>
            <View style={styles.detailRow}><Text style={styles.detailLabel}>Internet</Text><Text style={[styles.detailValue, network.isInternetReachable ? styles.good : styles.neutral]}>{network.isInternetReachable === undefined ? 'Non déterminé' : network.isInternetReachable ? 'Accessible' : 'Inaccessible'}</Text></View>
            <View style={styles.detailRow}><Text style={styles.detailLabel}>État</Text><Text style={styles.detailValue}>{network.isConnected === undefined ? 'Détection…' : network.isConnected ? 'Connecté' : 'Déconnecté'}</Text></View>
            <View style={styles.detailRow}><Text style={styles.detailLabel}>Force du signal</Text><Text style={styles.detailValue}>Non fournie par expo-network</Text></View>
          </View>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={[styles.cardIcon, styles.publicIcon]}><SymbolView name={{ ios: 'globe', android: 'public', web: 'public' }} tintColor="#9b762f" size={19} /></View>
              <View style={{ flex: 1 }}><Text style={styles.sectionTitle}>Diagnostic IP publique</Text><Text style={styles.cardSubtitle}>Test ponctuel via api.ipify.org</Text></View>
            </View>
            {result.ip ? (
              <View style={styles.ipResult}>
                <Text style={styles.ipLabel}>ADRESSE IP PUBLIQUE</Text>
                <Text style={styles.ipValue}>{result.ip}</Text>
                <View style={styles.resultMeta}><Text style={styles.row}>HTTP {result.status}</Text><Text style={styles.metaDot}>·</Text><Text style={styles.row}>{result.elapsed} ms</Text></View>
              </View>
            ) : (
              <View style={styles.emptyResult}><Text style={styles.emptyResultText}>Lancez le test pour connaître l’adresse IP publique de cette connexion.</Text></View>
            )}
            <Pressable style={[styles.button, loading && styles.buttonDisabled]} onPress={diagnose} disabled={loading}>
              {loading ? <ActivityIndicator color="#fff" /> : <><SymbolView name={{ ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' }} tintColor="#fff" size={16} /><Text style={styles.buttonText}>Lancer le diagnostic</Text></>}
            </Pressable>
            {!!result.error && <Text style={styles.error}>{result.error}</Text>}
            {!!result.json && <Text style={styles.json}>Réponse : {result.json}</Text>}
          </View>
        </View>
        <View style={styles.notice}>
          <SymbolView name={{ ios: 'info.circle.fill', android: 'info', web: 'info' }} tintColor="#8b7b57" size={16} />
          <Text style={styles.noticeText}>Ce test vérifie l’accès à ipify. Il ne mesure pas directement le signal Wi-Fi, les performances de Starlink ni la disponibilité du réseau interne.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f4f7fb' },
  content: { flexGrow: 1, width: '100%', maxWidth: 1440, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 20, paddingBottom: 110, gap: 8 },
  statusBanner: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15, borderRadius: 14, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e7edf3', marginBottom: 16 },
  statusIndicator: { width: 10, height: 10, borderRadius: 5 },
  bannerCopy: { flex: 1 },
  bannerTitle: { color: '#29435e', fontSize: 12, fontWeight: '900' },
  bannerDescription: { color: '#8795a5', fontSize: 10, marginTop: 4 },
  connectionBadge: { backgroundColor: '#edf3f9', borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6 },
  connectionBadgeText: { color: '#315f91', fontSize: 9, fontWeight: '900' },
  cardsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  card: { flex: 1, minWidth: 290, backgroundColor: '#fff', borderRadius: 14, padding: 18, borderWidth: 1, borderColor: '#e7edf3' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 17 },
  cardIcon: { width: 37, height: 37, borderRadius: 11, backgroundColor: '#eaf1f8', alignItems: 'center', justifyContent: 'center' },
  publicIcon: { backgroundColor: '#fff4df' },
  sectionTitle: { color: '#183653', fontWeight: '900', fontSize: 13 },
  cardSubtitle: { color: '#8b99a9', fontSize: 9, marginTop: 3 },
  detailRow: { minHeight: 37, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#f0f3f6' },
  detailLabel: { color: '#8795a5', fontSize: 10 },
  detailValue: { color: '#314b66', fontSize: 10, fontWeight: '800' },
  good: { color: '#287654' },
  neutral: { color: '#946a24' },
  row: { color: '#687d93', fontSize: 9 },
  ipResult: { padding: 14, borderRadius: 11, backgroundColor: '#f3f7fb', marginBottom: 12 },
  ipLabel: { color: '#8998a9', fontSize: 8, letterSpacing: 1, fontWeight: '900' },
  ipValue: { color: '#183653', fontSize: 21, fontWeight: '900', marginTop: 5 },
  resultMeta: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 7 },
  metaDot: { color: '#b8c2cd', fontSize: 10 },
  emptyResult: { minHeight: 85, justifyContent: 'center', padding: 14, borderRadius: 11, borderWidth: 1, borderStyle: 'dashed', borderColor: '#dce4ec', marginBottom: 12 },
  emptyResultText: { color: '#8493a4', fontSize: 10, lineHeight: 16 },
  button: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: '#245b8f', borderRadius: 9 },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: '#fff', fontWeight: '900', fontSize: 10 },
  json: { color: '#7b8b9c', marginTop: 9, fontFamily: 'monospace', fontSize: 9 },
  error: { color: '#b6514c', marginTop: 9, fontSize: 10 },
  notice: { flexDirection: 'row', gap: 9, alignItems: 'flex-start', padding: 13, borderRadius: 11, backgroundColor: '#fff8e9', marginTop: 15 },
  noticeText: { color: '#867752', flex: 1, fontSize: 9, lineHeight: 15 },
});
