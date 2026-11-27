import { useEffect, useState } from 'react';
import { router, Slot, type Href, usePathname } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { loadSessionUser } from '@/services/auth/session';

type NavItem = {
  name: string;
  href: Extract<Href, string>;
  label: string;
  shortLabel: string;
  icon: SymbolViewProps['name'];
};

const primaryItems: NavItem[] = [
  { name: 'dashboard', href: '/tabs', label: 'Tableau de bord', shortLabel: 'Accueil', icon: { ios: 'square.grid.2x2.fill', android: 'dashboard', web: 'dashboard' } },
  { name: 'equipments', href: '/tabs/equipments', label: 'Parc informatique', shortLabel: 'Parc', icon: { ios: 'shippingbox.fill', android: 'inventory_2', web: 'inventory_2' } },
  { name: 'interventions', href: '/tabs/interventions', label: 'Interventions', shortLabel: 'Tickets', icon: { ios: 'wrench.and.screwdriver.fill', android: 'build', web: 'build' } },
  { name: 'logistics', href: '/tabs/logistics', label: 'Demandes logistiques', shortLabel: 'Demandes', icon: { ios: 'tray.full.fill', android: 'inventory', web: 'inventory' } },
];

const moreItems: NavItem[] = [
  { name: 'maintenance', href: '/tabs/maintenance', label: 'Maintenances', shortLabel: 'Maintenance', icon: { ios: 'calendar.badge.clock', android: 'event', web: 'event' } },
  { name: 'supervision', href: '/tabs/supervision', label: 'Supervision réseau', shortLabel: 'Réseau', icon: { ios: 'dot.radiowaves.left.and.right', android: 'lan', web: 'lan' } },
  { name: 'profile', href: '/tabs/profile', label: 'Mon profil', shortLabel: 'Profil', icon: { ios: 'person.crop.circle.fill', android: 'account_circle', web: 'account_circle' } },
];
const adminItem: NavItem = {
  name: 'admin',
  href: '/tabs/admin',
  label: 'Administration',
  shortLabel: 'Admin',
  icon: { ios: 'person.3.fill', android: 'admin_panel_settings', web: 'admin_panel_settings' },
};

function isActivePath(pathname: string, href: string) {
  return href === '/tabs' ? pathname === '/tabs' || pathname === '/tabs/' : pathname.startsWith(href);
}

function renderNavigationButton({
  item,
  pathname,
  compact = false,
}: {
  item: NavItem;
  pathname: string;
  compact?: boolean;
}) {
  const active = isActivePath(pathname, item.href);
  return (
    <Pressable
      key={item.name}
      accessibilityRole="button"
      accessibilityLabel={item.label}
      onPress={() => router.push(item.href)}
      style={({ pressed }) => [
        styles.navItem,
        compact && styles.compactNavItem,
        active && styles.activeNavItem,
        pressed && styles.pressedNavItem,
      ]}>
      <SymbolView
        name={item.icon}
        size={compact ? 20 : 19}
        tintColor={active ? '#ffffff' : compact ? '#74849a' : '#a9b8ca'}
      />
      <Text
        numberOfLines={1}
        style={[
          styles.navLabel,
          compact && styles.compactNavLabel,
          active && styles.activeNavLabel,
        ]}>
        {compact ? item.shortLabel : item.label}
      </Text>
      {!compact && active && <View style={styles.activeMarker} />}
    </Pressable>
  );
}

