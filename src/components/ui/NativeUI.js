import React, { createContext, useContext, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';

const CHMM_LOGO = require('../../../assets/chmm-logo.png');

export const COLORS = {
  primary: '#085447',
  primaryDark: '#064237',
  primaryLight: '#137a6b',
  bg: '#f4f7f6',
  card: '#ffffff',
  text: '#0f172a',
  textMuted: '#64748b',
  border: '#e2e8f0',
  emeraldBg: '#ecfdf5',
  emeraldText: '#065f46',
  emeraldBorder: '#a7f3d0',
  amberBg: '#fffbeb',
  amberText: '#92400e',
  amberBorder: '#fde68a',
  roseBg: '#fff1f2',
  roseText: '#9f1239',
  roseBorder: '#fecdd3',
  skyBg: '#f0f9ff',
  skyText: '#075985',
  skyBorder: '#bae6fd',
  slateBg: '#f8fafc',
};

const PortalOutletContext = createContext(null);

export function PortalOutletProvider({ value, children }) {
  return (
    <PortalOutletContext.Provider value={value}>
      {children}
    </PortalOutletContext.Provider>
  );
}

export function useOutletContext() {
  return useContext(PortalOutletContext);
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Badge({ label, tone = 'emerald', style }) {
  const palette =
    tone === 'rose'
      ? { bg: COLORS.roseBg, text: COLORS.roseText, border: COLORS.roseBorder }
      : tone === 'amber'
      ? { bg: COLORS.amberBg, text: COLORS.amberText, border: COLORS.amberBorder }
      : tone === 'sky'
      ? { bg: COLORS.skyBg, text: COLORS.skyText, border: COLORS.skyBorder }
      : tone === 'slate'
      ? { bg: '#f1f5f9', text: '#475569', border: COLORS.border }
      : { bg: COLORS.emeraldBg, text: COLORS.emeraldText, border: COLORS.emeraldBorder };

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: palette.bg, borderColor: palette.border },
        style,
      ]}
    >
      <Text style={[styles.badgeText, { color: palette.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function KpiCard({ label, value, subtitle, tone = 'default', style }) {
  const valueColor =
    tone === 'emerald'
      ? COLORS.primary
      : tone === 'rose'
      ? '#be123c'
      : tone === 'amber'
      ? '#b45309'
      : COLORS.text;

  return (
    <View style={[styles.kpiCard, style]}>
      <Text style={styles.kpiLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.kpiValue, { color: valueColor }]} numberOfLines={1}>
        {value ?? '—'}
      </Text>
      {subtitle ? (
        <Text style={styles.kpiSub} numberOfLines={2}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

export function SectionHeader({ eyebrow, title, subtitle, rightElement, rightNode }) {
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1 }}>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSub}>{subtitle}</Text> : null}
      </View>
      {rightElement ?? rightNode ?? null}
    </View>
  );
}

export function ActionButton({
  title,
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  style,
  textStyle,
}) {
  const displayTitle = title ?? label ?? '';
  const bg =
    variant === 'danger'
      ? '#dc2626'
      : variant === 'secondary'
      ? '#f1f5f9'
      : variant === 'outline'
      ? '#ffffff'
      : COLORS.primary;
  const fg =
    variant === 'secondary' || variant === 'outline' ? COLORS.text : '#ffffff';
  const borderColor =
    variant === 'outline' ? COLORS.border : variant === 'secondary' ? COLORS.border : bg;

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        styles.btn,
        { backgroundColor: bg, borderColor, opacity: disabled || loading ? 0.55 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <Text style={[styles.btnText, { color: fg }, textStyle]} numberOfLines={1}>
          {displayTitle}
        </Text>
      )}
    </TouchableOpacity>
  );
}

