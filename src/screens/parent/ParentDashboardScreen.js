import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { parentService } from '../../api/parentService';
import { useNavigate } from '../../navigation/RouterContext';
import {
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  KpiCard,
  LoadingState,
  SectionHeader,
  useOutletContext,
} from '../../components/ui/NativeUI';

export default function ParentDashboardScreen() {
  const { activeChild, academicYear } = useOutletContext() || {};
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    if (!activeChild?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      const res = await parentService.getDashboard({
        student_id: activeChild.id,
        ...(academicYear ? { academic_year: academicYear } : {}),
      });
      setData(res);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load Parent Dashboard.');
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id, academicYear]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) return <LoadingState label="Loading ward summary..." />;

  const kpis = data?.kpis || data?.summary || {};
  const todaySlots = Array.isArray(data?.today_timetable) ? data.today_timetable : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadDashboard} />}
    >
      <SectionHeader
        eyebrow="PARENT OVERSIGHT"
        title={activeChild?.name || 'Parent Dashboard'}
        subtitle={`${activeChild?.class_label || ''} · ${academicYear || ''}`}
      />
      {error ? <ErrorBanner message={error} onRetry={loadDashboard} /> : null}

      <View style={styles.kpiRow}>
        <KpiCard label="Attendance" value={kpis.attendance_percentage != null ? `${Number(kpis.attendance_percentage).toFixed(1)}%` : '—'} tone="emerald" />
        <KpiCard label="Enrolled Courses" value={kpis.courses_count ?? 0} />
        <KpiCard label="SGPA / Avg" value={kpis.latest_sgpa ?? kpis.cgpa ?? '—'} tone="emerald" />
        <KpiCard label="Unread Notices" value={kpis.unread_notices ?? 0} tone="amber" />
      </View>

      <Card>
        <Text style={styles.h}>Quick Access</Text>
        <View style={styles.grid}>
          {[
            { label: 'Attendance & Leaves', path: '/parent/attendance' },
            { label: 'Marks & Results', path: '/parent/marks-results' },
            { label: 'Course & Subjects', path: '/parent/courses' },
            { label: 'Timetable', path: '/parent/timetable' },
            { label: 'Messages', path: '/parent/communication' },
            { label: 'Reports & PDF', path: '/parent/reports' },
            { label: 'Announcements', path: '/parent/announcements' },
            { label: 'Student Profile', path: '/parent/student-profile' },
          ].map((a) => (
            <TouchableOpacity key={a.path} style={styles.btn} onPress={() => navigate(a.path)}>
              <Text style={styles.btnText}>{a.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </Card>

      <Card>
        <Text style={styles.h}>Today&apos;s Classes ({todaySlots.length})</Text>
        {todaySlots.length === 0 ? (
          <EmptyState title="No classes today" />
        ) : (
          todaySlots.map((sl, i) => (
            <View key={i} style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: COLORS.border }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.text }}>{sl.subject_name}</Text>
                <Badge label={`P${sl.period_number || i + 1}`} tone="emerald" />
              </View>
              <Text style={{ fontSize: 11, color: COLORS.textMuted }}>{sl.faculty_name || 'TBA'} · {sl.time_range || ''}</Text>
            </View>
          ))
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  h: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  btn: {
    backgroundColor: COLORS.emeraldBg,
    borderColor: COLORS.emeraldBorder,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  btnText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
});