export default function AppTabs() {
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const desktop = width >= 980;
  const [moreOpen, setMoreOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => { loadSessionUser().then((session) => setIsAdmin(session?.role === 'Administrateur')); }, []);
  const activeMoreItem = moreItems.some((item) => isActivePath(pathname, item.href));
  const currentTitle = [...primaryItems, ...moreItems].find((item) => isActivePath(pathname, item.href))?.label ?? 'Espace IT';

  return (
    <View style={styles.shell}>
        <View style={[styles.workspace, desktop && styles.desktopWorkspace]}>
          {!desktop && (
            <View style={styles.mobileHeader}>
              <View style={styles.brandMark}><Text style={styles.brandMarkText}>T</Text></View>
              <View style={styles.mobileBrandCopy}>
                <Text style={styles.mobileBrandName}>TIAFRICA</Text>
                <Text style={styles.mobileBrandCaption}>IT MANAGER</Text>
              </View>
              <View style={styles.mobileHeaderSpacer} />
              <View style={styles.onlineDot} />
              <Text style={styles.onlineText}>Local</Text>
            </View>
          )}
          {desktop && (
            <View style={styles.topbar}>
              <View>
                <Text style={styles.topbarEyebrow}>ESPACE DE TRAVAIL</Text>
                <Text style={styles.topbarTitle}>{currentTitle}</Text>
              </View>
              <View style={styles.userBadge}>
                <View style={styles.userAvatar}><Text style={styles.userAvatarText}>IT</Text></View>
                <View>
                  <Text style={styles.userName}>Équipe informatique</Text>
                  <Text style={styles.userRole}>Session de démonstration</Text>
                </View>
              </View>
            </View>
          )}
          <View style={styles.slot}><Slot /></View>
        </View>
        {desktop ? (
          <View style={styles.sidebar}>
            <View style={styles.sidebarInner}>
                <View style={styles.brand}>
                  <View style={styles.brandMark}><Text style={styles.brandMarkText}>T</Text></View>
                  <View>
                    <Text style={styles.brandName}>TIAFRICA</Text>
                    <Text style={styles.brandCaption}>IT MANAGER</Text>
                  </View>
                </View>
                <Text style={styles.navSectionLabel}>MENU PRINCIPAL</Text>
                {primaryItems.map((item) => renderNavigationButton({ item, pathname }))}
                <View style={styles.navDivider} />
                <Text style={styles.navSectionLabel}>OUTILS</Text>
                {moreItems.slice(0, 2).map((item) => renderNavigationButton({ item, pathname }))}
                {isAdmin && renderNavigationButton({ item: adminItem, pathname })}
                <View style={styles.sidebarFooter}>
                  <View style={styles.footerStatusIcon}><SymbolView name={{ ios: 'checkmark.shield.fill', android: 'verified_user', web: 'verified_user' }} tintColor="#67d3a6" size={18} /></View>
                  <View style={styles.footerCopy}>
                    <Text style={styles.footerTitle}>Espace local</Text>
                    <Text style={styles.footerCaption}>Données sur cet appareil</Text>
                  </View>
                </View>
                {renderNavigationButton({ item: moreItems[2], pathname })}
            </View>
          </View>
        ) : (
          <View style={styles.mobileNav}>
            <View style={styles.mobileNavInner}>
                {moreOpen && (
                  <View style={styles.moreMenu}>
                    <Text style={styles.moreMenuTitle}>Autres espaces</Text>
                    {[...moreItems, ...(isAdmin ? [adminItem] : [])].map((item) => (
                      <Pressable
                        key={item.name}
                        accessibilityRole="button"
                        onPress={() => { setMoreOpen(false); router.push(item.href); }}
                        style={styles.moreMenuItem}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <SymbolView name={item.icon} tintColor="#315f91" size={18} />
                        <Text style={styles.moreMenuItemText}>{item.label}</Text>
                        <SymbolView name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }} tintColor="#9aabba" size={14} />
                      </Pressable>
                    ))}
                  </View>
                )}
                {primaryItems.map((item) => renderNavigationButton({ item, pathname, compact: true }))}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Ouvrir les autres espaces"
                  onPress={() => setMoreOpen((open) => !open)}
                  style={[styles.navItem, styles.compactNavItem, (moreOpen || activeMoreItem) && styles.activeNavItem]}
                  hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
                >
                  <SymbolView
                    name={{ ios: 'ellipsis.circle.fill', android: 'more_horiz', web: 'more_horiz' }}
                    size={20}
                    tintColor={moreOpen || activeMoreItem ? '#ffffff' : '#74849a'}
                  />
                  <Text style={[styles.navLabel, styles.compactNavLabel, (moreOpen || activeMoreItem) && styles.activeNavLabel]}>Plus</Text>
                </Pressable>
            </View>
          </View>
        )}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, flexDirection: 'row', backgroundColor: '#f4f7fb' },
  workspace: { flex: 1, paddingBottom: 78 },
  desktopWorkspace: { marginLeft: 258, paddingBottom: 0 },
  mobileHeader: { height: 62, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#e8edf4' },
  mobileBrandCopy: { marginLeft: 10 },
  mobileBrandName: { color: '#102d4f', fontSize: 14, fontWeight: '900', letterSpacing: 0.6 },
  mobileBrandCaption: { color: '#8492a6', fontSize: 9, fontWeight: '800', letterSpacing: 1.2, marginTop: 1 },
  mobileHeaderSpacer: { flex: 1 },
  onlineDot: { height: 7, width: 7, borderRadius: 4, backgroundColor: '#36b37e', marginRight: 6 },
  onlineText: { color: '#68788e', fontSize: 11, fontWeight: '700' },
  topbar: { height: 76, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 34, backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#e8edf4' },
  topbarEyebrow: { fontSize: 9, fontWeight: '800', letterSpacing: 1.3, color: '#8a97aa' },
  topbarTitle: { fontSize: 16, fontWeight: '800', color: '#183653', marginTop: 3 },
  userBadge: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  userAvatar: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#e8f0fa', alignItems: 'center', justifyContent: 'center' },
  userAvatarText: { color: '#23578a', fontWeight: '900', fontSize: 12 },
  userName: { color: '#243b53', fontWeight: '800', fontSize: 12 },
  userRole: { color: '#8a97aa', fontSize: 10, marginTop: 2 },
  slot: { flex: 1, minHeight: 0 },
  sidebar: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 258, zIndex: 2, backgroundColor: '#102d4f' },
  sidebarInner: { flex: 1, paddingHorizontal: 18, paddingTop: 26, paddingBottom: 18, flexDirection: 'column', backgroundColor: '#102d4f' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 38, paddingHorizontal: 4 },
  brandMark: { width: 37, height: 37, borderRadius: 12, backgroundColor: '#d9a64a', alignItems: 'center', justifyContent: 'center' },
  brandMarkText: { color: '#102d4f', fontSize: 21, fontWeight: '900' },
  brandName: { color: '#ffffff', fontWeight: '900', fontSize: 14, letterSpacing: 0.8 },
  brandCaption: { color: '#9aacc2', fontWeight: '800', fontSize: 9, letterSpacing: 1.5, marginTop: 3 },
  navSectionLabel: { color: '#8195ae', fontWeight: '800', fontSize: 9, letterSpacing: 1.4, marginHorizontal: 10, marginBottom: 10 },
  navItem: { minHeight: 44, borderRadius: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 12, position: 'relative', textDecorationLine: 'none' },
  activeNavItem: { backgroundColor: '#21466c' },
  pressedNavItem: { opacity: 0.78 },
  navLabel: { color: '#c4d0de', fontWeight: '600', fontSize: 12, flex: 1 },
  activeNavLabel: { color: '#ffffff', fontWeight: '800' },
  activeMarker: { position: 'absolute', left: 0, top: 10, bottom: 10, width: 3, borderRadius: 3, backgroundColor: '#e2b55f' },
  navDivider: { height: 1, backgroundColor: '#244362', marginVertical: 16, marginHorizontal: 10 },
  sidebarFooter: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 'auto', marginBottom: 16, backgroundColor: '#17395c', padding: 11, borderRadius: 12 },
  footerStatusIcon: { width: 31, height: 31, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: '#205277' },
  footerCopy: { flex: 1 },
  footerTitle: { color: '#e1e9f2', fontWeight: '800', fontSize: 11 },
  footerCaption: { color: '#9eb0c5', fontSize: 9, marginTop: 3 },
  mobileNav: { position: 'absolute', bottom: 0, left: 0, right: 0, minHeight: 74, zIndex: 2, backgroundColor: '#ffffff', borderTopWidth: 1, borderTopColor: '#e3eaf2', paddingBottom: 8, paddingTop: 5 },
  mobileNavInner: { flex: 1, minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 4, backgroundColor: '#ffffff' },
  compactNavItem: { flex: 1, minHeight: 56, flexDirection: 'column', justifyContent: 'center', gap: 3, borderRadius: 11, paddingHorizontal: 2 },
  compactNavLabel: { color: '#8492a6', flex: 0, fontSize: 9, fontWeight: '700' },
  moreMenu: { position: 'absolute', bottom: 78, right: 12, width: 236, padding: 12, borderRadius: 16, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e4eaf2', shadowColor: '#102d4f', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.14, shadowRadius: 20, elevation: 8, zIndex: 1000 },
  moreMenuTitle: { color: '#7a899d', fontSize: 9, letterSpacing: 1, fontWeight: '900', marginHorizontal: 12, marginBottom: 8, marginTop: 3, textTransform: 'uppercase' },
  moreMenuItem: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, borderRadius: 9 },
  moreMenuItemText: { flex: 1, color: '#29435e', fontSize: 10, fontWeight: '800' },
});
