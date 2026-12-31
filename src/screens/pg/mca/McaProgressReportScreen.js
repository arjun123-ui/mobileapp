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

export default function McaProgressReportScreen({ role = 'STUDENT', studentId: propStudentId = null }) {
  const normRole = String(role || 'STUDENT').toUpperCase();
  const isStaff = !['STUDENT', 'PARENT'].includes(normRole);

  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState(propStudentId ? String(propStudentId) : '');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isStaff || propStudentId) return;
    mcaBasketService
      .getProgressStudents(normRole === 'SUBJECT_TEACHER' ? { scope: 'subject_teacher' } : {})
      .then((res) => {
        const list = Array.isArray(res?.students) ? res.students : Array.isArray(res) ? res : [];
        setStudents(list);
        if (list[0]) setSelectedStudentId(String(list[0].student_id || list[0].id));
      })
      .catch(() => {});
  }, [isStaff, normRole, propStudentId]);

  const loadReport = useCallback(async () => {
    if (isStaff && !selectedStudentId && !propStudentId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      const res = await mcaBasketService.getProgressReport(selectedStudentId || propStudentId || null);
      setReport(res);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load PG MCA progress report.');
    } finally {
      setLoading(false);
    }
  }, [isStaff, selectedStudentId, propStudentId]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const semesters = Array.isArray(report?.semesters) ? report.semesters : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadReport} />}
    >
      <SectionHeader eyebrow="PG MCA GRADE SHEET" title="MCA Progress Report" />
      {isStaff && students.length > 0 ? (
        <SelectorField
          label="Student"
          value={selectedStudentId}
          options={students.map((s) => ({
            value: String(s.student_id || s.id),
            label: `${s.full_name || s.name} (${s.roll_number || '—'})`,
          }))}
          onChange={setSelectedStudentId}
        />
      ) : null}

      {error ? <ErrorBanner message={error} onRetry={loadReport} /> : null}

      {loading ? (
        <LoadingState label="Loading MCA progress report..." />
      ) : !report ? (
        <EmptyState title="Select a student to inspect progress report" />
      ) : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <KpiCard label="Student" value={report.student?.full_name || '—'} tone="emerald" />
            <KpiCard label="Overall CGPA" value={report.cgpa ?? report.consolidated?.cgpa ?? '—'} />
            <KpiCard label="Credits" value={report.total_credits ?? '—'} />
          </View>

          {semesters.map((sem, idx) => (
            <Card key={sem.semester || idx}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.primary }}>
                  Semester {sem.semester}
                </Text>
                <Badge label={`SGPA ${sem.sgpa ?? '—'}`} tone="emerald" />
              </View>
              {(sem.courses || sem.subjects || []).map((c, i) => (
                <View key={i} style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: COLORS.border }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: COLORS.text, flex: 1 }}>
                      {c.code || c.subject_code} · {c.name || c.subject_name}
                    </Text>
                    <Badge label={c.grade || c.result || '—'} tone={c.result === 'P' ? 'emerald' : 'slate'} />
                  </View>
                  <InfoRow label="CA / ESA / Total" value={`${c.ca_marks ?? '—'} / ${c.ese_marks ?? '—'} / ${c.total_marks ?? '—'}`} />
                </View>
              ))}
            </Card>
          ))}
        </>
      )}
    </ScrollView>
  );
}
