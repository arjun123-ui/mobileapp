import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import mbaBasketService from '../../../api/pg/mbaBasketService';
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

export default function MbaProgressReportScreen({ role = 'STUDENT', studentId: propStudentId = null }) {
  const normRole = String(role || 'STUDENT').toUpperCase();
  const isStaff = !['STUDENT', 'PARENT'].includes(normRole);

  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState(propStudentId ? String(propStudentId) : '');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isStaff || propStudentId) return;
    mbaBasketService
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
      const params = {};
      if (selectedStudentId || propStudentId) params.student_id = selectedStudentId || propStudentId;
      const res = await mbaBasketService.getMarksSheet(params);
      setReport(res);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load PG MBA marks sheet.');
    } finally {
      setLoading(false);
    }
  }, [isStaff, selectedStudentId, propStudentId]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const semesters = Array.isArray(report?.semesters) ? report.semesters : [];
  const summary = report?.consolidated || {};

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadReport} />}
    >
      <SectionHeader eyebrow="PG MBA ACADEMIC REPORT" title="MBA Progress Report" />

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
        <LoadingState label="Loading MBA consolidated sheet..." />
      ) : !report ? (
        <EmptyState title="Select a student to view progress report" />
      ) : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <KpiCard label="Student" value={report.student?.full_name || '—'} tone="emerald" />
            <KpiCard label="Overall Marks" value={summary.total_marks ?? '—'} />
            <KpiCard label="MOOC Status" value={summary.mooc_cleared ? 'Cleared' : 'Pending'} tone={summary.mooc_cleared ? 'emerald' : 'amber'} />
          </View>

          {semesters.map((sem, idx) => (
            <Card key={sem.semester || idx}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.primary, marginBottom: 6 }}>
                Semester {sem.semester}
              </Text>
              {(sem.subjects || []).map((sub, i) => (
                <View key={i} style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: COLORS.border }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: COLORS.text, flex: 1 }}>
                      {sub.code} · {sub.name}
                    </Text>
                    <Badge label={sub.status || 'PENDING'} tone={sub.status === 'PASSED' ? 'emerald' : sub.status === 'MOOC_LOCKED' ? 'rose' : 'slate'} />
                  </View>
                  {sub.evaluation_type === 'MOOC_PASS_ONLY' ? (
                    <Text style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 2 }}>
                      MOOC Non-Credit · Status: {sub.mooc_status || sub.status}
                    </Text>
                  ) : (
                    <InfoRow
                      label="CA (25) / ESA (75) / Total"
                      value={`${sub.ca_marks ?? '—'} / ${sub.ese_marks ?? '—'} / ${sub.total_marks ?? '—'}`}
                    />
                  )}
                </View>
              ))}
            </Card>
          ))}
        </>
      )}
    </ScrollView>
  );
}
