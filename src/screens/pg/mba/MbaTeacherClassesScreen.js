import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import mbaBasketService from '../../../api/pg/mbaBasketService';
import { useNavigate } from '../../../navigation/RouterContext';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  KpiCard,
  LoadingState,
  SectionHeader,
} from '../../../components/ui/NativeUI';

export default function MbaTeacherClassesScreen() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);

  const loadClasses = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await mbaBasketService.getTeacherClasses();
      setData(res);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load PG MBA assigned classes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  const classes = Array.isArray(data?.classes) ? data.classes : Array.isArray(data) ? data : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadClasses} />}
    >
      <SectionHeader eyebrow="PG MBA FACULTY" title="My MBA Classes" subtitle="CA 25 + ESA 75 Scheme" />
      {error ? <ErrorBanner message={error} onRetry={loadClasses} /> : null}
      {data?.summary ? (
        <View style={styles.kpiRow}>
          <KpiCard label="Classes" value={data.summary.total_classes ?? classes.length} tone="emerald" />
          <KpiCard label="Students" value={data.summary.total_students ?? 0} />
        </View>
      ) : null}

      {loading ? (
        <LoadingState label="Loading MBA classes..." />
      ) : classes.length === 0 ? (
        <EmptyState title="No MBA subjects assigned yet" />
      ) : (
        classes.map((c, idx) => (
          <Card key={c.assignment_id || idx}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: COLORS.primary }}>
                {c.subject_code} · Sem {c.semester}
              </Text>
              <Badge label={c.is_primary ? 'Primary' : 'Mix Shared'} tone={c.is_primary ? 'emerald' : 'amber'} />
            </View>
            <Text style={{ fontSize: 15, fontWeight: '800', color: COLORS.text }}>{c.subject_name}</Text>
            <Text style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 2, marginBottom: 10 }}>
              {c.batch_name || ''} · {c.enrolled_count ?? c.students_count ?? 0} student(s)
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <ActionButton
                  label="Open Marks"
                  onPress={() =>
                    navigate('/subject-teacher/students/internal-marks', {
                      state: { assignmentId: c.assignment_id },
                    })
                  }
                />
              </View>
              <View style={{ flex: 1 }}>
                <ActionButton
                  label="Attendance"
                  variant="secondary"
                  onPress={() => navigate('/subject-teacher/attendance')}
                />
              </View>
            </View>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  kpiRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
});
