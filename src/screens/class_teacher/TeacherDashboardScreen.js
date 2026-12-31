import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, Share, StyleSheet, Text, TouchableOpacity, View, ScrollView } from 'react-native';
import { teacherService } from '../../api/teacherService';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from '../../navigation/RouterContext';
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

export default function TeacherDashboardScreen() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState(null);
  const [joinCodeInfo, setJoinCodeInfo] = useState(null);
  const [regenBusy, setRegenBusy] = useState(false);

  const loadDashboard = useCallback(async (isPull = false) => {
    try {
      if (isPull) setRefreshing(true);
      else setLoading(true);
      setError('');
      const [sumRes, codeRes] = await Promise.all([
        teacherService.getDashboardSummary(),
        teacherService.getClassJoinCode().catch(() => null),
      ]);
      setSummary(sumRes);
      setJoinCodeInfo(codeRes);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load Class Teacher dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleRegenerateCode = async () => {
    try {
      setRegenBusy(true);
      const next = await teacherService.regenerateClassJoinCode({});
      if (next) setJoinCodeInfo(next);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not regenerate join code.');
    } finally {
      setRegenBusy(false);
    }
  };

  if (loading) return <LoadingState label="Loading Class Teacher Dashboard..." />;

  const cls = summary?.class_summary || {};
  const isMba = isMbaPgContext({ user, contextData: cls });
  const isMca = isMcaPgContext({ user, contextData: cls });
  const joinCode = joinCodeInfo?.join_code || joinCodeInfo?.code || cls.join_code || '';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadDashboard(true)} />}
    >
      <SectionHeader
        eyebrow="CLASS ADVISOR PORTAL"
        title={cls.class_name || `${cls.course_code || ''} S${cls.active_semester || ''}`.trim() || 'Class Dashboard'}
        subtitle={`Academic Year ${cls.academic_year || cls.admission_batch || ''}`}
      />

      {error ? <ErrorBanner message={error} onRetry={() => loadDashboard(true)} /> : null}

      <View style={styles.kpiRow}>
        <KpiCard label="Total Students" value={cls.total_students ?? 0} tone="emerald" />
        <KpiCard label="Avg Attendance" value={cls.attendance_pct ? `${Number(cls.attendance_pct).toFixed(1)}%` : '—'} />
        <KpiCard label="Pending Leaves" value={cls.pending_leave_requests ?? 0} tone="amber" />
        <KpiCard label="Semester" value={cls.active_semester ? `Sem ${cls.active_semester}` : '—'} tone="emerald" />
      </View>

      {joinCode ? (
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View>
              <Text style={{ fontSize: 10, fontWeight: '800', color: COLORS.textMuted }}>CLASS JOIN CODE</Text>
              <Text style={{ fontSize: 20, fontWeight: '900', color: COLORS.primary, marginTop: 2 }}>{joinCode}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <ActionButton
                label="Share"
                variant="secondary"
                onPress={() => Share.share({ message: `CHMM Class Join Code: ${joinCode}` })}
              />
              <ActionButton
                label="Reset"
                loading={regenBusy}
                onPress={handleRegenerateCode}
              />
            </View>
          </View>
        </Card>
      ) : null}

      <Card>
        <Text style={styles.cardHeading}>Quick Modules</Text>
        <View style={styles.quickGrid}>
          {[
            { label: 'Mark Attendance', path: '/teacher/attendance' },
            { label: 'Student Registry', path: '/teacher/students' },
            { label: 'Course Registration', path: '/teacher/students/course-registration' },
            { label: 'Marks & Results', path: '/teacher/students/marks' },
            { label: 'Class Timetable', path: '/teacher/timetable' },
            { label: 'Pending Approvals', path: '/teacher/approvals' },
            { label: 'Progress Report', path: '/teacher/progress-report' },
            { label: 'Messages', path: '/teacher/parent-messages' },
            ...(isMba ? [{ label: 'MBA Track Roster', path: '/teacher/mba/track-roster' }] : []),
            ...(!isMba && !isMca ? [{ label: 'Subject Classes', path: '/teacher/my-classes' }] : []),
          ].map((a) => (
            <TouchableOpacity key={a.path} style={styles.quickBtn} onPress={() => navigate(a.path)}>
              <Text style={styles.quickBtnText}>{a.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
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
});
