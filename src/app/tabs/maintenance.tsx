import { useCallback, useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { getDatabase } from '@/database';
import { PageHeader } from '@/components/ui/page-header';
import * as Notifications from 'expo-notifications';

type Maintenance = { id: number; equipement: string; date_prevue: string; type_maintenance: string; statut: string; commentaire: string | null };
const filters = ['Toutes', 'À venir', 'En retard', 'En cours', 'Terminée', 'Annulée'];

function maintenanceColor(status: string) {
  if (status === 'Terminée') return { bg: '#e8f5ee', color: '#287654' };
  if (status === 'Annulée') return { bg: '#edf2f8', color: '#73849a' };
  if (status === 'En retard') return { bg: '#fff0ef', color: '#b6514c' };
  return { bg: '#fff4df', color: '#946a24' };
}

export default function MaintenanceScreen() {
  const [items, setItems] = useState<Maintenance[]>([]);
  const [filter, setFilter] = useState('Toutes');
  const [equipments, setEquipments] = useState<{ id: number; nom: string }[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Maintenance | null>(null);
  const [equipmentId, setEquipmentId] = useState('');
  const [date, setDate] = useState('');
  const [type, setType] = useState('Maintenance préventive');
  const [comment, setComment] = useState('');
  const [status, setStatus] = useState('À venir');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setItems(getDatabase().getAllSync<Maintenance>(
      `SELECT m.id, e.nom AS equipement, m.date_prevue, m.type_maintenance, m.statut, m.commentaire
       FROM maintenance_planifiee m JOIN equipements e ON e.id = m.equipement_id ORDER BY m.date_prevue`
    ));
    setEquipments(getDatabase().getAllSync<{ id: number; nom: string }>('SELECT id, nom FROM equipements ORDER BY nom'));
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const visibleItems = useMemo(() => filter === 'Toutes' ? items : items.filter((item) => item.statut === filter), [filter, items]);
  const upcoming = items.filter((item) => item.statut === 'À venir').length;
  const late = items.filter((item) => item.statut === 'En retard').length;

  function cancel(item: Maintenance) {
    try {
      getDatabase().runSync("UPDATE maintenance_planifiee SET statut = 'Annulée' WHERE id = ?", [item.id]);
      load();
    } catch (reason) {
      Alert.alert('Action impossible', reason instanceof Error ? reason.message : String(reason));
    }
  }

  async function scheduleNotification(plannedDate: Date, equipmentName: string) {
    if (Platform.OS === 'web') return '';
    const settings = await Notifications.requestPermissionsAsync();
    if (!settings.granted) return '';
    const triggerDate = plannedDate.getTime() > Date.now() ? plannedDate : new Date(Date.now() + 60_000);
    return Notifications.scheduleNotificationAsync({
      content: { title: 'Maintenance TIAFRICA', body: `Maintenance prévue : ${equipmentName}`, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(60, Math.round((triggerDate.getTime() - Date.now()) / 1000)), repeats: false },
    });
  }

  async function saveMaintenance() {
    if (!equipmentId || !date.trim()) { setError('Sélectionnez un équipement et une date.'); return; }
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) { setError('Format de date invalide. Utilisez AAAA-MM-JJ HH:mm.'); return; }
    try {
      const db = getDatabase();
      const equipmentName = equipments.find((item) => item.id === Number(equipmentId))?.nom || 'Équipement';
      let notificationId = '';
      if (Platform.OS !== 'web') notificationId = await scheduleNotification(parsed, equipmentName);
      if (editing) {
        db.runSync(
          'UPDATE maintenance_planifiee SET equipement_id = ?, date_prevue = ?, type_maintenance = ?, commentaire = ?, statut = ?, notification_id = ? WHERE id = ?',
          [Number(equipmentId), parsed.toISOString(), type.trim(), comment.trim(), status, notificationId || null, editing.id]
        );
      } else {
        db.runSync(
          'INSERT INTO maintenance_planifiee (equipement_id, date_prevue, type_maintenance, commentaire, statut, notification_id) VALUES (?, ?, ?, ?, ?, ?)',
          [Number(equipmentId), parsed.toISOString(), type.trim(), comment.trim(), status, notificationId || null]
        );
      }
      setEditing(null); setFormOpen(false); setError(''); load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  function openEdit(item: Maintenance) {
    setEditing(item);
    setFormOpen(true);
    setStatus(item.statut);
    setType(item.type_maintenance);
    setComment(item.commentaire || '');
    setDate(new Date(item.date_prevue).toISOString().slice(0, 16).replace('T', ' '));
    const equipment = equipments.find((entry) => entry.nom === item.equipement);
    setEquipmentId(equipment ? String(equipment.id) : '');
  }

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView
        style={styles.pageScroll}
        contentContainerStyle={styles.content}
        persistentScrollbar
        keyboardShouldPersistTaps="handled">
        <PageHeader
          eyebrow="Prévention · Planification"
          title="Maintenances"
          subtitle="Anticipez les opérations préventives et gardez une vue claire sur les échéances."
          action={<Pressable style={styles.addButton} onPress={() => { setEditing(null); setFormOpen((open) => !open); }}><Text style={styles.addButtonText}>{formOpen ? 'Fermer' : 'Planifier'}</Text></Pressable>}
        />
        {formOpen && (
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>{editing ? 'Modifier la maintenance' : 'Nouvelle maintenance'}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statusPicker}>
              {equipments.map((item) => (
                <Pressable key={item.id} onPress={() => setEquipmentId(String(item.id))} style={[styles.filterChip, equipmentId === String(item.id) && styles.activeFilterChip]}>
                  <Text style={[styles.filterText, equipmentId === String(item.id) && styles.activeFilterText]}>{item.nom}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <TextInput value={date} onChangeText={setDate} placeholder="AAAA-MM-JJ HH:mm" style={styles.input} />
            <TextInput value={type} onChangeText={setType} placeholder="Type de maintenance" style={styles.input} />
            <TextInput value={comment} onChangeText={setComment} placeholder="Informations et consignes" style={[styles.input, styles.commentInput]} multiline textAlignVertical="top" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statusPicker}>
              {filters.slice(1).map((item) => (
                <Pressable key={item} onPress={() => setStatus(item)} style={[styles.filterChip, status === item && styles.activeFilterChip]}>
                  <Text style={[styles.filterText, status === item && styles.activeFilterText]}>{item}</Text>
                </Pressable>
              ))}
            </ScrollView>
            {!!error && <Text style={styles.error}>{error}</Text>}
            <View style={styles.formActions}>
              <Pressable style={styles.cancelButton} onPress={() => { setFormOpen(false); setEditing(null); setError(''); }}><Text style={styles.cancelText}>Annuler</Text></Pressable>
              <Pressable style={styles.saveButton} onPress={saveMaintenance}><Text style={styles.saveButtonText}>Enregistrer</Text></Pressable>
            </View>
          </View>
        )}
        <View style={styles.summary}>
          <View style={styles.summaryBlock}>
            <View style={[styles.summaryIcon, { backgroundColor: '#fff4df' }]}><SymbolView name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} tintColor="#a77a31" size={18} /></View>
            <View><Text style={styles.summaryNumber}>{upcoming}</Text><Text style={styles.summaryLabel}>À venir</Text></View>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryBlock}>
            <View style={[styles.summaryIcon, { backgroundColor: late ? '#fff0ef' : '#e8f5ee' }]}><SymbolView name={{ ios: 'clock.badge.exclamationmark', android: 'schedule', web: 'schedule' }} tintColor={late ? '#b6514c' : '#287654'} size={18} /></View>
            <View><Text style={[styles.summaryNumber, late > 0 && styles.lateNumber]}>{late}</Text><Text style={styles.summaryLabel}>En retard</Text></View>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryBlock}>
            <View style={[styles.summaryIcon, { backgroundColor: '#eaf2fb' }]}><SymbolView name={{ ios: 'list.bullet.rectangle', android: 'event_note', web: 'event_note' }} tintColor="#315f91" size={18} /></View>
            <View><Text style={styles.summaryNumber}>{items.length}</Text><Text style={styles.summaryLabel}>Planifiées au total</Text></View>
          </View>
        </View>
        <View style={styles.listHeading}>
          <View><Text style={styles.sectionTitle}>Planning de maintenance</Text><Text style={styles.sectionSubtitle}>Les échéances de vos équipements</Text></View>
          <View style={styles.listIcon}><SymbolView name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} tintColor="#6e8094" size={17} /></View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {filters.map((item) => {
            const active = filter === item;
            return <Pressable key={item} onPress={() => setFilter(item)} style={[styles.filterChip, active && styles.activeFilterChip]}><Text style={[styles.filterText, active && styles.activeFilterText]}>{item}</Text></Pressable>;
          })}
        </ScrollView>
        <View style={styles.list}>
          {visibleItems.length === 0 ? <View style={styles.emptyState}><View style={styles.emptyIcon}><SymbolView name={{ ios: 'calendar.badge.checkmark', android: 'event_available', web: 'event_available' }} tintColor="#7f93aa" size={24} /></View><Text style={styles.emptyTitle}>Aucune maintenance planifiée</Text><Text style={styles.emptySubtitle}>Les prochaines opérations apparaîtront dans ce planning.</Text></View> : visibleItems.map((item) => {
            const status = maintenanceColor(item.statut);
            const date = new Date(item.date_prevue);
            return (
              <View key={item.id} style={styles.maintenanceCard}>
                <View style={styles.dateTile}>
                  <Text style={styles.dateMonth}>{date.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '').toUpperCase()}</Text>
                  <Text style={styles.dateDay}>{date.getDate()}</Text>
                </View>
                <View style={styles.itemInfo}>
                  <View style={styles.titleLine}><Text style={styles.itemTitle}>{item.equipement}</Text><View style={[styles.badge, { backgroundColor: status.bg }]}><Text style={[styles.badgeText, { color: status.color }]}>{item.statut}</Text></View></View>
                  <Text style={styles.itemType}>{item.type_maintenance}</Text>
                  <Text style={styles.itemMeta}>{date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}{item.commentaire ? ` · ${item.commentaire}` : ''}</Text>
                </View>
                {item.statut !== 'Annulée' && item.statut !== 'Terminée' && <Pressable accessibilityRole="button" accessibilityLabel={`Annuler la maintenance de ${item.equipement}`} style={styles.cancelButton} onPress={() => cancel(item)}><SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor="#8694a4" size={16} /></Pressable>}
                <Pressable accessibilityRole="button" accessibilityLabel={`Modifier la maintenance de ${item.equipement}`} style={styles.cancelButton} onPress={() => openEdit(item)}><SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} tintColor="#315f91" size={15} /></Pressable>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f4f7fb' },
  pageScroll: { flex: 1 },
  content: { flexGrow: 1, width: '100%', maxWidth: 1440, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 20, paddingBottom: 110, gap: 8 },
  summary: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, paddingVertical: 13, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e7edf3', borderRadius: 13, marginBottom: 24 },
  summaryBlock: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  summaryIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  summaryNumber: { color: '#183653', fontSize: 17, fontWeight: '900' },
  lateNumber: { color: '#b6514c' },
  summaryLabel: { color: '#8896a7', fontSize: 9, marginTop: 2 },
  summaryDivider: { height: 32, width: 1, backgroundColor: '#e9eef3', marginHorizontal: 8 },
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
  maintenanceCard: { minHeight: 82, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 13, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e7edf3' },
  dateTile: { width: 43, height: 49, borderRadius: 10, backgroundColor: '#fff5e3', alignItems: 'center', justifyContent: 'center' },
  dateMonth: { color: '#ab7b2c', fontSize: 8, fontWeight: '900' },
  dateDay: { color: '#75551f', fontSize: 18, fontWeight: '900', marginTop: 1 },
  itemInfo: { flex: 1, minWidth: 80 },
  titleLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  itemTitle: { color: '#29435e', fontSize: 11, fontWeight: '900' },
  badge: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 12 },
  badgeText: { fontSize: 8, fontWeight: '900' },
  itemType: { color: '#6f8298', fontSize: 9, marginTop: 5 },
  itemMeta: { color: '#9aa6b4', fontSize: 9, marginTop: 4 },
  cancelButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: '#f2f5f8' },
  addButton: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 9, backgroundColor: '#245b8f' },
  addButtonText: { color: '#fff', fontSize: 10, fontWeight: '900' },
  formCard: { padding: 16, marginBottom: 16, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5ebf2' },
  formTitle: { color: '#183653', fontSize: 13, fontWeight: '900' },
  statusPicker: { gap: 7, paddingVertical: 9 },
  input: { height: 42, marginBottom: 8, borderWidth: 1, borderColor: '#e1e8f0', borderRadius: 8, paddingHorizontal: 12, color: '#314b66', backgroundColor: '#fbfcfe', fontSize: 11 },
  commentInput: { height: 72, paddingTop: 11 },
  formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  saveButton: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 8, backgroundColor: '#245b8f' },
  saveButtonText: { color: '#fff', fontSize: 10, fontWeight: '900' },
  cancelText: { color: '#6f8093', fontSize: 10, fontWeight: '800' },
  error: { color: '#b6514c', fontSize: 10, marginBottom: 8 },
  emptyState: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 20, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: '#d8e1eb', backgroundColor: '#ffffff' },
  emptyIcon: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#edf3f9' },
  emptyTitle: { color: '#29435e', fontWeight: '900', fontSize: 12, marginTop: 11 },
  emptySubtitle: { color: '#8593a4', fontSize: 10, textAlign: 'center', marginTop: 5 },
});
