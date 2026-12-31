import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { hodService } from '../../../api/hodService';
import { useAuth } from '../../../context/AuthContext';
import { useHodStream, useResolvedReadOnly } from '../../../context/HodStreamContext';
import { isMbaPgContext } from '../../../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../../../pages/pg/shared/isMcaPgScope';
import MbaTrackMinorRosterScreen from '../../pg/mba/MbaTrackMinorRosterScreen';
import McaCourseRegistrationScreen from '../../pg/mca/McaCourseRegistrationScreen';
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

export default function HodStudentCourseRegistrationScreen({
  readOnly = false,
  isPrincipalReadOnly = false,
  canEdit = true,
  academicLevel: propLevel = '',
  semester: propSem = '',
  filterContext = null,
}) {
  const isReadOnlyMode = useResolvedReadOnly({ readOnly, isPrincipalReadOnly, canEdit });
  const { user } = useAuth();
  const hodStream = useHodStream();

  if (isMbaPgContext({ user, stream: hodStream })) {
    return <MbaTrackMinorRosterScreen />;
  }
  if (isMcaPgContext({ user, stream: hodStream })) {
    return <McaCourseRegistrationScreen isClassTeacher readOnly={isReadOnlyMode} />;
  }

  return (
    <UgHodCourseRegistrationContent
      academicLevel={filterContext?.academic_level || propLevel || hodStream?.academicLevel || ''}
      initialSemester={filterContext?.semester || propSem || '1'}
      filterContext={filterContext}
    />
  );
}

function UgHodCourseRegistrationContent({ academicLevel, initialSemester, filterContext }) {
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [semester, setSemester] = useState(String(initialSemester || '1'));
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [regConfig, setRegConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (filterContext?.semester) {
      setSemester(String(filterContext.semester));
    }
  }, [filterContext?.semester]);

  useEffect(() => {
    hodService
      .getClasses(buildClassParams(academicLevel, filterContext))
      .then((cls) => {
        const list = Array.isArray(cls) ? cls : [];
        setClasses(list);
        const matched = matchClassByFilterContext(list, filterContext);
        if (matched?.id) setSelectedClassId(String(matched.id));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [
    academicLevel,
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
      if (arr[0]) setSelectedStudent(arr[0]);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load class students.');
    } finally {
      setLoading(false);
    }
  }, [selectedClassId]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  useEffect(() => {
    if (!selectedStudent || !selectedClassId) return;
    const sid = selectedStudent.student_id || selectedStudent.id;
    hodService
      .getRegistrationConfig({
        student_id: sid,
        academic_class_id: selectedClassId,
        semester,
      })
      .then(setRegConfig)
      .catch(() => setRegConfig(null));
  }, [selectedStudent, selectedClassId, semester]);

  const savedSubs = Array.isArray(regConfig?.registered_courses)
    ? regConfig.registered_courses
    : Array.isArray(regConfig?.selected_subjects)
    ? regConfig.selected_subjects
    : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadRoster} />}
    >
      <SectionHeader eyebrow="COURSE ENROLLMENT AUDIT" title="Course Registration" />

      <SelectorField
        label="Class Cohort"
        value={selectedClassId}
        options={classes.map((c) => ({ value: String(c.id), label: c.name || `${c.course_code || ''}` }))}
        onChange={setSelectedClassId}
      />
      <SelectorField
        label="Semester"
        value={semester}
        options={[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({ value: String(s), label: `Semester ${s}` }))}
        onChange={setSemester}
      />
      <SelectorField
        label="Student"
        value={String(selectedStudent?.student_id || selectedStudent?.id || '')}
        options={students.map((s) => ({
          value: String(s.student_id || s.id),
          label: `${s.full_name || s.name} (${s.roll_number || '—'})`,
        }))}
        onChange={(v) => setSelectedStudent(students.find((s) => String(s.student_id || s.id) === v) || null)}
      />

      {error ? <ErrorBanner message={error} onRetry={loadRoster} /> : null}

      {loading ? (
        <LoadingState label="Loading registration..." />
      ) : savedSubs.length === 0 ? (
        <EmptyState title="No saved course package found for this student" />
      ) : (
        savedSubs.map((sub, i) => (
          <Card key={i}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                {sub.subject_name || sub.name}
              </Text>
              <Badge label={sub.paper_type || sub.category || 'COURSE'} tone="emerald" />
            </View>
            <InfoRow label="Code" value={sub.subject_code || sub.code} />
            <InfoRow label="Credits" value={sub.credits} />
          </Card>
        ))
      )}
    </ScrollView>
  );
}
