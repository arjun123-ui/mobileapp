import React, { useCallback, useEffect, useState } from 'react';
import { Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import principalService from '../../api/principalService';
import { useNavigate } from '../../navigation/RouterContext';
import { emitAppEvent } from '../../utils/events';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  LoadingState,
  useOutletContext,
} from '../../components/ui/NativeUI';

const QUICK_ACCESS_ITEMS = [
  {
    key: 'teachers',
    label: 'Teachers',
    path: '/principal/faculty',
    icon: require('../../../assets/icons/qa-teachers.png'),
    bg: '#ECFDF5',
    tint: '#0B5D43',
  },
  {
    key: 'students',
    label: 'Students',
    path: '/principal/students',
    icon: require('../../../assets/icons/qa-students.png'),
    bg: '#F0F9FF',
    tint: '#0369A1',
  },
  {
    key: 'depts',
    label: 'Depts',
    path: '/principal/departments',
    icon: require('../../../assets/icons/qa-depts.png'),
    bg: '#EEF2FF',
    tint: '#4338CA',
  },
  {
    key: 'approvals',
    label: 'Approvals',
    path: '/principal/approvals',
    icon: require('../../../assets/icons/tab-approvals.png'),
    bg: '#FFFBEB',
    tint: '#B45309',
  },
  {
    key: 'leaves',
    label: 'Leaves',
    path: '/principal/leaves',
    icon: require('../../../assets/icons/qa-leaves.png'),
    bg: '#FFF1F2',
    tint: '#BE123C',
  },
  {
    key: 'substitutes',
    label: 'Substitutes',
    path: '/principal/substitutes',
    icon: require('../../../assets/icons/qa-substitutes.png'),
    bg: '#F5F3FF',
    tint: '#6D28D9',
  },
  {
    key: 'timetable',
    label: 'Timetable',
    path: '/principal/timetable',
    icon: require('../../../assets/icons/tab-timetable.png'),
    bg: '#ECFEFF',
    tint: '#0E7490',
  },
  {
    key: 'logbook',
    label: 'Log Book',
    path: '/principal/logbook',
    icon: require('../../../assets/icons/qa-logbook.png'),
    bg: '#F0FDF4',
    tint: '#15803D',
  },
  {
    key: 'late',
    label: 'Late/Move',
    path: '/principal/late-movement',
    icon: require('../../../assets/icons/qa-late.png'),
    bg: '#FFF7ED',
    tint: '#C2410C',
  },
  {
    key: 'reports',
    label: 'Reports',
    path: '/principal/reports',
    icon: require('../../../assets/icons/qa-reports.png'),
    bg: '#ECFDF5',
    tint: '#047857',
  },
  {
    key: 'notices',
    label: 'Notices',
    path: '/principal/notices',
    icon: require('../../../assets/icons/icon-bell.png'),
    bg: '#FEF2F2',
    tint: '#B91C1C',
  },
  {
    key: 'messages',
    label: 'Messages',
    path: '/principal/messages',
    icon: require('../../../assets/icons/qa-messages.png'),
    bg: '#F0F9FF',
    tint: '#0284C7',
  },
];

