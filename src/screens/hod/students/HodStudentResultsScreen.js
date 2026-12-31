import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { hodService } from '../../../api/hodService';
import { useHodStream } from '../../../context/HodStreamContext';
import { buildClassParams, matchClassByFilterContext } from '../../../utils/studentFilterHelpers';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  LoadingState,
  SectionHeader,
  SelectorField,
} from '../../../components/ui/NativeUI';

export default function HodStudentResultsScreen({
  academicLevel: propLevel,
  semester: propSem,
  filterContext = null,
}) {
  const { academicLevel: streamLevel } = useHodStream();
  const level = filterContext?.academic_level || propLevel || streamLevel || '';

  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [semester, setSemester] = useState(
    String(filterContext?.semester || propSem || '1')
  );
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [resultData, setResultData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (filterContext?.semester) {
      setSemester(String(filterContext.semester));
    }
  }, [filterContext?.semester]);

  useEffect(() => {
    hodService
      .getClasses(buildClassParams(level, filterContext))
      .then((list) => {
        const arr = Array.isArray(list) ? list : [];
        setClasses(arr);
        const matched = matchClassByFilterContext(arr, filterContext);
        if (matched?.id) setSelectedClassId(String(matched.id));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [
    level,
    filterContext?.department_id,
    filterContext?.academic_year_id,
    filterContext?.year_number,
    filterContext?.semester,
  ]);

  const loadRoster = useCallback(async () => {
    if (!selectedClassId) return;
    try {
      setLoading(true);
      const list = await hodService.getStudentsByClass(selectedClassId);
      const arr = Array.isArray(list) ? list : [];
      setStudents(arr);
      if (arr[0]) setSelectedStudentId(String(arr[0].student_id || arr[0].id));
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load class roster.');
    } finally {
      setLoading(false);
    }
  }, [selectedClassId]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  const fetchResult = useCallback(async () => {
    if (!selectedStudentId) return;
    try {
      setError('');
      const res = await hodService.getStudentSemesterResults(selectedStudentId, semester);
      setResultData(res);
    } catch (err) {
      setResultData(null);
      setError(err?.response?.data?.detail || 'Results unavailable for this student/semester.');
    }
  }, [selectedStudentId, semester]);

  useEffect(() => {
    fetchResult();
  }, [fetchResult]);

  const subjects = Array.isArray(resultData?.subjects)
    ? resultData.subjects
    : Array.isArray(resultData?.results)
    ? resultData.results
    : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchResult} />}
    >
      <SectionHeader eyebrow="EXAM RESULTS" title="Student Semester Results" />

      <SelectorField
        label="Class Cohort"
        value={selectedClassId}
        options={classes.map((c) => ({ value: String(c.id), label: c.name || `${c.course_code || ''} ${c.academic_year_name || ''}` }))}
        onChange={setSelectedClassId}
      />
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

      {error ? <ErrorBanner message={error} onRetry={fetchResult} /> : null}

      {loading ? (
        <LoadingState label="Loading results..." />
      ) : !resultData ? (
        <EmptyState title="Select a student to inspect semester results" />
      ) : (
        <>
          <Card>
            <InfoRow label="SGPA / GPA" value={resultData.sgpa ?? resultData.gpa ?? '—'} />
            <InfoRow label="Status" value={resultData.overall_status || resultData.result_status || '—'} />
            <InfoRow label="Total Marks" value={resultData.total_marks ?? '—'} />
          </Card>
          {subjects.map((sub, i) => (
            <Card key={i}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                  {sub.subject_name || sub.course_name}
                </Text>
                <Badge label={sub.grade || sub.status || '—'} tone="emerald" />
              </View>
              <InfoRow label="Internal / CCA / CA" value={sub.internal_marks ?? sub.ca_marks ?? '—'} />
              <InfoRow label="External / ESE" value={sub.external_marks ?? sub.esa_marks ?? '—'} />
              <InfoRow label="Total" value={sub.total_marks ?? '—'} />
            </Card>
          ))}
        </>
      )}
    </ScrollView>
  );
}
