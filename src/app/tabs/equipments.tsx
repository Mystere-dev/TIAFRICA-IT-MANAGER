import { useCallback, useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { getDatabase } from '@/database';
import { PageHeader } from '@/components/ui/page-header';

type Equipment = { id: number; nom: string; code_inventaire: string | null; categorie: string; statut: string; localisation: string | null };
const filters = ['Tous', 'Opérationnel', 'En panne', 'En maintenance', 'En stock'];

function statusColors(status: string) {
  if (status === 'Opérationnel') return { bg: '#e8f5ee', text: '#287654', dot: '#35a276' };
  if (status === 'En panne') return { bg: '#fff0ef', text: '#b6514c', dot: '#cd645d' };
  if (status === 'En maintenance') return { bg: '#fff5e5', text: '#9a6c22', dot: '#c18b37' };
  return { bg: '#edf2f8', text: '#62758a', dot: '#8b9caf' };
}

export default function EquipmentsScreen() {
  const [items, setItems] = useState<Equipment[]>([]);
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Ordinateur portable');
  const [code, setCode] = useState('');
  const [statusFilter, setStatusFilter] = useState('Tous');
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setItems(getDatabase().getAllSync<Equipment>(
      'SELECT id, nom, code_inventaire, categorie, statut, localisation FROM equipements WHERE nom LIKE ? OR COALESCE(code_inventaire, \'\') LIKE ? ORDER BY id DESC',
      [`%${search}%`, `%${search}%`]
    ));
  }, [search]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const visibleItems = useMemo(
    () => statusFilter === 'Tous' ? items : items.filter((item) => item.statut === statusFilter),
    [items, statusFilter]
  );

  function addEquipment() {
    if (!name.trim() || !category.trim()) {
      setError('Le nom et la catégorie de l’équipement sont obligatoires.');
      return;
    }
    try {
      getDatabase().runSync(
        'INSERT INTO equipements (nom, code_inventaire, categorie, statut) VALUES (?, ?, ?, ?)',
        [name.trim(), code.trim() || null, category.trim(), 'En stock']
      );
      setName('');
      setCode('');
      setError('');
      setFormOpen(false);
      load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  function removeEquipment(item: Equipment) {
    const remove = () => {
      getDatabase().runSync('DELETE FROM equipements WHERE id = ?', [item.id]);
      load();
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(`Supprimer « ${item.nom} » du parc ?`)) remove();
      return;
    }
    Alert.alert('Supprimer cet équipement ?', item.nom, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: remove },
    ]);
  }

  function changeStatus(item: Equipment, status: string) {
    try {
      getDatabase().runSync('UPDATE equipements SET statut = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [status, item.id]);
      load();
    } catch (reason) {
      Alert.alert('Modification impossible', reason instanceof Error ? reason.message : String(reason));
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
          eyebrow="Inventaire · Équipements"
          title="Parc informatique"
          subtitle="Consultez et mettez à jour les équipements gérés par l’équipe IT."
          action={
            <Pressable style={styles.primaryButton} onPress={() => setFormOpen((open) => !open)}>
              <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} tintColor="#ffffff" size={17} />
              <Text style={styles.primaryButtonText}>{formOpen ? 'Fermer' : 'Ajouter'}</Text>
            </Pressable>
          }
        />
        <View style={styles.toolbar}>
          <View style={styles.searchBox}>
            <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} tintColor="#8594a7" size={17} />
            <TextInput value={search} onChangeText={setSearch} placeholder="Rechercher par nom ou code inventaire" placeholderTextColor="#a1adbb" style={styles.searchInput} />
            {!!search && <Pressable onPress={() => setSearch('')}><Text style={styles.clearSearch}>Effacer</Text></Pressable>}
          </View>
          <View style={styles.resultCount}><Text style={styles.resultCountText}>{visibleItems.length} équipement{visibleItems.length > 1 ? 's' : ''}</Text></View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {filters.map((filter) => {
            const active = statusFilter === filter;
            return (
              <Pressable key={filter} onPress={() => setStatusFilter(filter)} style={[styles.filterChip, active && styles.activeFilterChip]}>
                {active && <View style={styles.filterDot} />}
                <Text style={[styles.filterText, active && styles.activeFilterText]}>{filter}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {formOpen && (
          <View style={styles.formCard}>
            <View style={styles.formHeading}>
              <View style={styles.formIcon}><SymbolView name={{ ios: 'shippingbox.fill', android: 'inventory_2', web: 'inventory_2' }} tintColor="#315f91" size={19} /></View>
              <View style={styles.formTitleWrap}><Text style={styles.formTitle}>Nouvel équipement</Text><Text style={styles.formSubtitle}>Les champs peuvent être complétés ultérieurement.</Text></View>
            </View>
            <View style={styles.fieldsRow}>
              <TextInput value={name} onChangeText={setName} placeholder="Nom de l’équipement" placeholderTextColor="#a1adbb" style={styles.input} />
              <TextInput value={category} onChangeText={setCategory} placeholder="Catégorie" placeholderTextColor="#a1adbb" style={styles.input} />
              <TextInput value={code} onChangeText={setCode} placeholder="Code inventaire (facultatif)" placeholderTextColor="#a1adbb" style={styles.input} />
            </View>
            {!!error && <Text style={styles.error}>{error}</Text>}
            <View style={styles.formActions}>
              <Pressable style={styles.cancelButton} onPress={() => { setFormOpen(false); setError(''); }}><Text style={styles.cancelButtonText}>Annuler</Text></Pressable>
              <Pressable style={styles.primaryButton} onPress={addEquipment}><Text style={styles.primaryButtonText}>Enregistrer l’équipement</Text></Pressable>
            </View>
          </View>
        )}

        <View style={styles.list}>
          {visibleItems.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}><SymbolView name={{ ios: 'shippingbox', android: 'inventory_2', web: 'inventory_2' }} tintColor="#7f93aa" size={25} /></View>
              <Text style={styles.emptyTitle}>Aucun équipement trouvé</Text>
              <Text style={styles.emptySubtitle}>{search ? 'Essayez un autre terme de recherche.' : 'Ajoutez le premier équipement à votre inventaire.'}</Text>
              {!search && <Pressable style={styles.emptyAction} onPress={() => setFormOpen(true)}><Text style={styles.emptyActionText}>Ajouter un équipement</Text></Pressable>}
            </View>
          ) : visibleItems.map((item) => {
            const color = statusColors(item.statut);
            return (
              <View key={item.id} style={styles.equipmentCard}>
                <View style={styles.equipmentIcon}><SymbolView name={{ ios: 'desktopcomputer', android: 'devices', web: 'devices' }} tintColor="#466f97" size={21} /></View>
                <View style={styles.equipmentInfo}>
                  <Text style={styles.equipmentName}>{item.nom}</Text>
                  <Text style={styles.equipmentMeta}>{item.code_inventaire || 'Code à attribuer'}<Text style={styles.metaDivider}>  ·  </Text>{item.categorie}</Text>
                  <View style={styles.locationRow}>
                    <SymbolView name={{ ios: 'mappin', android: 'location_on', web: 'location_on' }} tintColor="#a0acba" size={13} />
                    <Text style={styles.locationText}>{item.localisation || 'Localisation non définie'}</Text>
                  </View>
                </View>
                <View style={styles.statusControl}>
                  {filters.slice(1).map((status) => {
                    const active = item.statut === status;
                    const statusColor = statusColors(status);
                    return (
                      <Pressable
                        key={status}
                        accessibilityRole="button"
                        accessibilityLabel={`Marquer ${item.nom} : ${status}`}
                        onPress={() => changeStatus(item, status)}
                        style={[styles.statusOption, active && { backgroundColor: statusColor.bg }]}>
                        <View style={[styles.statusDot, { backgroundColor: statusColor.dot }]} />
                      </Pressable>
                    );
                  })}
                  <View style={[styles.statusBadge, { backgroundColor: color.bg }]}>
                    <Text style={[styles.statusText, { color: color.text }]}>{item.statut}</Text>
                  </View>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={`Supprimer ${item.nom}`} onPress={() => removeEquipment(item)} style={styles.moreButton}>
                  <SymbolView name={{ ios: 'trash', android: 'delete_outline', web: 'delete_outline' }} tintColor="#8997a7" size={17} />
                </Pressable>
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
  primaryButton: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 15, borderRadius: 9, backgroundColor: '#245b8f' },
  primaryButtonText: { color: '#ffffff', fontWeight: '900', fontSize: 11 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 13, marginBottom: 12 },
  searchBox: { flex: 1, height: 45, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 9, borderRadius: 10, borderWidth: 1, borderColor: '#e3eaf2', backgroundColor: '#ffffff' },
  searchInput: { flex: 1, minWidth: 50, color: '#29435e', fontSize: 11 },
  clearSearch: { color: '#315f91', fontSize: 10, fontWeight: '800' },
  resultCount: { paddingHorizontal: 11, paddingVertical: 8, borderRadius: 8, backgroundColor: '#eaf0f6' },
  resultCountText: { color: '#647a91', fontSize: 10, fontWeight: '800' },
  filters: { gap: 7, paddingBottom: 16 },
  filterChip: { minHeight: 31, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, borderRadius: 18, borderWidth: 1, borderColor: '#e1e8f0', backgroundColor: '#ffffff' },
  activeFilterChip: { borderColor: '#245b8f', backgroundColor: '#245b8f' },
  filterDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#e4ba65' },
  filterText: { color: '#75869a', fontSize: 9, fontWeight: '800' },
  activeFilterText: { color: '#ffffff' },
  formCard: { padding: 18, borderRadius: 15, borderWidth: 1, borderColor: '#e3eaf2', backgroundColor: '#ffffff', marginBottom: 16 },
  formHeading: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 15 },
  formIcon: { width: 37, height: 37, borderRadius: 11, backgroundColor: '#eaf1f8', alignItems: 'center', justifyContent: 'center' },
  formTitleWrap: { flex: 1 },
  formTitle: { color: '#183653', fontSize: 13, fontWeight: '900' },
  formSubtitle: { color: '#8b99a9', fontSize: 10, marginTop: 3 },
  fieldsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  input: { flexGrow: 1, flexBasis: 185, height: 42, borderRadius: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: '#e1e8f0', color: '#314b66', fontSize: 11, backgroundColor: '#fbfcfe' },
  error: { color: '#b6514c', fontSize: 10, marginTop: 9 },
  formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 14 },
  cancelButton: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 8, backgroundColor: '#f0f3f7' },
  cancelButtonText: { color: '#6f8093', fontSize: 10, fontWeight: '800' },
  list: { gap: 9, paddingBottom: 16 },
  equipmentCard: { minHeight: 80, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 13, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e7edf3' },
  equipmentIcon: { width: 43, height: 43, borderRadius: 12, backgroundColor: '#edf3f9', alignItems: 'center', justifyContent: 'center' },
  equipmentInfo: { flex: 1, minWidth: 100 },
  equipmentName: { color: '#1b3956', fontSize: 12, fontWeight: '900' },
  equipmentMeta: { color: '#74869a', fontSize: 10, marginTop: 5 },
  metaDivider: { color: '#c1cbd5' },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 5 },
  locationText: { color: '#9aa6b4', fontSize: 9 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, paddingVertical: 7, borderRadius: 15 },
  statusControl: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statusOption: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f2f5f8' },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 9, fontWeight: '900' },
  moreButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  emptyState: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 20, borderRadius: 15, borderWidth: 1, borderStyle: 'dashed', borderColor: '#d8e1eb', backgroundColor: '#ffffff' },
  emptyIcon: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#edf3f9' },
  emptyTitle: { color: '#29435e', fontWeight: '900', fontSize: 13, marginTop: 12 },
  emptySubtitle: { color: '#8593a4', fontSize: 10, textAlign: 'center', marginTop: 5 },
  emptyAction: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 8, backgroundColor: '#edf3f9', marginTop: 12 },
  emptyActionText: { color: '#315f91', fontWeight: '900', fontSize: 10 },
});
