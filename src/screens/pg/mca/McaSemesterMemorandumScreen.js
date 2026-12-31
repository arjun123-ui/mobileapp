import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import mcaBasketService from '../../../api/pg/mcaBasketService';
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
  SelectorField,
} from '../../../components/ui/NativeUI';

export default function McaSemesterMemorandumScreen({ studentId = null, initialSemester = '1' }) {
  const [semester, setSemester] = useState(String(initialSemester));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadResults = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await mcaBasketService.getSemesterResults(studentId, semester);
      setData(res);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load MCA semester memorandum.');
    } finally {
      setLoading(false);
    }
  }, [studentId, semester]);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  const courses = Array.isArray(data?.courses) ? data.courses : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadResults} />}
    >
      <SectionHeader eyebrow="PG MCA RESULT MEMORANDUM" title={`Semester ${semester} Grade Sheet`} />
      <SelectorField
        label="Semester"
        value={semester}
        options={[1, 2, 3, 4].map((s) => ({ value: String(s), label: `Semester ${s}` }))}
        onChange={setSemester}
      />

      {error ? <ErrorBanner message={error} onRetry={loadResults} /> : null}

      {loading ? (
        <LoadingState label="Loading memorandum..." />
      ) : !data ? (
        <EmptyState title="No semester results available" />
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
            <KpiCard label="SGPA" value={data.sgpa ?? '—'} tone="emerald" />
            <KpiCard label="Result" value={data.semester_status || data.result_status || 'Pending'} />
          </View>
          {courses.map((c, idx) => (
            <Card key={idx}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                  {c.subject_code || c.code} · {c.subject_name || c.name}
                </Text>
                <Badge label={c.grade || c.result || '—'} tone={c.result === 'P' ? 'emerald' : 'amber'} />
              </View>
              <InfoRow label="CA / ESA / Total" value={`${c.ca_marks ?? '—'} / ${c.ese_marks ?? '—'} / ${c.total_marks ?? '—'}`} />
              <InfoRow label="Credits / GP" value={`${c.credits ?? '—'} / ${c.grade_point ?? '—'}`} />
            </Card>
          ))}
        </>
      )}
    </ScrollView>
  );
}
