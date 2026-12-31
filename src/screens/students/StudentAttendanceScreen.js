import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import studentService from '../../api/studentService';
import {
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

export default function StudentAttendanceScreen() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAttendance = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await studentService.getAttendance();
      setData(res);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load attendance summary.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  if (loading) return <LoadingState label="Loading your attendance..." />;

  const subjects = Array.isArray(data?.subjects) ? data.subjects : Array.isArray(data?.subject_wise) ? data.subject_wise : [];
  const overall = data?.overall_percentage ?? data?.attendance_percentage;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAttendance} />}
    >
      <SectionHeader eyebrow="ATTENDANCE REGISTER" title="My Attendance" />
      {error ? <ErrorBanner message={error} onRetry={loadAttendance} /> : null}
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
        <KpiCard
          label="Overall Attendance"
          value={overall != null ? `${Number(overall).toFixed(1)}%` : '—'}
          tone={Number(overall || 100) < 75 ? 'rose' : 'emerald'}
        />
        <KpiCard label="Classes Attended" value={`${data?.attended_classes ?? '—'} / ${data?.total_classes ?? '—'}`} />
      </View>

      {subjects.length === 0 ? (
        <EmptyState title="No subject-wise attendance sessions yet" />
      ) : (
        subjects.map((sub, i) => {
          const pct = Number(sub.percentage ?? sub.attendance_percentage ?? 0);
          return (
            <Card key={i}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                  {sub.subject_name || sub.course_name}
                </Text>
                <Badge label={`${pct.toFixed(1)}%`} tone={pct < 75 ? 'rose' : 'emerald'} />
              </View>
              <InfoRow label="Subject Code" value={sub.subject_code || sub.code} />
              <InfoRow label="Present / Total" value={`${sub.attended ?? sub.present ?? '—'} / ${sub.total ?? '—'}`} />
            </Card>
          );
        })
      )}
    </ScrollView>
  );
}
