import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { getDatabase } from '@/database';
import { PageHeader } from '@/components/ui/page-header';
import { persistMedia } from '@/services/media-storage';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder } from 'expo-audio';
import { WebView } from 'react-native-webview';
import { getPhoneContacts } from '@/services/phone-contacts';
import { canManageLogisticsRequests, loadSessionUser } from '@/services/auth/session';

type MediaAttachment = { id: number; media_type: string; chemin: string; note: string | null };
type Intervention = { id: number; equipement: string | null; equipement_id: number | null; type_intervention: string; statut: string; description_probleme: string | null; diagnostic: string | null; actions_effectuees: string | null; resultat: string | null; latitude: number | null; longitude: number | null; date_intervention: string; medias: MediaAttachment[] };
type MediaPhase = 'before' | 'after';
type MediaKind = 'photo' | 'memo';
const filters = ['Toutes', 'En attente', 'En cours', 'Terminée', 'Non résolue'];

function categoryMediaType(kind: MediaKind, phase: MediaPhase) {
  return `${kind}_${phase}`;
}

function MemoPlayer({ uri }: { uri: string }) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  const duration = Number.isFinite(status.duration) ? Math.round(status.duration) : 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={status.playing ? 'Mettre le mémo en pause' : 'Écouter le mémo vocal'}
      disabled={!status.isLoaded}
      style={[styles.memoPlayer, !status.isLoaded && styles.memoPlayerDisabled]}
      onPress={() => status.playing ? player.pause() : player.play()}>
      <SymbolView name={{ ios: status.playing ? 'pause.fill' : 'play.fill', android: status.playing ? 'pause' : 'play_arrow', web: status.playing ? 'pause' : 'play_arrow' }} tintColor="#315f91" size={17} />
      <Text style={styles.memoPlayerText}>{status.isLoaded ? `${status.playing ? 'Lecture en cours' : 'Écouter le mémo'}${duration ? ` · ${duration} s` : ''}` : 'Chargement du mémo…'}</Text>
    </Pressable>
  );
}

