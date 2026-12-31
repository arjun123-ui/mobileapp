import React, { useCallback, useEffect, useState } from 'react';
import {
  Image,
  ImageBackground,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useAuth } from '../context/AuthContext';
import { useLocation, useNavigate } from '../navigation/RouterContext';
import { principalService } from '../api/principalService';
import { hodService } from '../api/hodService';
import { addAppEventListener } from '../utils/events';
import { PortalOutletProvider } from '../components/ui/NativeUI';

const CHMM_LOGO = require('../../assets/chmm-logo.png');
const CHMM_CAMPUS_BG = require('../../assets/chmm-campus.png');

const TAB_ICONS = {
  home: require('../../assets/icons/tab-home.png'),
  timetable: require('../../assets/icons/tab-timetable.png'),
  approvals: require('../../assets/icons/tab-approvals.png'),
  profile: require('../../assets/icons/tab-profile.png'),
};

const HEADER_ICONS = {
  bell: require('../../assets/icons/icon-bell.png'),
  search: require('../../assets/icons/icon-search.png'),
};

const THEME = {
  emerald: '#0B5D43',
  emeraldDark: '#074531',
  emeraldSoft: '#E6F3EE',
  border: '#D5E2DC',
  surface: '#FFFFFF',
  bg: '#F4F7F6',
  text: '#0F241D',
  muted: '#5C7068',
};

const DRAWER_ITEMS = [
  { label: 'Dashboard', path: '/principal/dashboard', aliases: ['/principal'] },
  { label: 'Departments', path: '/principal/departments', aliases: ['/principal/hods'] },
  { label: 'Teachers', path: '/principal/faculty' },
  { label: 'Students', path: '/principal/students' },
  { label: 'Approvals', path: '/principal/approvals' },
  { label: 'Leaves', path: '/principal/leaves' },
  { label: 'Substitutes', path: '/principal/substitutes', aliases: ['/principal/substitutions'] },
  { label: 'Timetable', path: '/principal/timetable' },
  { label: 'Log Book', path: '/principal/logbook', aliases: ['/principal/log-book'] },
  { label: 'Late / Move', path: '/principal/late-movement' },
  { label: 'Reports', path: '/principal/reports', aliases: ['/principal/progress-report'] },
  { label: 'Notices', path: '/principal/notices' },
  { label: 'Messages', path: '/principal/messages' },
  { label: 'Profile', path: '/principal/profile' },
];

const BOTTOM_TABS = [
  { key: 'home', label: 'Home', path: '/principal/dashboard', fallback: 'H' },
  { key: 'timetable', label: 'Timetable', path: '/principal/timetable', fallback: 'T' },
  { key: 'approvals', label: 'Approvals', path: '/principal/approvals', fallback: 'A' },
  { key: 'profile', label: 'Profile', path: '/principal/profile', fallback: 'P' },
];

function extractBadgeCount(data) {
  if (!data) return 0;
  if (typeof data.count === 'number') return data.count;
  if (typeof data.total === 'number') return data.total;
  if (data.counts && typeof data.counts === 'object') {
    return Object.values(data.counts).reduce((acc, val) => acc + (Number(val) || 0), 0);
  }
  const list = Array.isArray(data.results) ? data.results : Array.isArray(data) ? data : [];
  return list.length;
}

function AssetIcon({ source, size = 20, tintColor, fallbackText }) {
  const [failed, setFailed] = useState(false);
  if (failed || !source) {
    return (
      <Text style={{ fontSize: size * 0.72, fontWeight: '800', color: tintColor }}>
        {fallbackText}
      </Text>
    );
  }
  return (
    <Image
      source={source}
      style={{ width: size, height: size, tintColor }}
      resizeMode="contain"
      onError={() => setFailed(true)}
    />
  );
}

