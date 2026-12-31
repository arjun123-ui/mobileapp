import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import studentService from '../../api/studentService';
import { useAuth } from '../../context/AuthContext';
import { isMbaPgContext } from '../../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../../pages/pg/shared/isMcaPgScope';
import MbaProgressReportScreen from '../pg/mba/MbaProgressReportScreen';
import McaProgressReportScreen from '../pg/mca/McaProgressReportScreen';
import {
  Badge,
  Card,
  ChipBar,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  KpiCard,
  LoadingState,
  SectionHeader,
} from '../../components/ui/NativeUI';

export default function StudentProgressReportScreen() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [semFilter, setSemFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await studentService.getProgressReport();
      setData(res);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load progress report.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  if (isMbaPgContext({ user, contextData: data })) {
    return <MbaProgressReportScreen role="STUDENT" />;
  }
  if (isMcaPgContext({ user, contextData: data })) {
    return <McaProgressReportScreen role="STUDENT" />;
  }

  if (loading) return <LoadingState label="Loading Progress Report..." />;

  const semesters = Array.isArray(data?.semesters) ? data.semesters : [];
  const filtered = semFilter === 'ALL' ? semesters : semesters.filter((s) => String(s.semester) === semFilter);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadReport} />}
    >
      <SectionHeader eyebrow="CHMM ACADEMIC REPORT" title="Progress Report" />
      {error ? <ErrorBanner message={error} onRetry={loadReport} /> : null}

      {data ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <KpiCard label="Student" value={data.student?.full_name || user?.full_name || '—'} tone="emerald" />
          <KpiCard label="Overall CGPA" value={data.overall?.cgpa ?? data.cgpa ?? '—'} />
          <KpiCard label="Reached Sems" value={semesters.length} tone="emerald" />
        </View>
      ) : null}

      <View style={{ marginBottom: 10 }}>
        <ChipBar
          options={[
            { value: 'ALL', label: 'All Reached' },
            ...semesters.map((s) => ({ value: String(s.semester), label: `Sem ${s.semester}` })),
          ]}
          value={semFilter}
          onChange={setSemFilter}
        />
      </View>

      {filtered.length === 0 ? (
        <EmptyState title="No semester results recorded yet" />
      ) : (
        filtered.map((sem, idx) => (
          <Card key={sem.semester || idx}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.primary }}>
                Semester {sem.semester}
              </Text>
              <Badge label={`SGPA ${sem.sgpa ?? '—'}`} tone="emerald" />
            </View>
            {(sem.subjects || []).map((sub, i) => (
              <View key={i} style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: COLORS.border }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: COLORS.text, flex: 1 }}>
                    {sub.course_code || sub.subject_code} · {sub.subject_name}
                  </Text>
                  <Badge label={sub.grade || sub.result || '—'} tone="emerald" />
                </View>
                <InfoRow label="FA / SA / CCA" value={`${sub.fa ?? '—'} / ${sub.sa ?? '—'} / ${sub.internal ?? '—'}`} />
                <InfoRow label="Univ. Exam / Total" value={`${sub.external ?? sub.ese ?? '—'} / ${sub.total ?? '—'}`} />
              </View>
            ))}
          </Card>
        ))
      )}
    </ScrollView>
  );
}
