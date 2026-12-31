import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import apiClient from '../../api/client';
import {
  ActionButton,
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
  SelectorField,
} from '../../components/ui/NativeUI';

export default function ProgressReportExplorerScreen({
  role = 'PRINCIPAL',
  academicLevel = 'UG',
  externalDepartmentId = null,
  showDepartmentSelector = false,
  onBack = null,
}) {
  const [departments, setDepartments] = useState([]);
  const [selectedDeptId, setSelectedDeptId] = useState(externalDepartmentId ? String(externalDepartmentId) : '');
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [reportData, setReportData] = useState(null);
  const [semFilter, setSemFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (externalDepartmentId && String(externalDepartmentId) !== String(selectedDeptId)) {
      setSelectedDeptId(String(externalDepartmentId));
    }
  }, [externalDepartmentId, selectedDeptId]);

  const loadCohorts = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = { academic_level: academicLevel };
      if (selectedDeptId) params.department_id = selectedDeptId;
      const res = await apiClient.get('/students/progress-report/cohorts/', { params });
      const payload = res.data || {};
      const depts = Array.isArray(payload.departments) ? payload.departments : [];
      if (depts.length > 0) {
        setDepartments(depts);
        if (!selectedDeptId && depts[0]?.id) setSelectedDeptId(String(depts[0].id));
      }
      const studs = Array.isArray(payload.students) ? payload.students : [];
      setStudents(studs);
      if (studs[0]?.student_id || studs[0]?.id) {
        setSelectedStudentId(String(studs[0].student_id || studs[0].id));
      }
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load progress report cohorts.');
    } finally {
      setLoading(false);
    }
  }, [academicLevel, selectedDeptId]);

  useEffect(() => {
    loadCohorts();
  }, [loadCohorts]);

  const loadStudentReport = useCallback(async () => {
    if (!selectedStudentId) return;
    try {
      setError('');
      const res = await apiClient.get('/students/progress-report/', {
        params: { student_id: selectedStudentId, academic_level: academicLevel },
      });
      setReportData(res.data);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not load student progress report.');
    }
  }, [selectedStudentId, academicLevel]);

  useEffect(() => {
    loadStudentReport();
  }, [loadStudentReport]);

  const semesters = Array.isArray(reportData?.semesters) ? reportData.semesters : [];
  const filteredSemesters =
    semFilter === 'ALL' ? semesters : semesters.filter((s) => String(s.semester) === semFilter);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadStudentReport} />}
    >
      <SectionHeader
        eyebrow={`${academicLevel} · ${role}`}
        title="Progress Report Explorer"
        rightElement={onBack ? <ActionButton label="Back" variant="secondary" onPress={onBack} /> : null}
      />

      {showDepartmentSelector && departments.length > 0 ? (
        <SelectorField
          label="Department"
          value={selectedDeptId}
          options={departments.map((d) => ({ value: String(d.id), label: `${d.name} (${d.code || ''})` }))}
          onChange={setSelectedDeptId}
        />
      ) : null}

      {students.length > 0 ? (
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

      {error ? <ErrorBanner message={error} onRetry={loadCohorts} /> : null}

      {loading ? (
        <LoadingState label="Loading academic report..." />
      ) : !reportData ? (
        <EmptyState title="Select a student to inspect their progress report" />
      ) : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <KpiCard label="Student" value={reportData.student?.full_name || '—'} tone="emerald" />
            <KpiCard label="CGPA" value={reportData.overall?.cgpa ?? reportData.cgpa ?? '—'} />
            <KpiCard label="Reached Sems" value={semesters.length} tone="emerald" />
          </View>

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

          {filteredSemesters.map((sem, idx) => (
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
                  <InfoRow label="FA / SA / Internal" value={`${sub.fa ?? '—'} / ${sub.sa ?? '—'} / ${sub.internal ?? '—'}`} />
                  <InfoRow label="Univ. Exam / Total" value={`${sub.external ?? sub.ese ?? '—'} / ${sub.total ?? '—'}`} />
                </View>
              ))}
            </Card>
          ))}
        </>
      )}
    </ScrollView>
  );
}
