import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { subjectTeacherService } from '../../api/subjectTeacher';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from '../../navigation/RouterContext';
import { isMbaPgContext } from '../../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../../pages/pg/shared/isMcaPgScope';
import {
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  KpiCard,
  LoadingState,
  SectionHeader,
} from '../../components/ui/NativeUI';

export default function SubjectTeacherDashboardScreen() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [dash, cls] = await Promise.all([
        subjectTeacherService.getDashboardData(),
        subjectTeacherService.getMySubjectClasses().catch(() => []),
      ]);
      setData(dash);
      setClasses(Array.isArray(cls) ? cls : []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load Subject Teacher dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) return <LoadingState label="Loading Subject Teacher Dashboard..." />;

  const kpis = data?.kpis || data?.summary || {};
  const todaySlots = Array.isArray(data?.today_schedule) ? data.today_schedule : [];
  const isMba = isMbaPgContext({ user, contextData: data });
  const isMca = isMcaPgContext({ user, contextData: data });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadDashboard} />}
    >
      <SectionHeader
        eyebrow={isMba ? 'PG MBA FACULTY' : isMca ? 'PG MCA FACULTY' : 'FACULTY PORTAL'}
        title={data?.teacher_name || user?.full_name || 'Subject Teacher'}
        subtitle={data?.department_name || ''}
      />

      {error ? <ErrorBanner message={error} onRetry={loadDashboard} /> : null}

      <View style={styles.kpiRow}>
        <KpiCard label="Assigned Classes" value={kpis.total_classes ?? classes.length} tone="emerald" />
        <KpiCard label="Total Students" value={kpis.total_students ?? 0} />
        <KpiCard label="Today's Periods" value={todaySlots.length} tone="emerald" />
        <KpiCard label="Pending Leaves" value={kpis.pending_leaves ?? 0} tone="amber" />
      </View>

      <Card>
        <Text style={styles.cardHeading}>Quick Access</Text>
        <View style={styles.quickGrid}>
          {[
            { label: 'Mark Attendance', path: '/subject-teacher/attendance' },
            { label: 'My Classes', path: '/subject-teacher/classes' },
            { label: isMba || isMca ? 'CA / ESA Marks' : 'CCA Marks', path: '/subject-teacher/students/internal-marks' },
            { label: 'Assignments', path: '/subject-teacher/students/assignments' },
            { label: 'Model / Term Exam', path: '/subject-teacher/students/term-results' },
            { label: 'Timetable', path: '/subject-teacher/timetable' },
            { label: 'Leave Request', path: '/subject-teacher/leave-request' },
            { label: 'Messages', path: '/subject-teacher/parent-messages' },
          ].map((a) => (
            <TouchableOpacity key={a.path} style={styles.quickBtn} onPress={() => navigate(a.path)}>
              <Text style={styles.quickBtnText}>{a.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </Card>

      <Card>
        <Text style={styles.cardHeading}>Today&apos;s Teaching Schedule ({todaySlots.length})</Text>
        {todaySlots.length === 0 ? (
          <EmptyState title="No periods scheduled today" />
        ) : (
          todaySlots.map((sl, i) => (
            <View key={i} style={styles.rowBox}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.rowTitle}>{sl.subject_name || sl.subject_code}</Text>
                <Badge label={`P${sl.period_number || i + 1}`} tone="emerald" />
              </View>
              <Text style={styles.rowSub}>
                {sl.class_name || sl.batch_name || ''} · {sl.start_time || ''}
              </Text>
            </View>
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
  rowBox: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: COLORS.border },
  rowTitle: { fontSize: 13, fontWeight: '800', color: COLORS.text },
  rowSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
});