export default function PrincipalDashboardScreen({
  onNavigate: propOnNavigate,
  approvalBadgeCount,
}) {
  const routerNavigate = useNavigate();
  const outlet = useOutletContext() || {};
  const levelFilter = outlet.levelFilter || 'ALL';
  const academicYear = outlet.academicYear || '2026-27';
  const refreshLayoutBadges = outlet.refreshPrincipalBadges;
  const go = propOnNavigate || outlet.onNavigate || routerNavigate;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const [summary, setSummary] = useState({
    absentStudentsTotal: 0,
    lateComersTotal: 0,
    facultyOnLeaveTotal: 0,
    pendingApprovalsCount: 0,
  });

  const [pendingApprovals, setPendingApprovals] = useState([]);

  const loadDashboardData = useCallback(
    async (isPull = false) => {
      try {
        if (isPull) setRefreshing(true);
        else setLoading(true);
        setError('');

        const params = {
          academic_year: academicYear,
          ...(levelFilter !== 'ALL' ? { academic_level: levelFilter } : {}),
        };

        const [summaryRes, approvalsRes] = await Promise.all([
          principalService.getDashboardSummary(params),
          principalService.getPendingApprovals({ ...params, status: 'pending' }).catch(() => []),
        ]);

        if (summaryRes) {
          setSummary({
            absentStudentsTotal: Number(
              summaryRes.absent_students_today ?? summaryRes.absent_total ?? 0
            ),
            lateComersTotal: Number(summaryRes.late_comers_today ?? summaryRes.late_total ?? 0),
            facultyOnLeaveTotal: Number(
              summaryRes.faculty_on_leave_count ?? summaryRes.faculty_on_leave ?? 0
            ),
            pendingApprovalsCount: Number(
              summaryRes.pending_approvals_count ?? summaryRes.pending_approvals ?? 0
            ),
          });
        }

        const queue = Array.isArray(approvalsRes)
          ? approvalsRes
          : approvalsRes?.results || approvalsRes?.items || [];
        setPendingApprovals(queue);
      } catch (err) {
        setError(err?.response?.data?.detail || err?.message || 'Failed to load dashboard data.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [academicYear, levelFilter]
  );

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleReviewApproval = async (itemId, decision) => {
    if (!itemId || actionLoadingId) return;
    try {
      setActionLoadingId(itemId);
      setError('');
      await principalService.reviewApproval(itemId, decision);
      setPendingApprovals((prev) => prev.filter((row) => row.id !== itemId));
      setSummary((prev) => ({
        ...prev,
        pendingApprovalsCount: Math.max(0, prev.pendingApprovalsCount - 1),
      }));
      emitAppEvent('approvalsUpdated');
      emitAppEvent('pending-approvals-changed');
      if (typeof refreshLayoutBadges === 'function') refreshLayoutBadges();
    } catch (err) {
      setError(err?.response?.data?.detail || `Could not ${decision} request.`);
    } finally {
      setActionLoadingId(null);
    }
  };

  if (loading && !refreshing) {
    return <LoadingState message="Loading principal overview..." />;
  }

  const displayApprovalsCount =
    summary.pendingApprovalsCount ||
    pendingApprovals.length ||
    (typeof approvalBadgeCount === 'number' ? approvalBadgeCount : 0);

  const kpiStrip = [
    {
      key: 'absent',
      label: 'Absent',
      value: summary.absentStudentsTotal,
      path: '/principal/students',
      bg: '#FFF1F2',
      border: '#FECDD3',
      valueColor: '#BE123C',
    },
    {
      key: 'late',
      label: 'Late',
      value: summary.lateComersTotal,
      path: '/principal/late-movement',
      bg: '#FFFBEB',
      border: '#FDE68A',
      valueColor: '#B45309',
    },
    {
      key: 'leave',
      label: 'On Leave',
      value: summary.facultyOnLeaveTotal,
      path: '/principal/leaves',
      bg: '#F0F9FF',
      border: '#BAE6FD',
      valueColor: '#0369A1',
    },
    {
      key: 'approvals',
      label: 'Approvals',
      value: displayApprovalsCount,
      path: '/principal/approvals',
      bg: '#ECFDF5',
      border: '#A7F3D0',
      valueColor: '#065F46',
    },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 28 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => loadDashboardData(true)} />
      }
    >
      {error ? <ErrorBanner message={error} onRetry={() => loadDashboardData()} /> : null}

      {/* 4-Column Tinted KPI Strip */}
      <View style={styles.kpiStrip}>
        {kpiStrip.map((kpi) => (
          <TouchableOpacity
            key={kpi.key}
            activeOpacity={0.78}
            onPress={() => go(kpi.path)}
            style={[styles.kpiTile, { backgroundColor: kpi.bg, borderColor: kpi.border }]}
          >
            <Text style={[styles.kpiNum, { color: kpi.valueColor }]} numberOfLines={1}>
              {kpi.value}
            </Text>
            <Text style={styles.kpiLbl} numberOfLines={1}>
              {kpi.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* 4x3 Quick Access Icon Grid */}
      <Card style={styles.sectionCard}>
        <View style={styles.sectionTop}>
          <Text style={styles.sectionTitle}>Quick Access</Text>
          <Text style={styles.sectionMeta}>
            {levelFilter === 'ALL' ? 'All Streams' : levelFilter} · {academicYear}
          </Text>
        </View>
        <View style={styles.quickGrid}>
          {QUICK_ACCESS_ITEMS.map((item) => {
            const showTileBadge = item.key === 'approvals' && displayApprovalsCount > 0;
            return (
              <TouchableOpacity
                key={item.key}
                activeOpacity={0.75}
                onPress={() => go(item.path)}
                style={styles.quickTile}
              >
                <View style={[styles.quickIconBox, { backgroundColor: item.bg }]}>
                  <Image
                    source={item.icon}
                    style={[styles.quickIconImg, { tintColor: item.tint }]}
                    resizeMode="contain"
                  />
                  {showTileBadge ? (
                    <View style={styles.tileBadge}>
                      <Text style={styles.tileBadgeText}>
                        {displayApprovalsCount > 99 ? '99+' : displayApprovalsCount}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.quickTileLabel} numberOfLines={1}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </Card>

      {/* Needs Action Queue */}
      <Card style={styles.sectionCard}>
        <View style={styles.sectionTop}>
          <Text style={styles.sectionTitle}>Needs Action</Text>
          <Badge
            label={`${pendingApprovals.length} pending`}
            tone={pendingApprovals.length > 0 ? 'amber' : 'emerald'}
          />
        </View>

        {pendingApprovals.length === 0 ? (
          <EmptyState title="All caught up" subtitle="No pending items awaiting Principal action." />
        ) : (
          pendingApprovals.slice(0, 4).map((item, idx) => (
            <View
              key={item.id || idx}
              style={[styles.actionRow, idx === 0 && { borderTopWidth: 0, paddingTop: 4, marginTop: 2 }]}
            >
              <View style={styles.actionHead}>
                <Text style={styles.actionTitle} numberOfLines={1}>
                  {item.title || item.requester_name || item.applicant_name || 'Approval Request'}
                </Text>
                <Badge
                  label={item.category || item.item_type || item.request_type || 'PENDING'}
                  tone="amber"
                />
              </View>
              {item.subtitle || item.department_name || item.reason ? (
                <Text style={styles.actionSub} numberOfLines={2}>
                  {item.subtitle || item.department_name || item.reason}
                </Text>
              ) : null}
              <View style={styles.actionBtns}>
                <View style={{ flex: 1 }}>
                  <ActionButton
                    title="Approve"
                    loading={actionLoadingId === item.id}
                    onPress={() => handleReviewApproval(item.id, 'approve')}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <ActionButton
                    title="Review"
                    variant="outline"
                    disabled={actionLoadingId === item.id}
                    onPress={() => go('/principal/approvals')}
                  />
                </View>
              </View>
            </View>
          ))
        )}

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => go('/principal/approvals')}
          style={styles.viewAllBtn}
        >
          <Text style={styles.viewAllText}>View All Pending Approvals →</Text>
        </TouchableOpacity>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  kpiStrip: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  kpiTile: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiNum: {
    fontSize: 19,
    fontWeight: '900',
  },
  kpiLbl: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    marginTop: 2,
  },
  sectionCard: {
    padding: 14,
  },
  sectionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.text,
  },
  sectionMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  quickTile: {
    width: '23.5%',
    alignItems: 'center',
  },
  quickIconBox: {
    width: 46,
    height: 46,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  quickIconImg: {
    width: 22,
    height: 22,
  },
  tileBadge: {
    position: 'absolute',
    top: -4,
    right: -6,
    minWidth: 17,
    height: 17,
    borderRadius: 99,
    backgroundColor: '#D97706',
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  quickTileLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 5,
    textAlign: 'center',
  },
  actionRow: {
    paddingTop: 10,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  actionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  actionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.text,
    flex: 1,
  },
  actionSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginBottom: 8,
  },
  actionBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  viewAllBtn: {
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.emeraldBg,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
    alignItems: 'center',
  },
  viewAllText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primary,
  },
});
