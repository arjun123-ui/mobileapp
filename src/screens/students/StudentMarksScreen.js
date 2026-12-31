import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import studentService from '../../api/studentService';
import { useAuth } from '../../context/AuthContext';
import { isMbaPgContext } from '../../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../../pages/pg/shared/isMcaPgScope';
import MbaProgressReportScreen from '../pg/mba/MbaProgressReportScreen';
import McaSemesterMemorandumScreen from '../pg/mca/McaSemesterMemorandumScreen';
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

export default function StudentMarksScreen() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMarks = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await studentService.getMarks();
      setData(res);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load marks & results.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMarks();
  }, [loadMarks]);

  if (isMbaPgContext({ user, contextData: data })) {
    return <MbaProgressReportScreen role="STUDENT" />;
  }
  if (isMcaPgContext({ user, contextData: data })) {
    return <McaSemesterMemorandumScreen />;
  }

  if (loading) return <LoadingState label="Loading marks & results..." />;

  const subjects = Array.isArray(data?.subjects) ? data.subjects : Array.isArray(data?.marks) ? data.marks : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadMarks} />}
    >
      <SectionHeader eyebrow="ASSESSMENTS & GRADES" title="My Marks & Results" />
      {error ? <ErrorBanner message={error} onRetry={loadMarks} /> : null}
      {data?.sgpa != null || data?.cgpa != null ? (
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
          <KpiCard label="SGPA" value={data.sgpa ?? '—'} tone="emerald" />
          <KpiCard label="CGPA" value={data.cgpa ?? '—'} />
        </View>
      ) : null}

      {subjects.length === 0 ? (
        <EmptyState title="No published marks available yet" />
      ) : (
        subjects.map((s, idx) => (
          <Card key={idx}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                {s.subject_name || s.course_name}
              </Text>
              <Badge label={s.grade || s.status || '—'} tone="emerald" />
            </View>
            <InfoRow label="FA / SA / CCA" value={`${s.fa_marks ?? '—'} / ${s.sa_marks ?? '—'} / ${s.internal_marks ?? '—'}`} />
            <InfoRow label="University / Total" value={`${s.external_marks ?? '—'} / ${s.total_marks ?? '—'}`} />
          </Card>
        ))
      )}
    </ScrollView>
  );
}
