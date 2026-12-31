import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { parentService } from '../../api/parentService';
import { isMbaPgContext } from '../../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../../pages/pg/shared/isMcaPgScope';
import MbaProgressReportScreen from '../pg/mba/MbaProgressReportScreen';
import McaProgressReportScreen from '../pg/mca/McaProgressReportScreen';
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
  useOutletContext,
} from '../../components/ui/NativeUI';

export default function ParentMarksResultsScreen() {
  const { activeChild } = useOutletContext() || {};
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadResults = useCallback(async () => {
    if (!activeChild?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      const res = await parentService.getMarksResults({ student_id: activeChild.id });
      setData(res);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load marks & results.');
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id]);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  if (isMbaPgContext({ contextData: activeChild || data })) {
    return <MbaProgressReportScreen role="PARENT" studentId={activeChild?.id} />;
  }
  if (isMcaPgContext({ contextData: activeChild || data })) {
    return <McaProgressReportScreen role="PARENT" studentId={activeChild?.id} />;
  }

  if (loading) return <LoadingState label="Loading marks & results..." />;

  const subjects = Array.isArray(data?.subjects)
    ? data.subjects
    : Array.isArray(data?.semester_results)
    ? data.semester_results
    : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadResults} />}
    >
      <SectionHeader eyebrow="ACADEMIC EVALUATION" title="Internal Marks & Results" />
      {error ? <ErrorBanner message={error} onRetry={loadResults} /> : null}
      {data?.sgpa != null || data?.cgpa != null ? (
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
          <KpiCard label="SGPA" value={data.sgpa ?? '—'} tone="emerald" />
          <KpiCard label="CGPA" value={data.cgpa ?? '—'} />
        </View>
      ) : null}

      {subjects.length === 0 ? (
        <EmptyState title="No marks records published yet" />
      ) : (
        subjects.map((s, idx) => (
          <Card key={idx}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                {s.subject_name || s.course_name}
              </Text>
              <Badge label={s.grade || s.status || '—'} tone="emerald" />
            </View>
            <InfoRow label="FA / SA / Internal" value={`${s.fa_marks ?? '—'} / ${s.sa_marks ?? '—'} / ${s.internal_marks ?? '—'}`} />
            <InfoRow label="Univ. Exam / Total" value={`${s.external_marks ?? '—'} / ${s.total_marks ?? '—'}`} />
          </Card>
        ))
      )}
    </ScrollView>
  );
}
