import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { teacherService } from '../../api/teacherService';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  LoadingState,
  SectionHeader,
} from '../../components/ui/NativeUI';
import { useNavigate } from '../../navigation/RouterContext';

export default function MySubjectClassesScreen() {
  const navigate = useNavigate();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAssignments = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await teacherService.getMySubjectAssignments();
      setAssignments(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load subject assignments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAssignments} />}
    >
      <SectionHeader eyebrow="TEACHING SCHEDULE" title="My Subject Classes" />
      {error ? <ErrorBanner message={error} onRetry={loadAssignments} /> : null}
      {loading ? (
        <LoadingState label="Loading subject classes..." />
      ) : assignments.length === 0 ? (
        <EmptyState title="No subject classes assigned" />
      ) : (
        assignments.map((a, idx) => (
          <Card key={a.id || idx}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: COLORS.primary }}>
                {a.subject_code || a.code} · Sem {a.semester || '—'}
              </Text>
              <Badge label={a.class_name || a.course_code || 'CLASS'} tone="emerald" />
            </View>
            <Text style={{ fontSize: 15, fontWeight: '800', color: COLORS.text, marginBottom: 6 }}>
              {a.subject_name || a.name}
            </Text>
            <InfoRow label="Batch" value={a.academic_year_name || a.admission_batch} />
            <InfoRow label="Students" value={a.students_count ?? '—'} />
            <View style={{ marginTop: 8 }}>
              <ActionButton
                label="Open in Subject Teacher Console"
                variant="secondary"
                onPress={() => navigate('/subject-teacher/classes')}
              />
            </View>
          </Card>
        ))
      )}
    </ScrollView>
  );
}
