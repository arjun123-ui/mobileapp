import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import apiClient from '../../../api/client';
import { hodService } from '../../../api/hodService';
import { useHodStream } from '../../../context/HodStreamContext';
import { buildClassParams, matchClassByFilterContext } from '../../../utils/studentFilterHelpers';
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
} from '../../../components/ui/NativeUI';

export default function HodStudentInternalsScreen({
  academicLevel: propLevel,
  filterContext = null,
}) {
  const { academicLevel: streamLevel } = useHodStream();
  const level = filterContext?.academic_level || propLevel || streamLevel || '';

  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [students, setStudents] = useState([]);
  const [perfMap, setPerfMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  const loadInternals = useCallback(async () => {
    if (!selectedClassId) return;
    try {
      setLoading(true);
      setError('');
      const [studs, perfRes] = await Promise.all([
        hodService
          .getStudentsByClass(
            selectedClassId,
            filterContext?.semester ? { semester: filterContext.semester } : {}
          )
          .catch(() => []),
        apiClient
          .get('/grading/marks/class-performance/', {
            params: {
              class_id: selectedClassId,
              ...(filterContext?.semester ? { semester: filterContext.semester } : {}),
            },
          })
          .catch(() => null),
      ]);
      setStudents(Array.isArray(studs) ? studs : []);
      const map = {};
      (perfRes?.data?.students || []).forEach((ps) => {
        if (ps.enrollment_id) map[String(ps.enrollment_id)] = ps;
        if (ps.student_id) map[String(ps.student_id)] = ps;
      });
      setPerfMap(map);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load internal marks.');
    } finally {
      setLoading(false);
    }
  }, [selectedClassId]);

  useEffect(() => {
    loadInternals();
  }, [loadInternals]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadInternals} />}
    >
      <SectionHeader eyebrow="CCA / INTERNAL ASSESSMENT" title="Student Internals" />
      <SelectorField
        label="Class Cohort"
        value={selectedClassId}
        options={classes.map((c) => ({ value: String(c.id), label: c.name || `${c.course_code || ''}` }))}
        onChange={setSelectedClassId}
      />
      {error ? <ErrorBanner message={error} onRetry={loadInternals} /> : null}
      {loading ? (
        <LoadingState label="Loading internal performance..." />
      ) : students.length === 0 ? (
        <EmptyState title="No students found" />
      ) : (
        students.map((s) => {
          const perf = perfMap[String(s.enrollment_id || s.id)] || perfMap[String(s.student_id)] || {};
          return (
            <Card key={s.id || s.student_id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                  {s.full_name || s.name}
                </Text>
                <Badge label={`Roll ${s.roll_number || '—'}`} tone="emerald" />
              </View>
              <InfoRow label="Internal Average" value={perf.average_marks ?? perf.internal_avg ?? '—'} />
              <InfoRow label="Subjects Recorded" value={perf.subjects_count ?? '—'} />
            </Card>
          );
        })
      )}
    </ScrollView>
  );
}