export default function PrincipalLayout({
  children,
  activeRoute,
  onNavigate,
  principalName,
  principalRole,
  levelFilter,
  onLevelFilterChange,
  academicYear: propAcademicYear,
  onAcademicYearChange,
  unreadCount,
  approvalBadgeCount,
  onOpenNotifications,
  onOpenSearch,
  onLogout,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [internalLevelFilter, setInternalLevelFilter] = useState('ALL');
  const [internalAcademicYear, setInternalAcademicYear] = useState(propAcademicYear || '2026-27');
  const [academicYearOptions, setAcademicYearOptions] = useState([
    propAcademicYear || '2026-27',
    '2025-26',
    '2024-25',
  ]);
  const [yearModalOpen, setYearModalOpen] = useState(false);
  const [fetchedApprovalCount, setFetchedApprovalCount] = useState(0);
  const [fetchedUnreadCount, setFetchedUnreadCount] = useState(0);
  const [logoFailed, setLogoFailed] = useState(false);

  const resolvedActiveRoute =
    activeRoute ||
    (location?.pathname === '/principal' || !location?.pathname
      ? '/principal/dashboard'
      : location.pathname);

  const resolvedLevelFilter = levelFilter !== undefined ? levelFilter : internalLevelFilter;
  const resolvedAcademicYear =
    propAcademicYear !== undefined && typeof onAcademicYearChange === 'function'
      ? propAcademicYear
      : internalAcademicYear;
  const resolvedApprovalBadge =
    typeof approvalBadgeCount === 'number' ? approvalBadgeCount : fetchedApprovalCount;
  const resolvedUnreadBadge =
    typeof unreadCount === 'number' ? unreadCount : fetchedUnreadCount;

  const resolvedPrincipalName =
    principalName ||
    (user?.first_name
      ? `Dr. ${user.first_name} ${user.last_name || ''}`.trim()
      : user?.full_name || user?.username || 'Principal');
  const resolvedPrincipalRole = principalRole || user?.designation || 'College Principal';

  const fetchBadges = useCallback(async () => {
    if (typeof approvalBadgeCount === 'number' && typeof unreadCount === 'number') {
      return;
    }
    try {
      const [approvalsRes, noticesRes] = await Promise.all([
        typeof approvalBadgeCount === 'number'
          ? Promise.resolve(null)
          : principalService.getPendingApprovals().catch(() => null),
        typeof unreadCount === 'number'
          ? Promise.resolve(null)
          : principalService.getNotices().catch(() => null),
      ]);

      if (approvalsRes !== null) {
        setFetchedApprovalCount(extractBadgeCount(approvalsRes));
      }
      if (noticesRes !== null) {
        const list = Array.isArray(noticesRes?.results)
          ? noticesRes.results
          : Array.isArray(noticesRes)
          ? noticesRes
          : [];
        const unread =
          typeof noticesRes?.unread_count === 'number'
            ? noticesRes.unread_count
            : list.filter((n) => n && n.is_read === false).length;
        setFetchedUnreadCount(unread);
      }
    } catch (err) {
      console.error('Failed to load principal layout badges:', err);
    }
  }, [approvalBadgeCount, unreadCount]);

  useEffect(() => {
    fetchBadges();
  }, [fetchBadges, resolvedActiveRoute]);

  useEffect(() => {
    const unsub1 = addAppEventListener('approvalsUpdated', fetchBadges);
    const unsub2 = addAppEventListener('pending-approvals-changed', fetchBadges);
    return () => {
      unsub1();
      unsub2();
    };
  }, [fetchBadges]);

  const handleNav = useCallback(
    (path) => {
      setDrawerOpen(false);
      if (typeof onNavigate === 'function') {
        onNavigate(path);
      } else {
        navigate(path);
      }
    },
    [onNavigate, navigate]
  );

  const handleLevelChange = useCallback(
    (lvl) => {
      setInternalLevelFilter(lvl);
      if (typeof onLevelFilterChange === 'function') {
        onLevelFilterChange(lvl);
      }
    },
    [onLevelFilterChange]
  );

  const handleNotificationsPress = useCallback(() => {
    if (typeof onOpenNotifications === 'function') {
      onOpenNotifications();
    } else {
      handleNav('/principal/notices');
    }
  }, [onOpenNotifications, handleNav]);

  const handleSearchPress = useCallback(() => {
    if (typeof onOpenSearch === 'function') {
      onOpenSearch();
    } else {
      handleNav('/principal/faculty');
    }
  }, [onOpenSearch, handleNav]);

  const handleLogoutPress = useCallback(() => {
    setDrawerOpen(false);
    if (typeof onLogout === 'function') {
      onLogout();
      return;
    }
    if (logout) logout();
    navigate('/login', { replace: true });
  }, [onLogout, logout, navigate]);

  useEffect(() => {
    let active = true;
    hodService
      .getAcademicYears()
      .then((list) => {
        if (!active || !Array.isArray(list) || list.length === 0) return;
        const names = list
          .filter((y) => y && !y.is_archived)
          .map((y) => String(y.name || y.academic_year_name || '').trim())
          .filter(Boolean);
        if (names.length > 0) {
          const current = list.find((y) => y.is_current && !y.is_archived)?.name;
          setAcademicYearOptions(Array.from(new Set(names)));
          if (current && propAcademicYear === undefined) {
            setInternalAcademicYear(String(current));
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [propAcademicYear]);

  const handleAcademicYearChange = useCallback(
    (nextYear) => {
      const clean = String(nextYear || '').trim();
      if (!clean) return;
      setInternalAcademicYear(clean);
      setYearModalOpen(false);
      if (typeof onAcademicYearChange === 'function') {
        onAcademicYearChange(clean);
      }
    },
    [onAcademicYearChange]
  );

  const renderedChildren = React.isValidElement(children)
    ? React.cloneElement(children, {
        activeRoute: resolvedActiveRoute,
        onNavigate: handleNav,
        levelFilter: resolvedLevelFilter,
        onLevelFilterChange: handleLevelChange,
        academicYear: resolvedAcademicYear,
        onAcademicYearChange: handleAcademicYearChange,
        approvalBadgeCount: resolvedApprovalBadge,
        unreadCount: resolvedUnreadBadge,
        badge: resolvedApprovalBadge,
      })
    : children;

  const isPathActive = (itemPath, aliases = []) => {
    if (resolvedActiveRoute === itemPath || aliases.includes(resolvedActiveRoute)) {
      return true;
    }
    return (
      resolvedActiveRoute.startsWith(`${itemPath}/`) ||
      aliases.some((a) => resolvedActiveRoute.startsWith(`${a}/`))
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <ImageBackground
        source={CHMM_CAMPUS_BG}
        resizeMode="cover"
        imageStyle={styles.headerBgImage}
        style={styles.header}
      >
        <View style={styles.headerTopRow}>
          <View style={styles.headerLeft}>
            <TouchableOpacity
              onPress={() => setDrawerOpen(true)}
              style={styles.iconBtn}
              accessibilityLabel="Open navigation drawer"
            >
              <Text style={styles.hamburger}>☰</Text>
            </TouchableOpacity>

            <View style={styles.logoCircle}>
              {logoFailed ? (
                <Text style={styles.logoText}>CH</Text>
              ) : (
                <Image
                  source={CHMM_LOGO}
                  style={styles.logoImg}
                  resizeMode="contain"
                  onError={() => setLogoFailed(true)}
                />
              )}
            </View>

            <View style={{ flex: 1 }}>
              <View style={styles.brandRow}>
                <Text style={styles.brandTitle} numberOfLines={1}>
                  CHMM Connect
                </Text>
                <View style={styles.portalPill}>
                  <Text style={styles.portalPillText}>Principal Portal</Text>
                </View>
              </View>
              <Text style={styles.userSub} numberOfLines={1}>
                {resolvedPrincipalName} · {resolvedPrincipalRole}
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={handleNotificationsPress}
              style={styles.circleBtn}
              accessibilityLabel="Open notices"
            >
              <AssetIcon source={HEADER_ICONS.bell} size={16} tintColor="#FFFFFF" fallbackText="!" />
              {resolvedUnreadBadge > 0 ? (
                <View style={styles.dotBadge}>
                  <Text style={styles.dotBadgeText}>
                    {resolvedUnreadBadge > 99 ? '99+' : resolvedUnreadBadge}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleSearchPress}
              style={styles.circleBtn}
              accessibilityLabel="Search faculty"
            >
              <AssetIcon source={HEADER_ICONS.search} size={16} tintColor="#FFFFFF" fallbackText="Q" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.filterRow}>
          {['ALL', 'UG', 'PG'].map((lvl) => {
            const active = resolvedLevelFilter === lvl;
            return (
              <TouchableOpacity
                key={lvl}
                onPress={() => handleLevelChange(lvl)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {lvl === 'ALL' ? 'All' : lvl}
                </Text>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity
            onPress={() => setYearModalOpen(true)}
            style={styles.yearChip}
            accessibilityLabel="Select academic year"
          >
            <Text style={styles.yearChipText}>{resolvedAcademicYear} ▾</Text>
          </TouchableOpacity>
        </View>
      </ImageBackground>

      <View style={styles.body}>
        <PortalOutletProvider
          value={{
            activeRoute: resolvedActiveRoute,
            onNavigate: handleNav,
            levelFilter: resolvedLevelFilter,
            onLevelFilterChange: handleLevelChange,
            academicYear: resolvedAcademicYear,
            onAcademicYearChange: handleAcademicYearChange,
            academicYearOptions,
            approvalBadgeCount: resolvedApprovalBadge,
            unreadCount: resolvedUnreadBadge,
            badge: resolvedApprovalBadge,
            refreshPrincipalBadges: fetchBadges,
          }}
        >
          {renderedChildren}
        </PortalOutletProvider>
      </View>

      <View style={styles.bottomBar}>
        {BOTTOM_TABS.map((tab) => {
          const isActive = isPathActive(tab.path);
          const showBadge = tab.key === 'approvals' && resolvedApprovalBadge > 0;
          const tintColor = isActive ? THEME.emerald : THEME.muted;
          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() => handleNav(tab.path)}
              style={styles.bottomItem}
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: isActive }}
            >
              <View style={styles.bottomIconBadgeWrap}>
                <AssetIcon
                  source={TAB_ICONS[tab.key]}
                  size={20}
                  tintColor={tintColor}
                  fallbackText={tab.fallback}
                />
                {showBadge ? (
                  <View style={styles.tabBadge}>
                    <Text style={styles.tabBadgeText}>
                      {resolvedApprovalBadge > 99 ? '99+' : resolvedApprovalBadge}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text style={[styles.bottomLabel, isActive && styles.bottomLabelActive]} numberOfLines={1}>
                {tab.label}
              </Text>
              <View style={[styles.activeIndicator, !isActive && styles.inactiveIndicator]} />
            </TouchableOpacity>
          );
        })}
      </View>

      <Modal
        visible={drawerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDrawerOpen(false)}
      >
        <View style={styles.drawerBackdrop}>
          <View style={styles.drawerPanel}>
            <View style={styles.drawerBrandRow}>
              <View style={styles.drawerLogoBox}>
                {logoFailed ? (
                  <Text style={styles.logoText}>CH</Text>
                ) : (
                  <Image source={CHMM_LOGO} style={styles.logoImg} resizeMode="contain" />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.drawerTitle}>CHMM Connect</Text>
                <Text style={styles.drawerSub}>Principal Navigation</Text>
              </View>
            </View>

            <ScrollView style={{ marginTop: 12, flex: 1 }} showsVerticalScrollIndicator={false}>
              {DRAWER_ITEMS.map((item) => {
                const selected = isPathActive(item.path, item.aliases);
                const showDrawerBadge = item.path === '/principal/approvals' && resolvedApprovalBadge > 0;
                return (
                  <TouchableOpacity
                    key={item.path}
                    onPress={() => handleNav(item.path)}
                    style={[styles.drawerRow, selected && styles.drawerRowActive]}
                  >
                    <Text style={[styles.drawerText, selected && styles.drawerTextActive]}>
                      {item.label}
                    </Text>
                    {showDrawerBadge ? (
                      <View style={styles.tabBadge}>
                        <Text style={styles.tabBadgeText}>{resolvedApprovalBadge}</Text>
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity onPress={handleLogoutPress} style={styles.logoutBtn}>
              <Text style={styles.logoutText}>Logout</Text>
            </TouchableOpacity>
          </View>
          <Pressable style={styles.drawerDismissArea} onPress={() => setDrawerOpen(false)} />
        </View>
      </Modal>

      <Modal
        visible={yearModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setYearModalOpen(false)}
      >
        <Pressable style={styles.yearModalBackdrop} onPress={() => setYearModalOpen(false)}>
          <Pressable style={styles.yearModalSheet} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.yearModalTitle}>Select Academic Year</Text>
            {academicYearOptions.map((yr) => {
              const selected = yr === resolvedAcademicYear;
              return (
                <TouchableOpacity
                  key={yr}
                  onPress={() => handleAcademicYearChange(yr)}
                  style={[styles.yearModalOption, selected && styles.yearModalOptionActive]}
                >
                  <Text
                    style={[
                      styles.yearModalOptionText,
                      selected && styles.yearModalOptionTextActive,
                    ]}
                  >
                    {yr}
                  </Text>
                  {selected ? (
                    <Text style={{ color: THEME.emerald, fontWeight: '800' }}>✓</Text>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: THEME.emerald },
  header: {
    backgroundColor: THEME.emerald,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    overflow: 'hidden',
  },
  headerBgImage: { opacity: 0.14 },
  headerTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  iconBtn: { padding: 6 },
  hamburger: { color: '#FFFFFF', fontSize: 20, fontWeight: '700' },
  logoCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    padding: 3,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImg: { width: '100%', height: '100%' },
  logoText: { color: THEME.emerald, fontWeight: '800', fontSize: 13 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  brandTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  portalPill: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  portalPillText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  userSub: { color: '#D6ECE4', fontSize: 11, marginTop: 1 },
  headerActions: { flexDirection: 'row', gap: 8 },
  circleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: THEME.emeraldDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  dotBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  filterChipActive: { backgroundColor: '#FFFFFF' },
  filterChipText: { color: '#E6F3EE', fontSize: 12, fontWeight: '700' },
  filterChipTextActive: { color: THEME.emerald },
  yearChip: {
    marginLeft: 'auto',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  yearChipText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  body: { flex: 1, backgroundColor: THEME.bg },
  bottomBar: {
    flexDirection: 'row',
    backgroundColor: THEME.surface,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    paddingTop: 8,
    paddingBottom: 6,
    paddingHorizontal: 6,
  },
  bottomItem: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 2 },
  bottomIconBadgeWrap: {
    position: 'relative',
    minWidth: 28,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomLabel: { fontSize: 11, fontWeight: '700', color: THEME.muted, marginTop: 2 },
  bottomLabelActive: { color: THEME.emerald },
  tabBadge: {
    position: 'absolute',
    top: -4,
    right: -12,
    backgroundColor: '#D97706',
    borderRadius: 999,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  activeIndicator: {
    width: 24,
    height: 3,
    borderRadius: 2,
    backgroundColor: THEME.emerald,
    marginTop: 4,
  },
  inactiveIndicator: {
    backgroundColor: 'transparent',
  },
  drawerBackdrop: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.45)' },
  drawerPanel: {
    width: 270,
    backgroundColor: THEME.surface,
    paddingTop: 28,
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  drawerBrandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  drawerLogoBox: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: THEME.emeraldSoft,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerTitle: { fontSize: 18, fontWeight: '800', color: THEME.emerald },
  drawerSub: { fontSize: 12, color: THEME.muted, marginTop: 1 },
  drawerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  drawerRowActive: { backgroundColor: THEME.emeraldSoft },
  drawerText: { fontSize: 14, fontWeight: '600', color: THEME.text },
  drawerTextActive: { color: THEME.emerald, fontWeight: '800' },
  logoutBtn: {
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
  },
  logoutText: { color: '#991B1B', fontWeight: '800', fontSize: 14 },
  drawerDismissArea: { flex: 1 },
  yearModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  yearModalSheet: {
    backgroundColor: THEME.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  yearModalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.text,
    marginBottom: 10,
  },
  yearModalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  yearModalOptionActive: {
    backgroundColor: THEME.emeraldSoft,
  },
  yearModalOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: THEME.text,
  },
  yearModalOptionTextActive: {
    color: THEME.emerald,
    fontWeight: '800',
  },
});
