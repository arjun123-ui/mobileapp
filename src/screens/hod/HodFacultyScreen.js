import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { hodService } from '../../api/hodService';
import { subjectTeacherService } from '../../api/subjectTeacher';
import { useHodStream } from '../../context/HodStreamContext';
import { useNavigate } from '../../navigation/RouterContext';
import { Card, COLORS, ErrorBanner, KpiCard, LoadingState, SectionHeader } from '../../components/ui/NativeUI';

export default function HodFacultyScreen() {
  const navigate = useNavigate();
  const { academicLevel, departmentId } = useHodStream();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({ profiles: 0, leaves: 0, substitutions: 0 });

  const loadStats = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = {
        ...(academicLevel ? { academic_level: academicLevel } : {}),
        ...(departmentId ? { department_id: departmentId } : {}),
      };
      const [fac, leaves, subs] = await Promise.all([
        hodService.getFacultyProfiles(params).catch(() => []),
        subjectTeacherService.getHodLeaveRequests(params).catch(() => []),
        subjectTeacherService.getSubstitutions({ scope: 'HOD', ...params }).catch(() => ({ items: [] })),
      ]);
      setStats({
        profiles: Array.isArray(fac) ? fac.length : 0,
        leaves: Array.isArray(leaves) ? leaves.length : 0,
        substitutions: Array.isArray(subs?.items) ? subs.items.length : 0,
      });
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load faculty stats.');
    } finally {
      setLoading(false);
    }
  }, [academicLevel, departmentId]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  if (loading) return <LoadingState label="Loading faculty hub..." />;

  const cards = [
    { title: 'Faculty Profiles', count: stats.profiles, path: '/hod/faculty/profiles', sub: 'Add, edit & view faculty dossiers' },
    { title: 'Workload & Hours', count: null, path: '/hod/faculty/workload', sub: 'Weekly teaching hours & subject load' },
    { title: 'Class Teacher Assignment', count: null, path: '/hod/faculty/class-teachers', sub: 'Assign faculty advisors per batch' },
    { title: 'Leave Management', count: stats.leaves, path: '/hod/faculty/leave', sub: 'Approve leave & arrange substitutes' },
    { title: 'Substitutions', count: stats.substitutions, path: '/hod/faculty/substitutions', sub: 'Period substitution roster' },
    { title: 'Digital Log Book', count: null, path: '/hod/faculty/log-book', sub: 'Class lecture delivery logs' },
    { title: 'Subject Allocation', count: null, path: '/hod/subject-allocation', sub: 'Assign teachers to basket courses' },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadStats} />}
    >
      <SectionHeader eyebrow="DEPARTMENT FACULTY" title="Faculty Management Hub" />
      {error ? <ErrorBanner message={error} onRetry={loadStats} /> : null}
      <View style={styles.kpiRow}>
        <KpiCard label="Total Faculty" value={stats.profiles} tone="emerald" />
        <KpiCard label="Leave Records" value={stats.leaves} tone="amber" />
      </View>
      {cards.map((c) => (
        <TouchableOpacity key={c.path} onPress={() => navigate(c.path)}>
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: COLORS.text }}>{c.title}</Text>
                <Text style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 2 }}>{c.sub}</Text>
              </View>
              <Text style={{ fontSize: 16, fontWeight: '800', color: COLORS.primary }}>→</Text>
            </View>
          </Card>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  kpiRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
});
