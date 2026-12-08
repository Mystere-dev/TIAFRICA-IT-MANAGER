import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { getDatabase } from '@/database';
import { PageHeader } from '@/components/ui/page-header';
import { canManageLogisticsRequests, loadSessionUser } from '@/services/auth/session';

type CountRow = { value: number };
type ActivityRow = { name: string | null; description: string | null; status: string; date: string };
type DashboardData = {
  equipments: number;
  operational: number;
  broken: number;
  maintenance: number;
  interventions: number;
  interventionsProgress: number;
  completed: number;
  pendingRequests: number;
  latestIntervention: ActivityRow | null;
  upcomingMaintenance: ActivityRow | null;
};

export default function DashboardScreen() {
  const { width } = useWindowDimensions();
  const [stats, setStats] = useState<DashboardData>({
    equipments: 0, operational: 0, broken: 0, maintenance: 0,
    interventions: 0, interventionsProgress: 0, completed: 0, pendingRequests: 0,
    latestIntervention: null, upcomingMaintenance: null,
  });
  const [refreshing, setRefreshing] = useState(false);
  const [canManageRequests, setCanManageRequests] = useState(false);

  const load = useCallback(() => {
    const db = getDatabase();
    const count = (sql: string) => db.getFirstSync<CountRow>(sql)?.value ?? 0;
    setStats({
      equipments: count('SELECT COUNT(*) AS value FROM equipements'),
      operational: count("SELECT COUNT(*) AS value FROM equipements WHERE statut = 'Opérationnel'"),
      broken: count("SELECT COUNT(*) AS value FROM equipements WHERE statut = 'En panne'"),
      maintenance: count("SELECT COUNT(*) AS value FROM equipements WHERE statut = 'En maintenance'"),
      interventions: count('SELECT COUNT(*) AS value FROM interventions'),
      interventionsProgress: count("SELECT COUNT(*) AS value FROM interventions WHERE statut = 'En cours'"),
      completed: count("SELECT COUNT(*) AS value FROM interventions WHERE statut = 'Terminée'"),
      pendingRequests: count("SELECT COUNT(*) AS value FROM demandes_equipements WHERE statut IN ('Brouillon','Soumise à la logistique','En cours de traitement')"),
      latestIntervention: db.getFirstSync<ActivityRow>(
        `SELECT e.nom AS name, i.description_probleme AS description, i.statut AS status, i.date_intervention AS date
         FROM interventions i LEFT JOIN equipements e ON e.id = i.equipement_id ORDER BY i.date_intervention DESC LIMIT 1`
      ),
      upcomingMaintenance: db.getFirstSync<ActivityRow>(
        `SELECT e.nom AS name, m.commentaire AS description, m.statut AS status, m.date_prevue AS date
         FROM maintenance_planifiee m JOIN equipements e ON e.id = m.equipement_id
         WHERE m.statut = 'À venir' ORDER BY m.date_prevue LIMIT 1`
      ),
    });
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => {
    loadSessionUser().then((session) => setCanManageRequests(canManageLogisticsRequests(session?.role)));
  }, []);

  const cards = [
    { label: 'Équipements', value: stats.equipments, note: 'Dans le parc', icon: { ios: 'shippingbox.fill', android: 'inventory_2', web: 'inventory_2' }, color: '#315f91' },
    { label: 'Opérationnels', value: stats.operational, note: 'Prêts à l’usage', icon: { ios: 'checkmark.circle.fill', android: 'task_alt', web: 'task_alt' }, color: '#218363' },
    { label: 'En panne', value: stats.broken, note: 'À traiter', icon: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }, color: '#c45b55' },
    { label: 'En maintenance', value: stats.maintenance, note: 'Suivi technique', icon: { ios: 'wrench.and.screwdriver.fill', android: 'build', web: 'build' }, color: '#bd8532' },
  ] as const;
  const columns = width >= 1200 ? 4 : 2;

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); setRefreshing(false); }} />}
        contentContainerStyle={[styles.content, {
          maxWidth: width >= 1200 ? 1440 : 900,
          paddingHorizontal: width < 600 ? 16 : 28,
          paddingTop: width < 600 ? 18 : 26,
        }]}>
        <PageHeader
          eyebrow="Vue d’ensemble · Département informatique"
          title="Bonjour, équipe IT"
          subtitle="Suivez l’état du parc et les opérations en cours depuis un seul espace."
          action={<View style={styles.dataBadge}><View style={styles.dataDot} /><Text style={styles.dataBadgeText}>Données locales</Text></View>}
        />
        <View style={[styles.hero, width < 600 && styles.mobileHero]}>
          <View style={[styles.heroCopy, width < 600 && styles.mobileHeroCopy]}>
            <Text style={styles.heroEyebrow}>TIAFRICA · CENTRE DE PILOTAGE</Text>
            <Text style={[styles.heroTitle, width < 600 && styles.mobileHeroTitle]}>Un parc maîtrisé.{'\n'}Un support réactif.</Text>
            <Text style={[styles.heroSubtitle, width < 600 && styles.mobileHeroSubtitle]}>Accédez rapidement aux actions essentielles de votre équipe.</Text>
            <View style={[styles.heroActions, width < 600 && styles.mobileHeroActions]}>
              <Pressable style={[styles.heroButton, width < 600 && styles.mobileHeroButton]} onPress={() => router.push('/tabs/interventions')}>
                <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} tintColor="#102d4f" size={17} />
                <Text style={styles.heroButtonText}>Nouvelle intervention</Text>
              </Pressable>
              <Pressable style={[styles.heroLink, width < 600 && styles.mobileHeroLink]} onPress={() => router.push('/tabs/logistics')}>
                <Text style={styles.heroLinkText}>{canManageRequests ? 'Créer une demande' : 'Voir les demandes'}</Text>
                <SymbolView name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }} tintColor="#e9c779" size={16} />
              </Pressable>
            </View>
          </View>
          {width >= 600 && <View style={styles.heroIllustration}>
            <View style={styles.heroOrbit}><SymbolView name={{ ios: 'desktopcomputer', android: 'devices', web: 'devices' }} tintColor="#d9b263" size={44} /></View>
            <View style={styles.heroFloatingCard}>
              <Text style={styles.heroFloatingValue}>{stats.operational}<Text style={styles.heroFloatingSuffix}> / {stats.equipments}</Text></Text>
              <Text style={styles.heroFloatingLabel}>équipements opérationnels</Text>
            </View>
          </View>}
        </View>

        <View style={styles.sectionHeader}>
          <View><Text style={styles.sectionTitle}>État du parc</Text><Text style={styles.sectionSubtitle}>Indicateurs actualisés depuis votre base locale</Text></View>
          <Pressable style={styles.textAction} onPress={() => router.push('/tabs/equipments')}><Text style={styles.textActionLabel}>Voir le parc</Text><SymbolView name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }} tintColor="#315f91" size={15} /></Pressable>
        </View>
        <View style={styles.statsGrid}>
          {cards.map((card) => (
            <View key={card.label} style={[styles.statCard, { width: `${100 / columns - 1.5}%` }]}>
              <View style={styles.statTop}>
                <View style={[styles.statIcon, { backgroundColor: `${card.color}15` }]}>
                  <SymbolView name={card.icon} tintColor={card.color} size={19} />
                </View>
                <Text style={styles.statNote}>{card.note}</Text>
              </View>
              <Text style={styles.statValue}>{card.value}</Text>
              <Text style={styles.statLabel}>{card.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.lowerGrid}>
          <View style={styles.panel}>
            <View style={styles.panelHeading}>
              <View><Text style={styles.sectionTitle}>Activité récente</Text><Text style={styles.sectionSubtitle}>Dernière intervention enregistrée</Text></View>
              <View style={styles.panelIcon}><SymbolView name={{ ios: 'clock.fill', android: 'schedule', web: 'schedule' }} tintColor="#315f91" size={17} /></View>
            </View>
            {stats.latestIntervention ? (
              <View style={styles.activityRow}>
                <View style={styles.activityMarker} />
                <View style={styles.activityCopy}>
                  <Text style={styles.activityTitle}>{stats.latestIntervention.description || 'Intervention technique'}</Text>
                  <Text style={styles.activitySubtitle}>{stats.latestIntervention.name || 'Équipement non précisé'} · {stats.latestIntervention.status}</Text>
                </View>
                <Text style={styles.activityDate}>{new Date(stats.latestIntervention.date).toLocaleDateString('fr-FR')}</Text>
              </View>
            ) : <Text style={styles.emptyText}>Aucune intervention enregistrée pour le moment.</Text>}
            <View style={styles.panelFooter}>
              <Text style={styles.footerMetric}>{stats.interventions} intervention{stats.interventions === 1 ? '' : 's'} au total</Text>
              <Pressable onPress={() => router.push('/tabs/interventions')}><Text style={styles.textActionLabel}>Ouvrir le suivi →</Text></Pressable>
            </View>
          </View>
          <View style={styles.panel}>
            <View style={styles.panelHeading}>
              <View><Text style={styles.sectionTitle}>À venir</Text><Text style={styles.sectionSubtitle}>Prochaine maintenance planifiée</Text></View>
              <View style={[styles.panelIcon, styles.calendarIcon]}><SymbolView name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} tintColor="#a77a31" size={17} /></View>
            </View>
            {stats.upcomingMaintenance ? (
              <View style={styles.maintenanceRow}>
                <View style={styles.dateTile}>
                  <Text style={styles.dateMonth}>{new Date(stats.upcomingMaintenance.date).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '').toUpperCase()}</Text>
                  <Text style={styles.dateDay}>{new Date(stats.upcomingMaintenance.date).getDate()}</Text>
                </View>
                <View style={styles.activityCopy}>
                  <Text style={styles.activityTitle}>{stats.upcomingMaintenance.name}</Text>
                  <Text style={styles.activitySubtitle}>{stats.upcomingMaintenance.description || 'Maintenance préventive'}</Text>
                </View>
              </View>
            ) : <Text style={styles.emptyText}>Aucune maintenance à venir n’est planifiée.</Text>}
            <View style={styles.panelFooter}>
              <Text style={styles.footerMetric}>{stats.pendingRequests} demande{stats.pendingRequests === 1 ? '' : 's'} en attente</Text>
              <Pressable onPress={() => router.push('/tabs/maintenance')}><Text style={styles.textActionLabel}>Voir le planning →</Text></Pressable>
            </View>
          </View>
        </View>

        <View style={styles.summaryStrip}>
          <View style={styles.summaryItem}>
            <View style={[styles.summaryIcon, { backgroundColor: '#eaf5ef' }]}><SymbolView name={{ ios: 'checkmark.circle.fill', android: 'task_alt', web: 'task_alt' }} tintColor="#218363" size={17} /></View>
            <View><Text style={styles.summaryLabel}>Interventions terminées</Text><Text style={styles.summaryValue}>{stats.completed}</Text></View>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <View style={[styles.summaryIcon, { backgroundColor: '#fff2e4' }]}><SymbolView name={{ ios: 'hourglass', android: 'hourglass_top', web: 'hourglass_top' }} tintColor="#bd8532" size={17} /></View>
            <View><Text style={styles.summaryLabel}>Interventions en cours</Text><Text style={styles.summaryValue}>{stats.interventionsProgress}</Text></View>
          </View>
          <View style={styles.summaryDivider} />
          <Pressable style={styles.summaryItem} onPress={() => router.push('/tabs/supervision')}>
            <View style={[styles.summaryIcon, { backgroundColor: '#edf2fa' }]}><SymbolView name={{ ios: 'dot.radiowaves.left.and.right', android: 'lan', web: 'lan' }} tintColor="#315f91" size={17} /></View>
            <View><Text style={styles.summaryLabel}>Connectivité</Text><Text style={styles.summaryValue}>Lancer un diagnostic</Text></View>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f4f7fb' },
  content: { width: '100%', alignSelf: 'center', paddingHorizontal: 28, paddingTop: 26, paddingBottom: 34 },
  dataBadge: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 11, paddingVertical: 8, backgroundColor: '#ffffff', borderColor: '#e6ecf3', borderWidth: 1, borderRadius: 20 },
  dataDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#26916a' },
  dataBadgeText: { color: '#667991', fontSize: 10, fontWeight: '800' },
  hero: { minHeight: 232, backgroundColor: '#102d4f', borderRadius: 20, paddingHorizontal: 28, paddingVertical: 25, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', overflow: 'hidden', marginBottom: 28 },
  heroCopy: { flex: 1, maxWidth: 560 },
  heroEyebrow: { color: '#b5c5d6', fontSize: 9, letterSpacing: 1.5, fontWeight: '900' },
  heroTitle: { color: '#ffffff', fontSize: 30, lineHeight: 36, fontWeight: '900', marginTop: 11, letterSpacing: -0.5 },
  heroSubtitle: { color: '#c2d0de', fontSize: 12, lineHeight: 19, marginTop: 8, maxWidth: 390 },
  heroActions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 18, marginTop: 20 },
  heroButton: { backgroundColor: '#e4ba65', minHeight: 40, paddingHorizontal: 14, borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  heroButtonText: { color: '#102d4f', fontSize: 11, fontWeight: '900' },
  heroLink: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 40 },
  heroLinkText: { color: '#f2d594', fontSize: 11, fontWeight: '800' },
  heroIllustration: { width: 230, height: 180, alignItems: 'center', justifyContent: 'center', marginLeft: 18 },
  heroOrbit: { width: 132, height: 132, borderRadius: 66, borderWidth: 1, borderColor: '#41617f', backgroundColor: '#183b5e', alignItems: 'center', justifyContent: 'center' },
  heroFloatingCard: { position: 'absolute', right: 0, bottom: 10, backgroundColor: '#ffffff', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, shadowColor: '#001c37', shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 5 },
  heroFloatingValue: { color: '#163958', fontWeight: '900', fontSize: 20 },
  heroFloatingSuffix: { color: '#9aa9b9', fontWeight: '700', fontSize: 12 },
  heroFloatingLabel: { color: '#74869a', fontSize: 9, marginTop: 2 },
  // Styles responsives pour mobile
  mobileHero: { minHeight: 0, flexDirection: 'column', paddingHorizontal: 18, paddingVertical: 20, alignItems: 'stretch' },
  mobileHeroCopy: { maxWidth: '100%' },
  mobileHeroTitle: { fontSize: 24, lineHeight: 30 },
  mobileHeroSubtitle: { fontSize: 11, maxWidth: '100%' },
  mobileHeroActions: { flexDirection: 'column', alignItems: 'stretch', gap: 5, marginTop: 14 },
  mobileHeroButton: { alignSelf: 'stretch', minHeight: 44 },
  mobileHeroLink: { alignSelf: 'flex-start', minHeight: 38 },
  mobileHeroIllustration: { width: '100%', height: 140, marginLeft: 0, marginTop: 20, alignItems: 'center' },
  mobileHeroOrbit: { width: 100, height: 100 },
  mobileHeroFloatingCard: { position: 'relative', bottom: 'auto', right: 'auto', marginTop: 10 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 13 },
  sectionTitle: { color: '#183653', fontSize: 15, fontWeight: '900' },
  sectionSubtitle: { color: '#8492a5', fontSize: 10, marginTop: 4 },
  textAction: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 8 },
  textActionLabel: { color: '#315f91', fontSize: 10, fontWeight: '900' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12, marginBottom: 26 },
  statCard: { minHeight: 132, borderRadius: 15, padding: 16, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e8edf3' },
  statTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  statIcon: { height: 34, width: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  statNote: { color: '#94a1b1', fontSize: 9, fontWeight: '700' },
  statValue: { color: '#183653', fontSize: 29, fontWeight: '900', marginTop: 12 },
  statLabel: { color: '#65778c', fontSize: 11, fontWeight: '700', marginTop: 1 },
  lowerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginBottom: 16 },
  panel: { flex: 1, minWidth: 280, minHeight: 190, borderRadius: 15, padding: 18, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e8edf3' },
  panelHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  panelIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#eaf1fa', alignItems: 'center', justifyContent: 'center' },
  calendarIcon: { backgroundColor: '#fff4df' },
  activityRow: { flexDirection: 'row', alignItems: 'center', gap: 11, marginTop: 20, minHeight: 42 },
  activityMarker: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#3d77ad', borderWidth: 2, borderColor: '#dce9f6' },
  activityCopy: { flex: 1 },
  activityTitle: { color: '#2b4057', fontSize: 11, fontWeight: '800' },
  activitySubtitle: { color: '#8795a7', fontSize: 9, marginTop: 5 },
  activityDate: { color: '#9aa6b5', fontSize: 9, fontWeight: '700' },
  emptyText: { color: '#98a4b3', fontSize: 11, marginTop: 24 },
  panelFooter: { marginTop: 'auto', paddingTop: 14, borderTopWidth: 1, borderTopColor: '#edf1f5', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  footerMetric: { color: '#8a98a8', fontSize: 9, fontWeight: '700' },
  maintenanceRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 17, minHeight: 48 },
  dateTile: { width: 42, height: 48, borderRadius: 9, backgroundColor: '#fff5e3', alignItems: 'center', justifyContent: 'center' },
  dateMonth: { color: '#ab7b2c', fontSize: 8, fontWeight: '900' },
  dateDay: { color: '#75551f', fontSize: 18, fontWeight: '900', marginTop: 1 },
  summaryStrip: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: 15, borderRadius: 15, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e8edf3' },
  summaryItem: { flex: 1, minWidth: 155, flexDirection: 'row', alignItems: 'center', gap: 10 },
  summaryIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  summaryLabel: { color: '#8492a5', fontSize: 9, fontWeight: '700' },
  summaryValue: { color: '#314b66', fontSize: 11, fontWeight: '900', marginTop: 3 },
  summaryDivider: { width: 1, height: 35, backgroundColor: '#edf1f5' },
});
