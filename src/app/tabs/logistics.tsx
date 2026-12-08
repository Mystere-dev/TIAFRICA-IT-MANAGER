import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { getDatabase } from '@/database';
import { PageHeader } from '@/components/ui/page-header';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { persistMedia } from '@/services/media-storage';
import { canManageLogisticsRequests, loadSessionUser } from '@/services/auth/session';

type Request = {
  id: number;
  numero_demande: string;
  service_demandeur: string;
  motif: string;
  priorite: string;
  statut: string;
  date_demande: string;
  articles: number;
};

const requestFilters = ['Toutes', 'Brouillon', 'Soumise à la logistique', 'Approuvée', 'Rejetée'];

function requestStatusColor(status: string) {
  if (status === 'Approuvée' || status === 'Satisfaite') return { bg: '#e8f5ee', color: '#287654' };
  if (status === 'Rejetée' || status === 'Annulée') return { bg: '#fff0ef', color: '#b6514c' };
  if (status === 'Brouillon') return { bg: '#edf2f8', color: '#677a90' };
  return { bg: '#fff4df', color: '#946a24' };
}

export default function LogisticsScreen() {
  const [requests, setRequests] = useState<Request[]>([]);
  const [canManageRequests, setCanManageRequests] = useState(false);
  const [designation, setDesignation] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [service, setService] = useState('');
  const [filter, setFilter] = useState('Toutes');
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Request | null>(null);
  const [status, setStatus] = useState('Brouillon');
  const [comment, setComment] = useState('');
  const [receivedQuantity, setReceivedQuantity] = useState('0');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [photoCount, setPhotoCount] = useState(0);

  const load = useCallback(() => {
    setRequests(getDatabase().getAllSync<Request>(
      `SELECT d.id, d.numero_demande, d.service_demandeur, d.motif, d.priorite, d.statut, d.date_demande,
         COALESCE((SELECT SUM(l.quantite_demandee) FROM lignes_demande_equipement l WHERE l.demande_id = d.id), 0) AS articles
       FROM demandes_equipements d ORDER BY d.id DESC`
    ));
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => {
    loadSessionUser().then((session) => setCanManageRequests(canManageLogisticsRequests(session?.role)));
  }, []);

  const visibleRequests = useMemo(
    () => filter === 'Toutes' ? requests : requests.filter((request) => request.statut === filter),
    [filter, requests]
  );
  const pendingCount = requests.filter((request) => ['Brouillon', 'Soumise à la logistique', 'En cours de traitement'].includes(request.statut)).length;

  function createRequest() {
    if (!canManageRequests) return;
    const parsedQuantity = Number(quantity);
    if (!designation.trim() || !service.trim() || !Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      setError('Renseignez le service, l’équipement et une quantité entière supérieure à zéro.');
      return;
    }
    const db = getDatabase();
    try {
      db.withTransactionSync(() => {
        const year = new Date().getFullYear();
        const count = db.getFirstSync<{ value: number }>(
          'SELECT COUNT(*) AS value FROM demandes_equipements WHERE numero_demande LIKE ?',
          [`DEM-${year}-%`]
        )?.value ?? 0;
        const numero = `DEM-${year}-${String(count + 1).padStart(3, '0')}`;
        db.runSync(
          `INSERT INTO demandes_equipements (numero_demande, date_demande, service_demandeur, motif, priorite, commentaire, statut)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [numero, new Date().toISOString(), service.trim(), designation.trim(), 'Normale', 'Créée depuis l’application', 'Brouillon']
        );
        const request = db.getFirstSync<{ id: number }>('SELECT id FROM demandes_equipements WHERE numero_demande = ?', [numero]);
        if (!request) throw new Error('La demande créée n’a pas pu être retrouvée.');
        db.runSync(
          `INSERT INTO lignes_demande_equipement (demande_id, designation, categorie, quantite_demandee, quantite_approuvee, destinataire_prevu)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [request.id, designation.trim(), 'À préciser', parsedQuantity, 0, service.trim()]
        );
      });
      setDesignation('');
      setQuantity('1');
      setService('');
      setError('');
      setFormOpen(false);
      load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  function submit(item: Request) {
    if (!canManageRequests) return;
    try {
      getDatabase().runSync(
        "UPDATE demandes_equipements SET statut = 'Soumise à la logistique', updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [item.id]
      );
      load();
    } catch (reason) {
      Alert.alert('Action impossible', reason instanceof Error ? reason.message : String(reason));
    }
  }

  function openEdit(item: Request) {
    if (!canManageRequests) return;
    setEditing(item);
    setStatus(item.statut);
    setComment('');
    setReceivedQuantity(String(item.articles));
    setPhotoCount(getDatabase().getFirstSync<{ count: number }>(
      "SELECT COUNT(*) AS count FROM medias WHERE entity_type = 'demande_logistique' AND entity_id = ? AND media_type = 'photo_reception'",
      [item.id]
    )?.count ?? 0);
  }

  async function openCamera() {
    if (!canManageRequests) return;
    if (Platform.OS === 'web') { setError('La caméra est disponible depuis l’application mobile.'); return; }
    if (photoCount >= 3) { setError('Trois photos maximum peuvent être jointes à une réception.'); return; }
    if (!cameraPermission?.granted) {
      const permission = await requestCameraPermission();
      if (!permission.granted) { setError('Autorisation caméra refusée.'); return; }
    }
    setCameraOpen(true);
  }

  async function takePhoto() {
    if (!canManageRequests || !cameraRef.current || !editing || photoCount >= 3) return;
    try {
      const photo = await cameraRef.current.takePictureAsync();
      if (!photo?.uri) throw new Error('La caméra n’a pas retourné de fichier photo.');
      const localUri = await persistMedia(photo.uri, 'photo');
      getDatabase().runSync(
        'INSERT INTO medias (entity_type, entity_id, media_type, chemin, note) VALUES (?, ?, ?, ?, ?)',
        ['demande_logistique', editing.id, 'photo_reception', localUri, comment.trim() || null]
      );
      setPhotoCount((count) => count + 1);
      setCameraOpen(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  function saveEdit() {
    if (!canManageRequests || !editing) return;
    const quantity = Number(receivedQuantity);
    if (!Number.isInteger(quantity) || quantity < 0) {
      setError('La quantité reçue doit être un entier positif.');
      return;
    }
    try {
      getDatabase().withTransactionSync(() => {
        const db = getDatabase();
        db.runSync(
          'UPDATE demandes_equipements SET statut = ?, commentaire = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [status, comment.trim() || 'Réception mise à jour depuis l’application', editing.id]
        );
        db.runSync(
          'UPDATE lignes_demande_equipement SET quantite_recue = ?, observations = ? WHERE demande_id = ?',
          [quantity, comment.trim(), editing.id]
        );
      });
      setEditing(null); setError(''); load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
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
          eyebrow="Approvisionnement · Logistique"
          title="Demandes d’équipement"
          subtitle="Formalisez les besoins de l’équipe et suivez leur traitement par la logistique."
          action={canManageRequests ?
            <Pressable style={styles.primaryButton} onPress={() => setFormOpen((open) => !open)}>
              <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} tintColor="#ffffff" size={17} />
              <Text style={styles.primaryButtonText}>{formOpen ? 'Fermer' : 'Nouvelle demande'}</Text>
            </Pressable>
          : undefined}
        />

        <View style={styles.overviewCard}>
          <View style={styles.overviewIcon}><SymbolView name={{ ios: 'shippingbox.fill', android: 'inventory_2', web: 'inventory_2' }} tintColor="#e4ba65" size={22} /></View>
          <View style={styles.overviewCopy}>
            <Text style={styles.overviewTitle}>Suivi des besoins matériels</Text>
            <Text style={styles.overviewSubtitle}>{canManageRequests ? 'Toutes les demandes restent traçables depuis leur création jusqu’à leur réception.' : 'Consultez les demandes et suivez leur traitement par la logistique.'}</Text>
          </View>
          <View style={styles.overviewMetric}>
            <Text style={styles.overviewValue}>{pendingCount}</Text>
            <Text style={styles.overviewMetricLabel}>en attente</Text>
          </View>
        </View>

        {canManageRequests && formOpen && (
          <View style={styles.formCard}>
            <View style={styles.formHeading}>
              <View style={styles.formIcon}><SymbolView name={{ ios: 'doc.badge.plus', android: 'post_add', web: 'post_add' }} tintColor="#315f91" size={19} /></View>
              <View style={styles.formCopy}><Text style={styles.formTitle}>Créer une demande</Text><Text style={styles.formSubtitle}>Un article par demande pour faciliter son suivi.</Text></View>
            </View>
            <View style={styles.fieldsRow}>
              <TextInput value={service} onChangeText={setService} placeholder="Service demandeur" placeholderTextColor="#a1adbb" style={styles.input} />
              <TextInput value={designation} onChangeText={setDesignation} placeholder="Équipement souhaité" placeholderTextColor="#a1adbb" style={styles.input} />
              <TextInput value={quantity} onChangeText={setQuantity} placeholder="Quantité" placeholderTextColor="#a1adbb" keyboardType="number-pad" style={styles.quantityInput} />
            </View>
            {!!error && <Text style={styles.error}>{error}</Text>}
            <View style={styles.formActions}>
              <Pressable style={styles.cancelButton} onPress={() => { setFormOpen(false); setError(''); }}><Text style={styles.cancelText}>Annuler</Text></Pressable>
              <Pressable style={styles.primaryButton} onPress={createRequest}><Text style={styles.primaryButtonText}>Enregistrer le brouillon</Text></Pressable>
            </View>
          </View>
        )}
        {canManageRequests && editing && (
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Réception et suivi — {editing.numero_demande}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statusPicker}>
              {requestFilters.slice(1).concat(['En cours de traitement', 'Satisfaite']).map((item) => (
                <Pressable key={item} onPress={() => setStatus(item)} style={[styles.filterChip, status === item && styles.activeFilterChip]}>
                  <Text style={[styles.filterText, status === item && styles.activeFilterText]}>{item}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <TextInput value={receivedQuantity} onChangeText={setReceivedQuantity} placeholder="Quantité reçue" keyboardType="number-pad" style={styles.input} />
            <TextInput value={comment} onChangeText={setComment} placeholder="Note de réception ou mémo" style={[styles.input, styles.commentInput]} multiline textAlignVertical="top" />
            <Pressable style={styles.photoButton} onPress={openCamera}><Text style={styles.photoButtonText}>Ajouter une photo ({photoCount}/3)</Text></Pressable>
            {!!error && <Text style={styles.error}>{error}</Text>}
            <View style={styles.formActions}>
              <Pressable style={styles.cancelButton} onPress={() => { setEditing(null); setError(''); }}><Text style={styles.cancelText}>Annuler</Text></Pressable>
              <Pressable style={styles.primaryButton} onPress={saveEdit}><Text style={styles.primaryButtonText}>Enregistrer la réception</Text></Pressable>
            </View>
          </View>
        )}

        <View style={styles.listHeading}>
          <View><Text style={styles.sectionTitle}>Historique des demandes</Text><Text style={styles.sectionSubtitle}>{requests.length} demande{requests.length > 1 ? 's' : ''} enregistrée{requests.length > 1 ? 's' : ''}</Text></View>
          <View style={styles.listIcon}><SymbolView name={{ ios: 'line.3.horizontal.decrease', android: 'filter_list', web: 'filter_list' }} tintColor="#6e8094" size={17} /></View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {requestFilters.map((item) => {
            const active = filter === item;
            return <Pressable key={item} onPress={() => setFilter(item)} style={[styles.filterChip, active && styles.activeFilterChip]}><Text style={[styles.filterText, active && styles.activeFilterText]}>{item}</Text></Pressable>;
          })}
        </ScrollView>

        <View style={styles.list}>
          {visibleRequests.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}><SymbolView name={{ ios: 'doc.text.magnifyingglass', android: 'search_off', web: 'search_off' }} tintColor="#7f93aa" size={23} /></View>
              <Text style={styles.emptyTitle}>Aucune demande dans cette catégorie</Text>
              <Text style={styles.emptySubtitle}>{canManageRequests ? 'Essayez un autre filtre ou créez une nouvelle demande.' : 'Les demandes accessibles apparaîtront ici.'}</Text>
            </View>
          ) : visibleRequests.map((item) => {
            const color = requestStatusColor(item.statut);
            return (
              <View key={item.id} style={styles.requestCard}>
                <View style={styles.requestIcon}><SymbolView name={{ ios: 'doc.text.fill', android: 'description', web: 'description' }} tintColor="#47749e" size={19} /></View>
                <View style={styles.requestInfo}>
                  <View style={styles.requestTitleLine}>
                    <Text style={styles.requestNumber}>{item.numero_demande}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: color.bg }]}><Text style={[styles.statusText, { color: color.color }]}>{item.statut}</Text></View>
                  </View>
                  <Text style={styles.requestName}>{item.motif}</Text>
                  <View style={styles.requestMetaLine}>
                    <Text style={styles.requestMeta}>{item.service_demandeur || 'Service non renseigné'}</Text>
                    <Text style={styles.metaDot}>·</Text>
                    <Text style={styles.requestMeta}>{item.articles} article{item.articles > 1 ? 's' : ''}</Text>
                    <Text style={styles.metaDot}>·</Text>
                    <Text style={styles.requestMeta}>{new Date(item.date_demande).toLocaleDateString()}</Text>
                  </View>
                </View>
                {canManageRequests && item.statut === 'Brouillon' && <Pressable style={styles.submitButton} onPress={() => submit(item)}><Text style={styles.submitText}>Soumettre</Text><SymbolView name={{ ios: 'arrow.up.right', android: 'north_east', web: 'north_east' }} tintColor="#315f91" size={13} /></Pressable>}
                {canManageRequests && <Pressable style={styles.submitButton} onPress={() => openEdit(item)}><SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} tintColor="#315f91" size={13} /><Text style={styles.submitText}>Modifier</Text></Pressable>}
              </View>
            );
          })}
        </View>
      </ScrollView>
      <Modal visible={cameraOpen} animationType="slide" onRequestClose={() => setCameraOpen(false)}>
        <View style={styles.cameraPage}>
          <CameraView ref={cameraRef} style={styles.camera} facing="back" />
          <View style={styles.cameraActions}>
            <Pressable style={styles.cameraButton} onPress={() => setCameraOpen(false)}><Text style={styles.cameraButtonText}>Annuler</Text></Pressable>
            <Pressable style={styles.cameraCapture} onPress={takePhoto}><View style={styles.cameraCaptureInner} /></Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f4f7fb' },
  pageScroll: { flex: 1 },
  content: { flexGrow: 1, width: '100%', maxWidth: 1440, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 20, paddingBottom: 110, gap: 8 },
  primaryButton: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 15, borderRadius: 9, backgroundColor: '#245b8f' },
  primaryButtonText: { color: '#ffffff', fontWeight: '900', fontSize: 10 },
  overviewCard: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 17, backgroundColor: '#173b5f', borderRadius: 15, marginBottom: 19 },
  overviewIcon: { width: 43, height: 43, borderRadius: 13, backgroundColor: '#285579', alignItems: 'center', justifyContent: 'center' },
  overviewCopy: { flex: 1 },
  overviewTitle: { color: '#ffffff', fontWeight: '900', fontSize: 12 },
  overviewSubtitle: { color: '#b9c9d8', fontSize: 10, lineHeight: 15, marginTop: 4, maxWidth: 480 },
  overviewMetric: { alignItems: 'center', minWidth: 63, borderLeftWidth: 1, borderLeftColor: '#3d5a77', paddingLeft: 15 },
  overviewValue: { color: '#f0ce84', fontSize: 23, fontWeight: '900' },
  overviewMetricLabel: { color: '#b9c9d8', fontSize: 9, marginTop: 1 },
  formCard: { padding: 18, borderRadius: 15, borderWidth: 1, borderColor: '#e3eaf2', backgroundColor: '#ffffff', marginBottom: 18 },
  formHeading: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  formIcon: { width: 37, height: 37, borderRadius: 11, backgroundColor: '#eaf1f8', alignItems: 'center', justifyContent: 'center' },
  formCopy: { flex: 1 },
  formTitle: { color: '#183653', fontSize: 13, fontWeight: '900' },
  formSubtitle: { color: '#8b99a9', fontSize: 10, marginTop: 3 },
  fieldsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  input: { flexGrow: 1, flexBasis: 185, height: 42, borderRadius: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: '#e1e8f0', color: '#314b66', fontSize: 11, backgroundColor: '#fbfcfe' },
  quantityInput: { flexGrow: 1, flexBasis: 90, maxWidth: 130, height: 42, borderRadius: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: '#e1e8f0', color: '#314b66', fontSize: 11, backgroundColor: '#fbfcfe' },
  error: { color: '#b6514c', fontSize: 10, marginTop: 9 },
  formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 14 },
  cancelButton: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 8, backgroundColor: '#f0f3f7' },
  cancelText: { color: '#6f8093', fontSize: 10, fontWeight: '800' },
  listHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sectionTitle: { color: '#183653', fontSize: 14, fontWeight: '900' },
  sectionSubtitle: { color: '#8997a8', fontSize: 10, marginTop: 4 },
  listIcon: { width: 32, height: 32, borderRadius: 9, backgroundColor: '#eaf0f6', alignItems: 'center', justifyContent: 'center' },
  filters: { gap: 7, paddingBottom: 12 },
  filterChip: { minHeight: 30, justifyContent: 'center', paddingHorizontal: 11, borderRadius: 17, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e1e8f0' },
  activeFilterChip: { backgroundColor: '#245b8f', borderColor: '#245b8f' },
  filterText: { color: '#75869a', fontSize: 9, fontWeight: '800' },
  activeFilterText: { color: '#ffffff' },
  list: { gap: 8, paddingBottom: 16 },
  requestCard: { minHeight: 84, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, borderRadius: 13, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e7edf3' },
  requestIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: '#edf3f9', alignItems: 'center', justifyContent: 'center' },
  requestInfo: { flex: 1, minWidth: 80 },
  requestTitleLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  requestNumber: { color: '#315f91', fontSize: 9, fontWeight: '900', letterSpacing: 0.3 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 12 },
  statusText: { fontSize: 8, fontWeight: '900' },
  requestName: { color: '#29435e', fontSize: 11, fontWeight: '800', marginTop: 5 },
  requestMetaLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 5 },
  requestMeta: { color: '#8795a5', fontSize: 9 },
  metaDot: { color: '#bdc7d1', fontSize: 10 },
  submitButton: { minHeight: 33, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, borderRadius: 8, backgroundColor: '#edf3f9' },
  submitText: { color: '#315f91', fontSize: 9, fontWeight: '900' },
  statusPicker: { gap: 7, paddingVertical: 8 },
  commentInput: { height: 74, paddingTop: 11 },
  photoButton: { alignSelf: 'flex-start', minHeight: 34, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#edf3f9', marginBottom: 10 },
  photoButtonText: { color: '#315f91', fontSize: 9, fontWeight: '900' },
  cameraPage: { flex: 1, backgroundColor: '#111827' },
  camera: { flex: 1 },
  cameraActions: { height: 110, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', backgroundColor: '#111827' },
  cameraButton: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 14 },
  cameraButtonText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  cameraCapture: { width: 68, height: 68, borderRadius: 34, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  cameraCaptureInner: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#fff' },
  emptyState: { alignItems: 'center', paddingVertical: 34, paddingHorizontal: 20, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: '#d8e1eb', backgroundColor: '#ffffff' },
  emptyIcon: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#edf3f9' },
  emptyTitle: { color: '#29435e', fontWeight: '900', fontSize: 12, marginTop: 11 },
  emptySubtitle: { color: '#8593a4', fontSize: 10, textAlign: 'center', marginTop: 5 },
});