function InterventionMediaSection({
  phase,
  photos,
  memos,
  recording,
  recordingBlocked,
  onTakePhoto,
  onImportPhotos,
  onToggleRecording,
  onPreview,
}: {
  phase: MediaPhase;
  photos: MediaAttachment[];
  memos: MediaAttachment[];
  recording: boolean;
  recordingBlocked: boolean;
  onTakePhoto: (phase: MediaPhase) => void;
  onImportPhotos: (phase: MediaPhase) => void;
  onToggleRecording: (phase: MediaPhase) => void;
  onPreview: (uri: string) => void;
}) {
  const phaseLabel = phase === 'before' ? 'Avant l’intervention' : 'Après l’intervention';

  return (
    <View style={styles.phaseCard}>
      <Text style={styles.phaseTitle}>{phaseLabel}</Text>
      <View style={styles.mediaGroup}>
        <Text style={styles.mediaGroupTitle}>Photos · {photos.length}/2</Text>
        <View style={styles.nativeActions}>
          <Pressable disabled={photos.length >= 2} style={[styles.nativeButton, photos.length >= 2 && styles.nativeButtonDisabled]} onPress={() => onTakePhoto(phase)}>
            <Text style={styles.nativeButtonText}>Prendre une photo</Text>
          </Pressable>
          <Pressable disabled={photos.length >= 2} style={[styles.nativeButton, photos.length >= 2 && styles.nativeButtonDisabled]} onPress={() => onImportPhotos(phase)}>
            <Text style={styles.nativeButtonText}>Importer de la galerie</Text>
          </Pressable>
        </View>
        {!!photos.length && (
          <View style={styles.photoGrid}>
            {photos.map((photo) => (
              <Pressable key={photo.id} accessibilityRole="button" accessibilityLabel="Agrandir la photo" onPress={() => onPreview(photo.chemin)}>
                <Image source={{ uri: photo.chemin }} style={styles.attachmentImage} accessibilityLabel="Photo de l’équipement" />
              </Pressable>
            ))}
          </View>
        )}
      </View>
      <View style={styles.mediaGroup}>
        <Text style={styles.mediaGroupTitle}>Mémos vocaux · {memos.length}/2</Text>
        <View style={styles.attachmentList}>
          {memos.map((memo) => <MemoPlayer key={memo.id} uri={memo.chemin} />)}
        </View>
        <Pressable
          disabled={recordingBlocked || (memos.length >= 2 && !recording)}
          style={[styles.nativeButton, styles.recordButton, (recordingBlocked || (memos.length >= 2 && !recording)) && styles.nativeButtonDisabled]}
          onPress={() => onToggleRecording(phase)}>
          <Text style={styles.nativeButtonText}>{recording ? 'Arrêter le mémo' : 'Enregistrer un mémo'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function badgeColor(status: string) {
  if (status === 'Terminée') return { bg: '#e8f5ee', color: '#287654' };
  if (status === 'En cours') return { bg: '#eaf2fb', color: '#315f91' };
  if (status === 'Non résolue') return { bg: '#fff0ef', color: '#b6514c' };
  return { bg: '#fff4df', color: '#946a24' };
}

export default function InterventionsScreen() {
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
  const [cameraPhase, setCameraPhase] = useState<MediaPhase>('before');
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const audioRecorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, directory: 'document' });
  const [recordingPhase, setRecordingPhase] = useState<MediaPhase | null>(null);
  const [mapUri, setMapUri] = useState('');
  const [previewUri, setPreviewUri] = useState('');
  const [canImportContacts, setCanImportContacts] = useState(false);

  const load = useCallback(() => {
    const interventions = getDatabase().getAllSync<Omit<Intervention, 'medias'>>(
      `SELECT i.id, i.equipement_id, e.nom AS equipement, i.type_intervention, i.statut, i.description_probleme,
              i.diagnostic, i.actions_effectuees, i.resultat, i.latitude, i.longitude, i.date_intervention
       FROM interventions i LEFT JOIN equipements e ON e.id = i.equipement_id ORDER BY i.id DESC`
    );
    const media = getDatabase().getAllSync<MediaAttachment & { entity_id: number }>(
      `SELECT id, entity_id, media_type, chemin, note FROM medias
       WHERE entity_type = 'intervention' ORDER BY id`
    );
    const mediaByIntervention = new Map<number, MediaAttachment[]>();
    for (const attachment of media) {
      const current = mediaByIntervention.get(attachment.entity_id) ?? [];
      current.push(attachment);
      mediaByIntervention.set(attachment.entity_id, current);
    }
    setItems(interventions.map((item) => ({ ...item, medias: mediaByIntervention.get(item.id) ?? [] })));
    setEquipments(getDatabase().getAllSync<{ id: number; nom: string }>('SELECT id, nom FROM equipements ORDER BY nom'));
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => {
    loadSessionUser().then((session) => setCanImportContacts(canManageLogisticsRequests(session?.role)));
  }, []);

  const visibleItems = useMemo(() => filter === 'Toutes' ? items : items.filter((item) => item.statut === filter), [filter, items]);
  const legacyAttachments = editing?.medias.filter((media) => media.media_type === 'photo' || media.media_type === 'memo_vocal') ?? [];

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
    if (recordingPhase) {
      setError('Arrêtez le mémo vocal avant de changer d’intervention.');
      return;
    }
    setEditing(item);
    setMapUri('');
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
    if (recordingPhase) { setError('Arrêtez le mémo vocal avant d’enregistrer l’intervention.'); return; }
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
    if (!canImportContacts) return;
    if (Platform.OS === 'web') { setError('Les contacts téléphoniques sont disponibles sur mobile.'); return; }
    try {
      const contacts = await getPhoneContacts();
      let imported = 0;
      getDatabase().withTransactionSync(() => {
        for (const contact of contacts) {
          if (!contact.name) continue;
          getDatabase().runSync(
            'INSERT OR IGNORE INTO techniciens (nom, telephone, email, role) VALUES (?, ?, ?, ?)',
            [contact.name, contact.phone, contact.email, 'Technicien']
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
    if (row?.latitude == null || row.longitude == null) { setError('Capturez d’abord la position GPS.'); return; }
    const offset = 0.005;
    const bounds = [row.longitude - offset, row.latitude - offset, row.longitude + offset, row.latitude + offset].join(',');
    setMapUri(`https://www.openstreetmap.org/export/embed.html?bbox=${bounds}&layer=mapnik&marker=${row.latitude}%2C${row.longitude}`);
  }

  function getMediaCount(kind: MediaKind, phase: MediaPhase) {
    const type = categoryMediaType(kind, phase);
    return editing?.medias.filter((media) => media.media_type === type).length ?? 0;
  }

  async function openCamera(phase: MediaPhase) {
    if (Platform.OS === 'web') { setError('La caméra est disponible depuis l’application mobile.'); return; }
    if (getMediaCount('photo', phase) >= 2) {
      setError(`Deux photos maximum sont autorisées ${phase === 'before' ? 'avant' : 'après'} l’intervention.`);
      return;
    }
    try {
      if (!cameraPermission?.granted) {
        const permission = await requestCameraPermission();
        if (!permission.granted) { setError('Autorisation caméra refusée.'); return; }
      }
      setCameraPhase(phase);
      setCameraOpen(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  async function importPhotos(phase: MediaPhase) {
    if (!editing) return;
    const remaining = 2 - getMediaCount('photo', phase);
    if (remaining <= 0) {
      setError(`Deux photos maximum sont autorisées ${phase === 'before' ? 'avant' : 'après'} l’intervention.`);
      return;
    }
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: remaining,
        quality: 0.85,
      });
      if (result.canceled) return;
      const assets = result.assets.slice(0, remaining);
      const storedUris = await Promise.all(assets.map((asset) => persistMedia(asset.uri, 'photo')));
      getDatabase().withTransactionSync(() => {
        for (const uri of storedUris) {
          getDatabase().runSync(
            'INSERT INTO medias (entity_type, entity_id, media_type, chemin) VALUES (?, ?, ?, ?)',
            ['intervention', editing.id, categoryMediaType('photo', phase), uri]
          );
        }
      });
      refreshEditingMedia(editing.id);
      load();
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  function refreshEditingMedia(interventionId: number) {
    const medias = getDatabase().getAllSync<MediaAttachment>(
      `SELECT id, media_type, chemin, note FROM medias
       WHERE entity_type = 'intervention' AND entity_id = ? ORDER BY id`,
      [interventionId]
    );
    setEditing((current) => current?.id === interventionId ? { ...current, medias } : current);
  }

  async function takePhoto() {
    if (!cameraRef.current || !editing) return;
    try {
      const photo = await cameraRef.current.takePictureAsync();
      if (!photo) return;
      if (getMediaCount('photo', cameraPhase) >= 2) {
        setError(`Deux photos maximum sont autorisées ${cameraPhase === 'before' ? 'avant' : 'après'} l’intervention.`);
        setCameraOpen(false);
        return;
      }
      const localUri = await persistMedia(photo.uri, 'photo');
      getDatabase().runSync(
        'INSERT INTO medias (entity_type, entity_id, media_type, chemin) VALUES (?, ?, ?, ?)',
        ['intervention', editing.id, categoryMediaType('photo', cameraPhase), localUri]
      );
      refreshEditingMedia(editing.id);
      load();
      setError('');
      setCameraOpen(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  async function toggleRecording(phase: MediaPhase) {
    if (Platform.OS === 'web') { setError('Le microphone est disponible depuis l’application mobile.'); return; }
    try {
      if (recordingPhase) {
        if (recordingPhase !== phase) return;
        const completedPhase = recordingPhase;
        await audioRecorder.stop();
        setRecordingPhase(null);
        const uri = audioRecorder.uri;
        if (uri) {
          const localUri = await persistMedia(uri, 'audio');
          if (editing) getDatabase().runSync(
            'INSERT INTO medias (entity_type, entity_id, media_type, chemin) VALUES (?, ?, ?, ?)',
            ['intervention', editing.id, categoryMediaType('memo', completedPhase), localUri]
          );
          if (editing) {
            refreshEditingMedia(editing.id);
            load();
          }
        }
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        return;
      }
      if (getMediaCount('memo', phase) >= 2) {
        setError(`Deux mémos maximum sont autorisés ${phase === 'before' ? 'avant' : 'après'} l’intervention.`);
        return;
      }
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) { setError('Autorisation microphone refusée.'); return; }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setRecordingPhase(phase);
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
        {editing && (
          <View style={styles.formCard}>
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
                    {canImportContacts && <Pressable style={styles.nativeButton} onPress={importTechnicians}><Text style={styles.nativeButtonText}>Importer des contacts</Text></Pressable>}
                    <Pressable style={styles.nativeButton} onPress={openLocationMap}><Text style={styles.nativeButtonText}>Afficher sur Maps</Text></Pressable>
                  </View>
                  {(['before', 'after'] as const).map((phase) => (
                    <InterventionMediaSection
                      key={phase}
                      phase={phase}
                      photos={editing.medias.filter((media) => media.media_type === categoryMediaType('photo', phase))}
                      memos={editing.medias.filter((media) => media.media_type === categoryMediaType('memo', phase))}
                      recording={recordingPhase === phase}
                      recordingBlocked={!!recordingPhase && recordingPhase !== phase}
                      onTakePhoto={openCamera}
                      onImportPhotos={importPhotos}
                      onToggleRecording={toggleRecording}
                      onPreview={setPreviewUri}
                    />
                  ))}
                  {!!legacyAttachments.length && (
                    <View style={styles.attachments}>
                      <Text style={styles.attachmentsTitle}>Pièces jointes d’anciennes interventions</Text>
                      <View style={styles.attachmentList}>
                        {legacyAttachments.map((media) => media.media_type === 'photo' ? (
                          <View key={media.id} style={styles.photoAttachment}>
                            <Pressable accessibilityRole="button" accessibilityLabel="Agrandir la photo" onPress={() => setPreviewUri(media.chemin)}>
                              <Image source={{ uri: media.chemin }} style={styles.attachmentImage} accessibilityLabel="Photo de l’équipement" />
                            </Pressable>
                            {!!media.note && <Text style={styles.attachmentNote}>{media.note}</Text>}
                          </View>
                        ) : (
                          <MemoPlayer key={media.id} uri={media.chemin} />
                        ))}
                      </View>
                    </View>
                  )}
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.equipmentPicker}>
                    {filters.slice(1).map((status) => (
                      <Pressable key={status} onPress={() => setEditStatus(status)} style={[styles.filterChip, editStatus === status && styles.activeFilterChip]}>
                        <Text style={[styles.filterText, editStatus === status && styles.activeFilterText]}>{status}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                  {!!error && <Text style={styles.error}>{error}</Text>}
                  <View style={styles.formActions}>
                    <Pressable style={styles.cancelButton} onPress={() => {
                      if (recordingPhase) { setError('Arrêtez le mémo vocal avant de fermer cette intervention.'); return; }
                      setEditing(null); setError('');
                    }}><Text style={styles.cancelText}>Annuler</Text></Pressable>
                    <Pressable style={styles.primaryButton} onPress={saveEdit}><Text style={styles.primaryButtonText}>Enregistrer les modifications</Text></Pressable>
                  </View>
                </>
              )}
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
        <View style={styles.list}>
          {visibleItems.length === 0 ? <View style={styles.emptyState}><View style={styles.emptyIcon}><SymbolView name={{ ios: 'checkmark.seal', android: 'task_alt', web: 'task_alt' }} tintColor="#7f93aa" size={24} /></View><Text style={styles.emptyTitle}>Aucune intervention dans cette vue</Text><Text style={styles.emptySubtitle}>Les nouveaux tickets apparaîtront ici.</Text></View> : visibleItems.map((item) => {
            const color = badgeColor(item.statut);
            return (
              <View key={item.id} style={styles.itemCard}>
                <View style={styles.itemIcon}><SymbolView name={{ ios: 'wrench.and.screwdriver.fill', android: 'build', web: 'build' }} tintColor="#47749e" size={19} /></View>
                <View style={styles.itemInfo}>
                  <View style={styles.titleLine}><Text style={styles.itemTitle}>{item.description_probleme || item.type_intervention}</Text><View style={[styles.badge, { backgroundColor: color.bg }]}><Text style={[styles.badgeText, { color: color.color }]}>{item.statut}</Text></View></View>
                  <Text style={styles.itemEquipment}>{item.equipement || 'Équipement à associer'} · {item.type_intervention}</Text>
                  <Text style={styles.itemDate}>{new Date(item.date_intervention).toLocaleDateString()} · Ticket #{String(item.id).padStart(4, '0')}</Text>
                  {!!item.medias.length && <Text style={styles.itemAttachments}>{item.medias.length} pièce(s) jointe(s)</Text>}
                </View>
                {item.statut !== 'Terminée' && <Pressable style={styles.resolveButton} onPress={() => complete(item)}><SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} tintColor="#287654" size={16} /><Text style={styles.resolveText}>Clôturer</Text></Pressable>}
                <Pressable accessibilityRole="button" accessibilityLabel={`Modifier l’intervention ${item.id}`} style={styles.resolveButton} onPress={() => openEdit(item)}>
                  <SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} tintColor="#315f91" size={15} />
                  <Text style={styles.resolveText}>Modifier</Text>
                </Pressable>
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
      <Modal visible={!!previewUri} animationType="fade" presentationStyle="fullScreen" onRequestClose={() => setPreviewUri('')}>
        <SafeAreaView style={styles.previewPage}>
          <View style={styles.previewHeader}>
            <Pressable accessibilityRole="button" accessibilityLabel="Retour à l’intervention" style={styles.previewClose} onPress={() => setPreviewUri('')}>
              <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} tintColor="#ffffff" size={18} />
              <Text style={styles.previewCloseText}>Retour à l’intervention</Text>
            </Pressable>
          </View>
          <View style={styles.previewContent}>
            {!!previewUri && <Image source={{ uri: previewUri }} style={styles.previewImage} resizeMode="contain" />}
          </View>
        </SafeAreaView>
      </Modal>
      <Modal visible={!!mapUri} animationType="slide" onRequestClose={() => setMapUri('')}>
        <SafeAreaView style={styles.mapPage}>
          <View style={styles.mapHeader}>
            <Text style={styles.mapTitle}>Position de l’intervention</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Fermer la carte" style={styles.mapClose} onPress={() => setMapUri('')}>
              <Text style={styles.mapCloseText}>Fermer</Text>
            </Pressable>
          </View>
          {!!mapUri && <WebView source={{ uri: mapUri }} style={styles.map} />}
          <Text style={styles.mapFootnote}>Carte OpenStreetMap · connexion Internet requise</Text>
        </SafeAreaView>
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
  metrics: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, paddingHorizontal: 18, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e7edf3', borderRadius: 13, marginBottom: 17 },
  metricCell: { flex: 1, alignItems: 'center' },
  metricValue: { color: '#183653', fontSize: 19, fontWeight: '900' },
  metricLabel: { color: '#8896a7', fontSize: 9, marginTop: 3 },
  metricDivider: { width: 1, height: 30, backgroundColor: '#e9eef3' },
  formCard: { borderRadius: 15, borderWidth: 1, borderColor: '#e3eaf2', backgroundColor: '#ffffff', marginBottom: 18, padding: 18 },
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
  itemAttachments: { color: '#315f91', fontSize: 9, fontWeight: '800', marginTop: 4 },
  resolveButton: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, borderRadius: 8, backgroundColor: '#eaf5ef' },
  resolveText: { color: '#287654', fontSize: 9, fontWeight: '900' },
  equipmentPicker: { gap: 7, paddingVertical: 9 },
  nativeActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 10 },
  nativeButton: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#edf3f9' },
  nativeButtonText: { color: '#315f91', fontSize: 9, fontWeight: '900' },
  nativeButtonDisabled: { opacity: 0.45 },
  phaseCard: { gap: 10, padding: 13, marginBottom: 10, borderRadius: 11, borderWidth: 1, borderColor: '#e2eaf2', backgroundColor: '#fbfcfe' },
  phaseTitle: { color: '#183653', fontSize: 11, fontWeight: '900' },
  mediaGroup: { gap: 7 },
  mediaGroupTitle: { color: '#526b85', fontSize: 10, fontWeight: '900' },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  recordButton: { alignSelf: 'flex-start' },
  attachments: { padding: 12, marginBottom: 10, borderRadius: 10, backgroundColor: '#f5f8fb', borderWidth: 1, borderColor: '#e5ebf2' },
  attachmentsTitle: { color: '#29435e', fontSize: 10, fontWeight: '900', marginBottom: 9 },
  attachmentList: { gap: 8 },
  photoAttachment: { alignSelf: 'flex-start', maxWidth: '100%' },
  attachmentImage: { width: 180, height: 130, borderRadius: 8, backgroundColor: '#e8eef5' },
  attachmentNote: { color: '#718399', fontSize: 9, marginTop: 4 },
  memoPlayer: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#eaf1f8' },
  memoPlayerDisabled: { opacity: 0.55 },
  memoPlayerText: { color: '#315f91', fontSize: 10, fontWeight: '800' },
  mapPage: { flex: 1, backgroundColor: '#f4f7fb' },
  mapHeader: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  mapTitle: { color: '#183653', fontSize: 14, fontWeight: '900' },
  mapClose: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#eaf1f8' },
  mapCloseText: { color: '#315f91', fontSize: 10, fontWeight: '800' },
  map: { flex: 1 },
  mapFootnote: { padding: 9, textAlign: 'center', color: '#718399', fontSize: 9 },
  cameraPage: { flex: 1, backgroundColor: '#111827' },
  camera: { flex: 1 },
  cameraActions: { height: 110, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', backgroundColor: '#111827' },
  cameraButton: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 14 },
  cameraButtonText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  cameraCapture: { width: 68, height: 68, borderRadius: 34, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  cameraCaptureInner: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#fff' },
  previewPage: { flex: 1, backgroundColor: '#101820' },
  previewHeader: { minHeight: 58, justifyContent: 'center', paddingHorizontal: 12 },
  previewClose: { minHeight: 42, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, paddingHorizontal: 13, borderRadius: 9, backgroundColor: '#263445' },
  previewCloseText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  previewContent: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', padding: 10 },
  previewImage: { flex: 1, width: '100%' },
  emptyState: { alignItems: 'center', paddingVertical: 34, paddingHorizontal: 20, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: '#d8e1eb', backgroundColor: '#ffffff' },
  emptyIcon: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#edf3f9' },
  emptyTitle: { color: '#29435e', fontWeight: '900', fontSize: 12, marginTop: 11 },
  emptySubtitle: { color: '#8593a4', fontSize: 10, textAlign: 'center', marginTop: 5 },
});
