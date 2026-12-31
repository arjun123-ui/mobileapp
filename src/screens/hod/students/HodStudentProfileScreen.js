import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { hodService } from '../../../api/hodService';
import { useHodStream } from '../../../context/HodStreamContext';
import StudentDetailModal from '../../../components/principal/StudentDetailModal';
import { buildClassParams, matchClassByFilterContext } from '../../../utils/studentFilterHelpers';
import {
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  LoadingState,
  SearchInput,
  SectionHeader,
  SelectorField,
} from '../../../components/ui/NativeUI';

export default function HodStudentProfileScreen({
  academicLevel: propLevel,
  departmentId = null,
  filterContext = null,
}) {
  const { academicLevel: streamLevel } = useHodStream();
  const level = filterContext?.academic_level || propLevel || streamLevel || '';

  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [students, setStudents] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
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

  const loadStudents = useCallback(async () => {
    if (!selectedClassId) return;
    try {
      setLoading(true);
      setError('');
      const list = await hodService.getStudentsByClass(
        selectedClassId,
        filterContext?.semester ? { semester: filterContext.semester } : {}
      );
      setStudents(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load student profiles.');
    } finally {
      setLoading(false);
    }
  }, [selectedClassId, filterContext?.semester]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) =>
      `${s.name || s.full_name || ''} ${s.roll_number || ''} ${s.admission_number || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [students, searchQuery]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadStudents} />}
    >
      <SectionHeader eyebrow="STUDENT REGISTRY" title="Student Profiles" />
      <SelectorField
        label="Class Cohort"
        value={selectedClassId}
        options={classes.map((c) => ({ value: String(c.id), label: c.name || `${c.course_code || ''} ${c.academic_year_name || ''}` }))}
        onChange={setSelectedClassId}
      />
      <SearchInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search name, roll or admission no..." />

      {error ? <ErrorBanner message={error} onRetry={loadStudents} /> : null}

      <View style={{ marginTop: 10 }}>
        {loading ? (
          <LoadingState label="Loading students..." />
        ) : filtered.length === 0 ? (
          <EmptyState title="No students in this class" />
        ) : (
          filtered.map((s) => (
            <TouchableOpacity
              key={s.id || s.student_id}
              activeOpacity={0.8}
              onPress={() => setSelectedStudent(s)}
            >
              <Card>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                    {s.full_name || s.name}
                  </Text>
                  <Badge label={`Roll ${s.roll_number || '—'}`} tone="emerald" />
                </View>
                <InfoRow label="Admission No" value={s.admission_number} />
                <InfoRow label="Email" value={s.email} />
                <InfoRow label="Phone" value={s.phone_number || s.mobile_number} />
                <InfoRow label="Parent / Guardian" value={s.parent_name || s.guardian_name} />
                <InfoRow label="Parent Phone" value={s.parent_phone || s.guardian_phone} />
                <View style={{ marginTop: 8 }}>
                  <Badge label="Tap for Profile, Marks, Results & Conduct Dossier →" tone="sky" />
                </View>
              </Card>
            </TouchableOpacity>
          ))
        )}
      </View>

      <StudentDetailModal
        visible={Boolean(selectedStudent)}
        student={selectedStudent}
        departmentId={filterContext?.department_id || departmentId}
        academicLevel={level}
        semester={filterContext?.semester || ''}
        onClose={() => setSelectedStudent(null)}
      />
    </ScrollView>
  );
}
