import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import apiClient from '../../api/client';
import { teacherService } from '../../api/teacherService';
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
  LoadingState,
  SectionHeader,
  SelectorField,
} from '../../components/ui/NativeUI';

export default function TeacherMarksScreen() {
  const { user } = useAuth();
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [semester, setSemester] = useState('1');
  const [sheet, setSheet] = useState(null);
  const [classMeta, setClassMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadRoster = useCallback(async () => {
    try {
      setLoading(true);
      const res = await teacherService.getClassRoster();
      setClassMeta(res);
      const list = Array.isArray(res?.students) ? res.students : [];
      setStudents(list);
      if (list[0]) setSelectedStudentId(String(list[0].student_id || list[0].id));
      if (res?.active_semester || res?.semester_number) {
        setSemester(String(res.active_semester || res.semester_number));
      }
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load class students.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  useEffect(() => {
    if (!selectedStudentId) return;
    apiClient
      .get('/grading/marks/student-sheet/', {
        params: { student_id: selectedStudentId, semester },
      })
      .then((res) => setSheet(res.data))
      .catch(() => setSheet(null));
  }, [selectedStudentId, semester]);

  if (isMbaPgContext({ user, contextData: classMeta })) {
    return <MbaProgressReportScreen role="CLASS_TEACHER" studentId={selectedStudentId || null} />;
  }
  if (isMcaPgContext({ user, contextData: classMeta })) {
    return <McaSemesterMemorandumScreen studentId={selectedStudentId || null} initialSemester={semester} />;
  }

  const subjects = Array.isArray(sheet?.subjects) ? sheet.subjects : Array.isArray(sheet?.marks) ? sheet.marks : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadRoster} />}
    >
      <SectionHeader eyebrow="CLASS RESULT SHEET" title="Student Marks & Grades" />
      <SelectorField
        label="Student"
        value={selectedStudentId}
        options={students.map((s) => ({
          value: String(s.student_id || s.id),
          label: `${s.full_name || s.name} (${s.roll_number || '—'})`,
        }))}
        onChange={setSelectedStudentId}
      />
      <SelectorField
        label="Semester"
        value={semester}
        options={[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({ value: String(s), label: `Semester ${s}` }))}
        onChange={setSemester}
      />
      {error ? <ErrorBanner message={error} onRetry={loadRoster} /> : null}
      {loading ? (
        <LoadingState label="Loading marks sheet..." />
      ) : subjects.length === 0 ? (
        <EmptyState title="No mark records found for this student/semester" />
      ) : (
        subjects.map((sub, i) => (
          <Card key={i}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                {sub.subject_name || sub.course_name}
              </Text>
              <Badge label={sub.grade || sub.status || '—'} tone="emerald" />
            </View>
            <InfoRow label="FA / SA / CCA" value={`${sub.fa_marks ?? '—'} / ${sub.sa_marks ?? '—'} / ${sub.internal_marks ?? '—'}`} />
            <InfoRow label="ESE / Total" value={`${sub.external_marks ?? '—'} / ${sub.total_marks ?? '—'}`} />
          </Card>
        ))
      )}
    </ScrollView>
  );
}
