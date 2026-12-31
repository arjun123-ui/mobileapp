import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { parentService } from '../../api/parentService';
import {
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  LoadingState,
  SectionHeader,
  useOutletContext,
} from '../../components/ui/NativeUI';

export default function ParentCourseSubjectsScreen() {
  const { activeChild } = useOutletContext() || {};
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCourses = useCallback(async () => {
    if (!activeChild?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      const res = await parentService.getCourseSubjects({ student_id: activeChild.id });
      setData(res);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load enrolled subjects.');
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  if (loading) return <LoadingState label="Loading enrolled subjects..." />;

  const subjects = Array.isArray(data?.subjects) ? data.subjects : Array.isArray(data) ? data : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadCourses} />}
    >
      <SectionHeader eyebrow="ENROLLED CURRICULUM" title="Course & Subjects" />
      {error ? <ErrorBanner message={error} onRetry={loadCourses} /> : null}
      {subjects.length === 0 ? (
        <EmptyState title="No registered courses found for this semester" />
      ) : (
        subjects.map((s, idx) => (
          <Card key={idx}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                {s.subject_name || s.name}
              </Text>
              <Badge label={s.paper_type || s.category || 'COURSE'} tone="emerald" />
            </View>
            <InfoRow label="Code" value={s.subject_code || s.code} />
            <InfoRow label="Credits" value={s.credits} />
            <InfoRow label="Faculty" value={s.faculty_name || s.teacher_name} />
          </Card>
        ))
      )}
    </ScrollView>
  );
}