export function ChipBar({ options = [], value, onChange, style }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.chipBar, style]}
    >
      {options.map((opt) => {
        const optVal = typeof opt === 'object' ? opt.value ?? opt.id : opt;
        const optLabel = typeof opt === 'object' ? opt.label ?? opt.name ?? String(optVal) : String(opt);
        const active = String(optVal) === String(value);
        return (
          <TouchableOpacity
            key={String(optVal)}
            onPress={() => onChange && onChange(optVal)}
            style={[styles.chip, active ? styles.chipActive : styles.chipIdle]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>
              {optLabel}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

export function SearchInput({ value, onChangeText, placeholder = 'Search...', style }) {
  return (
    <View style={[styles.searchBox, style]}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94a3b8"
        style={styles.searchInput}
        autoCapitalize="none"
      />
    </View>
  );
}

export function InputField({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry = false,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  multiline = false,
  rightAccessory = null,
  editable = true,
  style,
}) {
  return (
    <View style={[{ marginBottom: 12 }, style]}>
      {label ? <Text style={styles.inputLabel}>{label}</Text> : null}
      <View style={styles.inputWrap}>
        <TextInput
          value={value === null || value === undefined ? '' : String(value)}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#94a3b8"
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          multiline={multiline}
          editable={editable}
          style={[
            styles.input,
            multiline && { minHeight: 84, textAlignVertical: 'top', paddingTop: 10 },
            !editable && { backgroundColor: '#f1f5f9', color: '#64748b' },
          ]}
        />
        {rightAccessory}
      </View>
    </View>
  );
}

export function SelectorField({
  label,
  value,
  options = [],
  onSelect,
  onChange,
  placeholder = 'Select option',
  disabled = false,
  style,
}) {
  const [open, setOpen] = useState(false);
  const handleSelect = onSelect || onChange;

  const normalized = options.map((opt) =>
    typeof opt === 'object' && opt !== null
      ? {
          value: String(opt.value ?? opt.id ?? opt.code ?? ''),
          label: String(opt.label ?? opt.name ?? opt.title ?? opt.value ?? opt.id ?? ''),
          raw: opt,
        }
      : { value: String(opt), label: String(opt), raw: opt }
  );

  const selected = normalized.find((o) => o.value === String(value ?? ''));

  return (
    <View style={[{ marginBottom: 10 }, style]}>
      {label ? <Text style={styles.inputLabel}>{label}</Text> : null}
      <TouchableOpacity
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[styles.selectTrigger, disabled && { opacity: 0.55 }]}
      >
        <Text
          style={[
            styles.selectText,
            !selected && { color: '#94a3b8', fontWeight: '500' },
          ]}
          numberOfLines={1}
        >
          {selected ? selected.label : placeholder}
        </Text>
        <Text style={styles.selectCaret}>▾</Text>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{label || 'Choose Option'}</Text>
              <TouchableOpacity onPress={() => setOpen(false)} style={styles.modalCloseBtn}>
                <Text style={styles.modalCloseText}>Close</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 360 }}>
              {normalized.length === 0 ? (
                <Text style={styles.emptyText}>No options available.</Text>
              ) : (
                normalized.map((item) => {
                  const isActive = item.value === String(value ?? '');
                  return (
                    <TouchableOpacity
                      key={item.value}
                      onPress={() => {
                        setOpen(false);
                        handleSelect && handleSelect(item.value, item.raw);
                      }}
                      style={[
                        styles.modalItem,
                        isActive && { backgroundColor: COLORS.emeraldBg },
                      ]}
                    >
                      <Text
                        style={[
                          styles.modalItemText,
                          isActive && { color: COLORS.primary, fontWeight: '700' },
                        ]}
                      >
                        {item.label}
                      </Text>
                      {isActive ? <Text style={{ color: COLORS.primary, fontWeight: '800' }}>✓</Text> : null}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

export function InfoRow({ label, value }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value !== undefined && value !== null && value !== '' ? String(value) : '—'}</Text>
    </View>
  );
}

export function LoadingState({ message, label }) {
  const text = message ?? label ?? 'Loading...';
  return (
    <View style={styles.centerBox}>
      <ActivityIndicator size="large" color={COLORS.primary} />
      <Text style={styles.centerMsg}>{text}</Text>
    </View>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <View style={styles.errorBanner}>
      <Text style={styles.errorBannerText}>{message}</Text>
      {onRetry ? (
        <TouchableOpacity onPress={onRetry} style={styles.retryBtn}>
          <Text style={styles.retryBtnText}>Retry</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function EmptyState({ title = 'No records found', subtitle }) {
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
      <Text style={{ fontSize: 15, fontWeight: '700', color: COLORS.text }}>{title}</Text>
      {subtitle ? (
        <Text style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 4, textAlign: 'center' }}>
          {subtitle}
        </Text>
      ) : null}
    </Card>
  );
}

export function PortalShell({
  brandSubtitle = 'CHMM College Portal',
  headerTitle = 'Dashboard',
  roleBadge = '',
  userName = '',
  navItems = [],
  activePath = '',
  onNavigate,
  onLogout,
  headerExtra = null,
  drawerFooterExtra = null,
  children,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <SafeAreaView style={styles.shellRoot}>
      <StatusBar style="dark" />

      {/* Top Mobile Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => setDrawerOpen(true)}
          style={styles.menuBtn}
          accessibilityLabel="Open navigation menu"
        >
          <Text style={styles.menuBtnIcon}>☰</Text>
        </TouchableOpacity>

        <View style={styles.topLogoBox}>
          <Image source={CHMM_LOGO} style={styles.topLogoImg} resizeMode="contain" />
        </View>

        <View style={{ flex: 1, marginRight: 10 }}>
          <Text style={styles.topBarTitle} numberOfLines={1}>
            {headerTitle}
          </Text>
          <Text style={styles.topBarSub} numberOfLines={1}>
            {roleBadge ? `${roleBadge}${userName ? ` · ${userName}` : ''}` : brandSubtitle}
          </Text>
        </View>

        <TouchableOpacity onPress={onLogout} style={styles.topLogoutBtn}>
          <Text style={styles.topLogoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      {headerExtra ? <View style={styles.headerExtraWrap}>{headerExtra}</View> : null}

      {/* Active Screen Content */}
      <View style={{ flex: 1 }}>{children}</View>

      {/* Slide-in Drawer Modal */}
      <Modal visible={drawerOpen} transparent animationType="fade" onRequestClose={() => setDrawerOpen(false)}>
        <View style={styles.drawerBackdrop}>
          <View style={styles.drawerPanel}>
            <View style={styles.drawerHeader}>
              <View style={styles.drawerLogoBox}>
                <Image source={CHMM_LOGO} style={styles.drawerLogoImg} resizeMode="contain" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.drawerBrand}>CHMM College</Text>
                <Text style={styles.drawerSub} numberOfLines={1}>
                  {brandSubtitle}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setDrawerOpen(false)} style={styles.drawerClose}>
                <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.drawerScroll} contentContainerStyle={{ paddingBottom: 20 }}>
              {navItems.map((item) => {
                const targetPath = item.path || item.to;
                const isActive = item.exactMatch || item.exact
                  ? activePath === targetPath
                  : activePath === targetPath || activePath.startsWith(`${targetPath}/`);
                return (
                  <TouchableOpacity
                    key={targetPath}
                    onPress={() => {
                      setDrawerOpen(false);
                      onNavigate && onNavigate(targetPath);
                    }}
                    style={[styles.drawerItem, isActive && styles.drawerItemActive]}
                  >
                    <Text
                      style={[styles.drawerItemText, isActive && styles.drawerItemTextActive]}
                      numberOfLines={1}
                    >
                      {item.name || item.label}
                    </Text>
                    {item.badge !== null && item.badge !== undefined && Number(item.badge) > 0 ? (
                      <View style={styles.drawerBadge}>
                        <Text style={styles.drawerBadgeText}>{item.badge}</Text>
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={styles.drawerFooter}>
              {drawerFooterExtra}
              {userName ? (
                <Text style={styles.drawerUser} numberOfLines={1}>
                  Signed in as {userName}
                </Text>
              ) : null}
              <TouchableOpacity
                onPress={() => {
                  setDrawerOpen(false);
                  onLogout && onLogout();
                }}
                style={styles.drawerLogout}
              >
                <Text style={styles.drawerLogoutText}>Sign Out</Text>
              </TouchableOpacity>
            </View>
          </View>
          <Pressable style={{ flex: 1 }} onPress={() => setDrawerOpen(false)} />
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  shellRoot: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  menuBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBtnIcon: {
    fontSize: 18,
    color: COLORS.primary,
    fontWeight: '700',
  },
  topLogoBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 2,
    marginLeft: 8,
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topLogoImg: {
    width: '100%',
    height: '100%',
  },
  topBarTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  topBarSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  topLogoutBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: COLORS.roseBg,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
  },
  topLogoutText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.roseText,
  },
  headerExtraWrap: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  drawerBackdrop: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },
  drawerPanel: {
    width: 280,
    maxWidth: '82%',
    backgroundColor: COLORS.primary,
    height: '100%',
    justifyContent: 'space-between',
  },
  drawerHeader: {
    paddingHorizontal: 16,
    paddingTop: 42,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.12)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  drawerLogoBox: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.95)',
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerLogoImg: {
    width: '100%',
    height: '100%',
  },
  drawerBrand: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  drawerSub: {
    color: '#a7f3d0',
    fontSize: 11,
    marginTop: 2,
  },
  drawerClose: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerScroll: {
    flex: 1,
    padding: 10,
  },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 4,
  },
  drawerItemActive: {
    backgroundColor: COLORS.primaryLight,
  },
  drawerItemText: {
    color: '#d1fae5',
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  drawerItemTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  drawerBadge: {
    backgroundColor: '#fbbf24',
    borderRadius: 99,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginLeft: 8,
  },
  drawerBadgeText: {
    color: '#0f172a',
    fontSize: 10,
    fontWeight: '800',
  },
  drawerFooter: {
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  drawerUser: {
    color: '#d1fae5',
    fontSize: 11,
    marginBottom: 8,
  },
  drawerLogout: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  drawerLogoutText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 12,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 99,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  kpiCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    flex: 1,
    minWidth: '46%',
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: COLORS.textMuted,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '900',
    marginTop: 4,
  },
  kpiSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 3,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 10,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    color: COLORS.primary,
    marginBottom: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  sectionSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  btn: {
    minHeight: 42,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  chipBar: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
  },
  chipIdle: {
    backgroundColor: '#ffffff',
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  chipTextActive: {
    color: '#ffffff',
  },
  searchBox: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  searchInput: {
    height: 42,
    fontSize: 13,
    color: COLORS.text,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 5,
  },
  inputWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  input: {
    minHeight: 44,
    backgroundColor: '#eef3f7',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
    color: COLORS.text,
  },
  selectTrigger: {
    minHeight: 44,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
    flex: 1,
  },
  selectCaret: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginLeft: 8,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 16,
    maxHeight: '75%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
  },
  modalCloseBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  modalCloseText: {
    color: COLORS.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  modalItemText: {
    fontSize: 14,
    color: COLORS.text,
    flex: 1,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    gap: 10,
  },
  infoLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '600',
    flex: 1,
  },
  infoValue: {
    fontSize: 12,
    color: COLORS.text,
    fontWeight: '700',
    flex: 1.3,
    textAlign: 'right',
  },
  centerBox: {
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  centerMsg: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    paddingVertical: 20,
  },
  errorBanner: {
    backgroundColor: COLORS.roseBg,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  errorBannerText: {
    color: COLORS.roseText,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  retryBtn: {
    backgroundColor: '#e11d48',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
});
