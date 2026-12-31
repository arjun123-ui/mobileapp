import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { hodService } from '../../api/hodService';
import { useAuth } from '../../context/AuthContext';
import { useHodStream, useResolvedReadOnly } from '../../context/HodStreamContext';
import { useNavigate } from '../../navigation/RouterContext';
import { emitAppEvent } from '../../utils/events';
import { isMbaPgContext } from '../../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../../pages/pg/shared/isMcaPgScope';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  KpiCard,
  LoadingState,
  SectionHeader,
} from '../../components/ui/NativeUI';

export default function HodDashboardScreen({
  readOnly = false,
  isPrincipalReadOnly = false,
  onNavigateSection = null,
}) {
  const isReadOnlyMode = useResolvedReadOnly({ readOnly, isPrincipalReadOnly });
  const { user } = useAuth();
  const navigate = useNavigate();
  const {
    departmentName,
    departmentCode,
    academicLevel,
    academicYear,
    isSecondLanguageDept,
    isEnglishDept,
    streamLabel,
    hasAssignedDepartment,
    deptAssignmentChecked,
  } = useHodStream();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState(null);
  const [pendingTeachers, setPendingTeachers] = useState([]);
  const [crossRequests, setCrossRequests] = useState([]);
  const [governance, setGovernance] = useState([]);
  const [busyId, setBusyId] = useState(null);

  const loadDashboard = useCallback(
    async (isPull = false) => {
      if (deptAssignmentChecked && !hasAssignedDepartment) {
        setLoading(false);
        return;
      }
      try {
        if (isPull) setRefreshing(true);
        else setLoading(true);
        setError('');
        const params = {
          ...(academicYear ? { academic_year: academicYear } : {}),
          ...(academicLevel ? { academic_level: academicLevel } : {}),
        };
        const [sumRes, pendRes, crossRes, govRes] = await Promise.all([
          hodService.getDashboardSummary(params),
          hodService.getPendingTeachers(params).catch(() => []),
          hodService.getCrossDeptFacultyRequests(params).catch(() => []),
          hodService.getHodEnabledGovernance(params).catch(() => []),
        ]);
        setSummary(sumRes);
        setPendingTeachers(Array.isArray(pendRes) ? pendRes : []);
        setCrossRequests(Array.isArray(crossRes) ? crossRes : []);
        setGovernance(Array.isArray(govRes) ? govRes : []);
      } catch (err) {
        setError(err?.response?.data?.detail || 'Failed to load HOD dashboard.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [academicLevel, academicYear, deptAssignmentChecked, hasAssignedDepartment]
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleTeacherAction = async (id, approve) => {
    try {
      setBusyId(id);
      if (approve) await hodService.approveTeacher(id);
      else await hodService.rejectTeacher(id, 'Rejected by HOD');
      emitAppEvent('pending-approvals-changed');
      await loadDashboard(true);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  if (deptAssignmentChecked && !hasAssignedDepartment) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg, padding: 16 }}>
        <Card style={{ backgroundColor: COLORS.amberBg, borderColor: COLORS.amberBorder }}>
          <Text style={{ fontSize: 15, fontWeight: '800', color: COLORS.amberText }}>
            Department Assignment Pending
          </Text>
          <Text style={{ fontSize: 12, color: COLORS.amberText, marginTop: 6 }}>
            Your HOD account is approved by the Principal, but no department has been assigned yet.
            Please ask the Principal to assign your department before accessing department data.
          </Text>
        </Card>
      </View>
    );
  }

  if (loading) return <LoadingState label="Loading HOD Dashboard..." />;

  const isMba = isMbaPgContext({
    user,
    contextData: { academic_level: academicLevel, department_code: departmentCode, department_name: departmentName },
  });
  const isMca = isMcaPgContext({
    user,
    contextData: { academic_level: academicLevel, department_code: departmentCode, department_name: departmentName },
  });

  const counts = summary?.counts || {};

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadDashboard(true)} />}
    >
      <SectionHeader
        eyebrow={isMba ? 'PG MBA HOD' : isMca ? 'PG MCA HOD' : isEnglishDept ? `ENGLISH · ${streamLabel}` : 'DEPARTMENT HOD'}
        title={departmentName || 'HOD Console'}
        subtitle={`Code: ${departmentCode || '—'} · Year ${academicYear || '2026-27'}`}
      />

      {error ? <ErrorBanner message={error} onRetry={() => loadDashboard(true)} /> : null}

      <View style={styles.kpiRow}>
        <KpiCard label="Faculty" value={counts.faculty ?? 0} tone="emerald" />
        {!isSecondLanguageDept ? (
          <KpiCard label="Students" value={counts.students ?? 0} />
        ) : null}
        <KpiCard
          label="Pending Approvals"
          value={counts.pending_approvals ?? pendingTeachers.length + crossRequests.length}
          tone="amber"
        />
        <KpiCard label="Active Batches" value={governance.length} tone="emerald" />
      </View>

      <Card>
        <Text style={styles.cardHeading}>Department Actions</Text>
        <View style={styles.quickGrid}>
          {[
            { label: 'College Basket', path: '/hod/college-basket', sec: 'SUBJECTS' },
            { label: 'Department Basket', path: '/hod/course-basket', sec: 'SUBJECTS' },
            { label: 'Subject Allocation', path: '/hod/subject-allocation', sec: 'SUBJECTS' },
            { label: 'Timetable', path: '/hod/timetable', sec: 'TIMETABLE' },
            { label: 'Faculty Hub', path: '/hod/faculty', sec: 'FACULTY' },
            ...(!isSecondLanguageDept ? [{ label: 'Students Hub', path: '/hod/students', sec: 'STUDENTS' }] : []),
            ...(isMba ? [{ label: 'MBA Track Roster', path: '/hod/mba/track-roster', sec: 'STUDENTS' }] : []),
            ...(!isSecondLanguageDept && !isMca
              ? [{ label: 'Inter-Dept Students', path: '/hod/inter-dept-students', sec: 'STUDENTS' }]
              : []),
            { label: 'Pending Approvals', path: '/hod/pending-approvals', sec: 'PENDING_APPROVALS' },
          ].map((a) => (
            <TouchableOpacity
              key={a.path}
              style={styles.quickBtn}
              onPress={() => (onNavigateSection ? onNavigateSection(a.sec) : navigate(a.path))}
            >
              <Text style={styles.quickBtnText}>{a.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </Card>

      <Card>
        <Text style={styles.cardHeading}>Pending Teacher Onboarding ({pendingTeachers.length})</Text>
        {pendingTeachers.length === 0 ? (
          <EmptyState title="No pending teacher requests" />
        ) : (
          pendingTeachers.map((t) => (
            <View key={t.id} style={styles.rowBox}>
              <Text style={styles.rowTitle}>{t.full_name || t.name || t.username}</Text>
              <Text style={styles.rowSub}>{t.email} · {t.employee_id || ''}</Text>
              {!isReadOnlyMode ? (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                  <View style={{ flex: 1 }}>
                    <ActionButton
                      label="Approve"
                      loading={busyId === t.id}
                      onPress={() => handleTeacherAction(t.id, true)}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <ActionButton
                      label="Reject"
                      variant="danger"
                      disabled={busyId === t.id}
                      onPress={() => handleTeacherAction(t.id, false)}
                    />
                  </View>
                </View>
              ) : null}
            </View>
          ))
        )}
      </Card>

      <Card>
        <Text style={styles.cardHeading}>Admin-Enabled Batches ({governance.length})</Text>
        {governance.length === 0 ? (
          <EmptyState title="No batches enabled yet" />
        ) : (
          governance.map((g, i) => (
            <InfoRow
              key={g.id || i}
              label={g.name || g.admission_batch}
              value={
                Array.isArray(g.enabled_semesters)
                  ? `Sem ${g.enabled_semesters.join(', ')}`
                  : 'Enabled'
              }
            />
          ))
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  cardHeading: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginBottom: 8 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickBtn: {
    backgroundColor: COLORS.emeraldBg,
    borderColor: COLORS.emeraldBorder,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  quickBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  rowBox: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: COLORS.border },
  rowTitle: { fontSize: 13, fontWeight: '800', color: COLORS.text },
  rowSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
});
