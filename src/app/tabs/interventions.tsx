import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { getDatabase } from '@/database';
import { PageHeader } from '@/components/ui/page-header';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Contacts from 'expo-contacts';
import * as Location from 'expo-location';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder } from 'expo-audio';

type Intervention = { id: number; equipement: string | null; equipement_id: number | null; type_intervention: string; statut: string; description_probleme: string | null; diagnostic: string | null; actions_effectuees: string | null; resultat: string | null; latitude: number | null; longitude: number | null; date_intervention: string };
const filters = ['Toutes', 'En attente', 'En cours', 'Terminée', 'Non résolue'];

function badgeColor(status: string) {
  if (status === 'Terminée') return { bg: '#e8f5ee', color: '#287654' };
  if (status === 'En cours') return { bg: '#eaf2fb', color: '#315f91' };
  if (status === 'Non résolue') return { bg: '#fff0ef', color: '#b6514c' };
  return { bg: '#fff4df', color: '#946a24' };
}

export default function InterventionsScreen() {
  const { height } = useWindowDimensions();
  const [items, setItems] = useState<Intervention[]>([]);
  const [problem, setProblem] = useState('');
  const [type, setType] = useState('Diagnostic');
  const [filter, setFilter] = useState('Toutes');
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState('');
  const [equipmentId, setEquipmentId] = useState('');
  const [equipments, setEquipments] = useState<{ id: number; nom: string }[]>([]);
  const [editing, setEditing] = useState<Intervention | null>(null);
  const [diagnostic, setDiagnostic] = useState('');
  const [actions, setActions] = useState('');
  const [result, setResult] = useState('');
  const [editStatus, setEditStatus] = useState('En attente');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const audioRecorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, directory: 'document' });
  const [recording, setRecording] = useState(false);
  const [voicePath, setVoicePath] = useState('');

  const load = useCallback(() => {
    setItems(getDatabase().getAllSync<Intervention>(
      `SELECT i.id, i.equipement_id, e.nom AS equipement, i.type_intervention, i.statut, i.description_probleme,
              i.diagnostic, i.actions_effectuees, i.resultat, i.latitude, i.longitude, i.date_intervention
       FROM interventions i LEFT JOIN equipements e ON e.id = i.equipement_id ORDER BY i.id DESC`
    ));
    setEquipments(getDatabase().getAllSync<{ id: number; nom: string }>('SELECT id, nom FROM equipements ORDER BY nom'));
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const visibleItems = useMemo(() => filter === 'Toutes' ? items : items.filter((item) => item.statut === filter), [filter, items]);

  function add() {
    if (!problem.trim()) { setError('Décrivez le problème avant de créer l’intervention.'); return; }
    try {
      getDatabase().runSync(
        `INSERT INTO interventions (equipement_id, date_intervention, type_intervention, description_probleme, actions_effectuees, statut)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [equipmentId ? Number(equipmentId) : null, new Date().toISOString(), type, problem.trim(), '', 'En attente']
      );
      setProblem('');
      setError('');
      setFormOpen(false);
      load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  function complete(item: Intervention) {
    try {
      getDatabase().runSync("UPDATE interventions SET statut = 'Terminée', actions_effectuees = 'Intervention validée depuis l’application' WHERE id = ?", [item.id]);
      load();
    } catch (reason) {
      Alert.alert('Action impossible', reason instanceof Error ? reason.message : String(reason));
    }
  }

  function openEdit(item: Intervention) {
    setEditing(item);
    setEquipmentId(item.equipement_id ? String(item.equipement_id) : '');
    setType(item.type_intervention);
    setProblem(item.description_probleme || '');
    setDiagnostic(item.diagnostic || '');
    setActions(item.actions_effectuees || '');
    setResult(item.resultat || '');
    setEditStatus(item.statut);
  }

  function saveEdit() {
    if (!editing) return;
    if (!problem.trim()) { setError('Décrivez le problème ou l’incident.'); return; }
    try {
      getDatabase().runSync(
        `UPDATE interventions SET equipement_id = ?, type_intervention = ?, description_probleme = ?, diagnostic = ?, actions_effectuees = ?, resultat = ?, statut = ?
         WHERE id = ?`,
        [equipmentId ? Number(equipmentId) : null, type.trim(), problem.trim(), diagnostic.trim(), actions.trim(), result.trim(), editStatus, editing.id]
      );
      setEditing(null); setError(''); load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  async function captureLocation() {
    if (Platform.OS === 'web') { setError('La géolocalisation est disponible depuis l’application mobile.'); return; }
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) { setError('Autorisation de géolocalisation refusée.'); return; }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      if (editing) {
        getDatabase().runSync(
          'UPDATE interventions SET latitude = ?, longitude = ? WHERE id = ?',
          [position.coords.latitude, position.coords.longitude, editing.id]
        );
      }
      setResult((current) => `${current}${current ? '\n' : ''}Position GPS : ${position.coords.latitude.toFixed(6)}, ${position.coords.longitude.toFixed(6)}`.trim());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  async function importTechnicians() {
    if (Platform.OS === 'web') { setError('Les contacts téléphoniques sont disponibles sur mobile.'); return; }
    try {
      const permission = await Contacts.requestPermissionsAsync();
      if (!permission.granted) { setError('Autorisation des contacts refusée.'); return; }
      const response = await Contacts.getContactsAsync({ fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers, Contacts.Fields.Emails] });
      let imported = 0;
      getDatabase().withTransactionSync(() => {
        for (const contact of response.data) {
          if (!contact.name) continue;
          const phone = contact.phoneNumbers?.[0]?.number || null;
          const email = contact.emails?.[0]?.email || null;
          getDatabase().runSync(
            'INSERT OR IGNORE INTO techniciens (nom, telephone, email, role) VALUES (?, ?, ?, ?)',
            [contact.name, phone, email, 'Technicien']
          );
          imported += 1;
        }

      });
      setError(`${imported} contact(s) vérifié(s) et enregistré(s) dans les techniciens.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  async function openLocationMap() {
    if (!editing) return;
    const row = getDatabase().getFirstSync<{ latitude: number | null; longitude: number | null }>(
      'SELECT latitude, longitude FROM interventions WHERE id = ?',
      [editing.id]
    );
    if (!row?.latitude || !row.longitude) { setError('Capturez d’abord la position GPS.'); return; }
    await Linking.openURL(`https://www.google.com/maps?q=${row.latitude},${row.longitude}`);
  }

  async function openCamera() {
    if (Platform.OS === 'web') { setError('La caméra est disponible depuis l’application mobile.'); return; }
    if (!cameraPermission?.granted) {
      const permission = await requestCameraPermission();
      if (!permission.granted) { setError('Autorisation caméra refusée.'); return; }
    }
    setCameraOpen(true);
  }

  async function takePhoto() {
    if (!cameraRef.current || !editing) return;
    try {
      const photo = await cameraRef.current.takePictureAsync();
      if (!photo) return;
      getDatabase().runSync(
        'INSERT INTO medias (entity_type, entity_id, media_type, chemin) VALUES (?, ?, ?, ?)',
        ['intervention', editing.id, 'photo', photo.uri]
      );
      setCameraOpen(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  async function toggleRecording() {
    if (Platform.OS === 'web') { setError('Le microphone est disponible depuis l’application mobile.'); return; }
    try {
      if (recording) {
        await audioRecorder.stop();
        const uri = audioRecorder.uri;
        if (uri) {
          setVoicePath(uri);
          if (editing) getDatabase().runSync(
            'INSERT INTO medias (entity_type, entity_id, media_type, chemin) VALUES (?, ?, ?, ?)',
            ['intervention', editing.id, 'memo_vocal', uri]
          );
        }
        setRecording(false);
        return;
      }
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) { setError('Autorisation microphone refusée.'); return; }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setRecording(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.content}>
        <PageHeader
          eyebrow="Support · Suivi technique"
          title="Interventions"
          subtitle="Centralisez les incidents et suivez leur résolution par l’équipe."
          action={
            <Pressable style={styles.primaryButton} onPress={() => setFormOpen((open) => !open)}>
              <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} tintColor="#ffffff" size={17} />
              <Text style={styles.primaryButtonText}>{formOpen ? 'Fermer' : 'Nouvelle intervention'}</Text>
            </Pressable>
          }
        />
        <View style={styles.metrics}>
          <View style={styles.metricCell}><Text style={styles.metricValue}>{items.length}</Text><Text style={styles.metricLabel}>Au total</Text></View>
          <View style={styles.metricDivider} />
          <View style={styles.metricCell}><Text style={[styles.metricValue, { color: '#ad7b2c' }]}>{items.filter((item) => item.statut === 'En attente').length}</Text><Text style={styles.metricLabel}>À traiter</Text></View>
          <View style={styles.metricDivider} />
          <View style={styles.metricCell}><Text style={[styles.metricValue, { color: '#287654' }]}>{items.filter((item) => item.statut === 'Terminée').length}</Text><Text style={styles.metricLabel}>Résolues</Text></View>
        </View>
        {formOpen && (
          <View style={styles.formCard}>
            <View style={styles.formHeading}>
              <View style={styles.formIcon}><SymbolView name={{ ios: 'wrench.and.screwdriver.fill', android: 'build', web: 'build' }} tintColor="#315f91" size={19} /></View>
              <View style={styles.formCopy}><Text style={styles.formTitle}>Déclarer une intervention</Text><Text style={styles.formSubtitle}>Un technicien pourra compléter le diagnostic et les actions réalisées.</Text></View>
            </View>
            <TextInput value={type} onChangeText={setType} placeholder="Type d’intervention" placeholderTextColor="#a1adbb" style={styles.input} />
            <TextInput value={problem} onChangeText={setProblem} placeholder="Décrivez l’incident ou le besoin de support" placeholderTextColor="#a1adbb" style={[styles.input, styles.descriptionInput]} multiline textAlignVertical="top" />
            {!!error && <Text style={styles.error}>{error}</Text>}
            <View style={styles.formActions}>
              <Pressable style={styles.cancelButton} onPress={() => { setFormOpen(false); setError(''); }}><Text style={styles.cancelText}>Annuler</Text></Pressable>
              <Pressable style={styles.primaryButton} onPress={add}><Text style={styles.primaryButtonText}>Créer le ticket</Text></Pressable>
            </View>
          </View>
        )}
        {(editing || formOpen) && (
          <View style={[styles.formCard, editing && { height: Math.max(220, Math.min(500, height - 180)) }]}>
            <ScrollView 
              style={styles.formScrollView}
              contentContainerStyle={styles.formScrollContent}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.formTitle}>{editing ? 'Modifier l’intervention' : 'Intervention détaillée'}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.equipmentPicker}>
                {equipments.map((item) => (
                  <Pressable key={item.id} onPress={() => setEquipmentId(String(item.id))} style={[styles.filterChip, equipmentId === String(item.id) && styles.activeFilterChip]}>
                    <Text style={[styles.filterText, equipmentId === String(item.id) && styles.activeFilterText]}>{item.nom}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              {editing && (
                <>
                  <TextInput value={diagnostic} onChangeText={setDiagnostic} placeholder="Diagnostic technique" placeholderTextColor="#a1adbb" style={[styles.input, styles.descriptionInput]} multiline />
                  <TextInput value={actions} onChangeText={setActions} placeholder="Actions effectuées" placeholderTextColor="#a1adbb" style={[styles.input, styles.descriptionInput]} multiline />
                  <TextInput value={result} onChangeText={setResult} placeholder="Résultat / conclusion" placeholderTextColor="#a1adbb" style={[styles.input, styles.descriptionInput]} multiline />
                  <View style={styles.nativeActions}>
                    <Pressable style={styles.nativeButton} onPress={captureLocation}><Text style={styles.nativeButtonText}>Position GPS</Text></Pressable>
                    <Pressable style={styles.nativeButton} onPress={openCamera}><Text style={styles.nativeButtonText}>Prendre une photo</Text></Pressable>
                    <Pressable style={styles.nativeButton} onPress={toggleRecording}><Text style={styles.nativeButtonText}>{recording ? 'Arrêter le mémo' : 'Mémo vocal'}</Text></Pressable>
                    <Pressable style={styles.nativeButton} onPress={importTechnicians}><Text style={styles.nativeButtonText}>Importer des contacts</Text></Pressable>
                    <Pressable style={styles.nativeButton} onPress={openLocationMap}><Text style={styles.nativeButtonText}>Afficher sur Maps</Text></Pressable>
                  </View>
                  {!!voicePath && <Text style={styles.nativeInfo}>Mémo vocal enregistré sur l’appareil.</Text>}
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.equipmentPicker}>
                    {filters.slice(1).map((status) => (
                      <Pressable key={status} onPress={() => setEditStatus(status)} style={[styles.filterChip, editStatus === status && styles.activeFilterChip]}>
                        <Text style={[styles.filterText, editStatus === status && styles.activeFilterText]}>{status}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                  {!!error && <Text style={styles.error}>{error}</Text>}
                  <View style={styles.formActions}>
                    <Pressable style={styles.cancelButton} onPress={() => { setEditing(null); setError(''); }}><Text style={styles.cancelText}>Annuler</Text></Pressable>
                    <Pressable style={styles.primaryButton} onPress={saveEdit}><Text style={styles.primaryButtonText}>Enregistrer les modifications</Text></Pressable>
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        )}
        <View style={styles.listHeading}>
          <View><Text style={styles.sectionTitle}>File d’interventions</Text><Text style={styles.sectionSubtitle}>{visibleItems.length} élément{visibleItems.length > 1 ? 's' : ''}</Text></View>
          <View style={styles.listIcon}><SymbolView name={{ ios: 'line.3.horizontal.decrease', android: 'filter_list', web: 'filter_list' }} tintColor="#6e8094" size={17} /></View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {filters.map((item) => {
            const active = filter === item;
            return <Pressable key={item} onPress={() => setFilter(item)} style={[styles.filterChip, active && styles.activeFilterChip]}><Text style={[styles.filterText, active && styles.activeFilterText]}>{item}</Text></Pressable>;
          })}
        </ScrollView>
        <FlatList
          data={visibleItems}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<View style={styles.emptyState}><View style={styles.emptyIcon}><SymbolView name={{ ios: 'checkmark.seal', android: 'task_alt', web: 'task_alt' }} tintColor="#7f93aa" size={24} /></View><Text style={styles.emptyTitle}>Aucune intervention dans cette vue</Text><Text style={styles.emptySubtitle}>Les nouveaux tickets apparaîtront ici.</Text></View>}
          renderItem={({ item }) => {
            const color = badgeColor(item.statut);
            return (
              <View style={styles.itemCard}>
                <View style={styles.itemIcon}><SymbolView name={{ ios: 'wrench.and.screwdriver.fill', android: 'build', web: 'build' }} tintColor="#47749e" size={19} /></View>
                <View style={styles.itemInfo}>
                  <View style={styles.titleLine}><Text style={styles.itemTitle}>{item.description_probleme || item.type_intervention}</Text><View style={[styles.badge, { backgroundColor: color.bg }]}><Text style={[styles.badgeText, { color: color.color }]}>{item.statut}</Text></View></View>
                  <Text style={styles.itemEquipment}>{item.equipement || 'Équipement à associer'} · {item.type_intervention}</Text>
                  <Text style={styles.itemDate}>{new Date(item.date_intervention).toLocaleDateString()} · Ticket #{String(item.id).padStart(4, '0')}</Text>
                </View>
                {item.statut !== 'Terminée' && <Pressable style={styles.resolveButton} onPress={() => complete(item)}><SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} tintColor="#287654" size={16} /><Text style={styles.resolveText}>Clôturer</Text></Pressable>}
                <Pressable accessibilityRole="button" accessibilityLabel={`Modifier l’intervention ${item.id}`} style={styles.resolveButton} onPress={() => openEdit(item)}>
                  <SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} tintColor="#315f91" size={15} />
                  <Text style={styles.resolveText}>Modifier</Text>
                </Pressable>
              </View>
            );
          }}
        />
      </View>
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
  content: { flex: 1, width: '100%', maxWidth: 1440, alignSelf: 'center', paddingHorizontal: 28, paddingTop: 26, paddingBottom: 20 },
  primaryButton: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 15, borderRadius: 9, backgroundColor: '#245b8f' },
  primaryButtonText: { color: '#ffffff', fontWeight: '900', fontSize: 10 },
  metrics: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, paddingHorizontal: 18, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e7edf3', borderRadius: 13, marginBottom: 17 },
  metricCell: { flex: 1, alignItems: 'center' },
  metricValue: { color: '#183653', fontSize: 19, fontWeight: '900' },
  metricLabel: { color: '#8896a7', fontSize: 9, marginTop: 3 },
  metricDivider: { width: 1, height: 30, backgroundColor: '#e9eef3' },
  formCard: { maxHeight: 500, borderRadius: 15, borderWidth: 1, borderColor: '#e3eaf2', backgroundColor: '#ffffff', marginBottom: 18, overflow: 'hidden' },
  formScrollView: { flex: 1 },
  formScrollContent: { padding: 18, paddingBottom: 24 },
  formHeading: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  formIcon: { width: 37, height: 37, borderRadius: 11, backgroundColor: '#eaf1f8', alignItems: 'center', justifyContent: 'center' },
  formCopy: { flex: 1 },
  formTitle: { color: '#183653', fontSize: 13, fontWeight: '900' },
  formSubtitle: { color: '#8b99a9', fontSize: 10, marginTop: 3 },
  input: { height: 42, borderRadius: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: '#e1e8f0', color: '#314b66', fontSize: 11, backgroundColor: '#fbfcfe', marginBottom: 9 },
  descriptionInput: { height: 76, paddingTop: 11 },
  error: { color: '#b6514c', fontSize: 10, marginTop: -2 },
  formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 5 },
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
  itemCard: { minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12, borderRadius: 13, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e7edf3' },
  itemIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#edf3f9', alignItems: 'center', justifyContent: 'center' },
  itemInfo: { flex: 1, minWidth: 70 },
  titleLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  itemTitle: { color: '#29435e', fontSize: 11, fontWeight: '900', flexShrink: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 12 },
  badgeText: { fontSize: 8, fontWeight: '900' },
  itemEquipment: { color: '#718399', fontSize: 9, marginTop: 5 },
  itemDate: { color: '#9aa6b4', fontSize: 9, marginTop: 4 },
  resolveButton: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, borderRadius: 8, backgroundColor: '#eaf5ef' },
  resolveText: { color: '#287654', fontSize: 9, fontWeight: '900' },
  equipmentPicker: { gap: 7, paddingVertical: 9 },
  nativeActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 10 },
  nativeButton: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#edf3f9' },
  nativeButtonText: { color: '#315f91', fontSize: 9, fontWeight: '900' },
  nativeInfo: { color: '#287654', fontSize: 9, marginBottom: 8 },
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
