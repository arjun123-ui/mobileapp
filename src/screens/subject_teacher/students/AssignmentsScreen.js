import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { subjectTeacherService } from '../../../api/subjectTeacher';
import { useAuth } from '../../../context/AuthContext';
import { isMcaPgContext } from '../../../pages/pg/shared/isMcaPgScope';
import McaTeacherAssessmentsScreen from '../../pg/mca/McaTeacherAssessmentsScreen';
import {
  ActionButton,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InputField,
  LoadingState,
  SectionHeader,
  SelectorField,
} from '../../../components/ui/NativeUI';

export default function AssignmentsScreen() {
  const { user } = useAuth();
  const [subjects, setSubjects] = useState([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
  const [title, setTitle] = useState('Assignment 1');
  const [maxMarks, setMaxMarks] = useState('15');
  const [roster, setRoster] = useState([]);
  const [marksByStudent, setMarksByStudent] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    subjectTeacherService
      .getSubjectOptions()
      .then((res) => {
        const subs = Array.isArray(res?.subjects) ? res.subjects : [];
        setSubjects(subs);
        if (subs[0]?.assignment_id) setSelectedAssignmentId(String(subs[0].assignment_id));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const activeSubject = subjects.find((s) => String(s.assignment_id) === String(selectedAssignmentId));
  const isMca = Boolean(activeSubject && (activeSubject.is_mca_pg || isMcaPgContext({ user, contextData: activeSubject })));

  const loadData = useCallback(async () => {
    if (!selectedAssignmentId || isMca) return;
    try {
      setLoading(true);
      setError('');
      const [rosterRes, assignRes] = await Promise.all([
        subjectTeacherService.getSubjectRoster({ assignmentId: selectedAssignmentId }),
        subjectTeacherService.getSubjectAssignments(selectedAssignmentId).catch(() => []),
      ]);
      setRoster(Array.isArray(rosterRes?.roster) ? rosterRes.roster : []);
      const existing = Array.isArray(assignRes) ? assignRes[0] : null;
      if (existing?.title) setTitle(existing.title);
      if (existing?.max_marks) setMaxMarks(String(existing.max_marks));
      const map = {};
      (existing?.marks || []).forEach((m) => {
        map[String(m.enrollment || m.enrollment_id)] = String(m.marks_obtained ?? '');
      });
      setMarksByStudent(map);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load assignments.');
    } finally {
      setLoading(false);
    }
  }, [selectedAssignmentId, isMca]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (isMca) {
    return (
      <McaTeacherAssessmentsScreen
        kind="ASSIGNMENT"
        selectedAssignmentId={selectedAssignmentId}
        selectedSemester={activeSubject?.semester_number}
      />
    );
  }

  const handleSave = async (status) => {
    if (!selectedAssignmentId) return;
    try {
      setSaving(true);
      setError('');
      setNotice('');
      await subjectTeacherService.createSubjectAssignment({
        assignment_id: Number(selectedAssignmentId),
        title: title.trim() || 'Assignment 1',
        max_marks: Number(maxMarks) || 15,
        status,
        marks: roster.map((s) => ({
          enrollment: s.enrollment_id ?? s.id,
          marks_obtained: marksByStudent[String(s.enrollment_id ?? s.id)] === ''
            ? null
            : Number(marksByStudent[String(s.enrollment_id ?? s.id)]),
        })),
      });
      setNotice(status === 'SUBMITTED' ? 'Assignment marks submitted successfully.' : 'Draft saved.');
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to save assignment marks.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
    >
      <SectionHeader eyebrow="COURSEWORK" title="Assignment Marks" />
      <SelectorField
        label="Subject"
        value={selectedAssignmentId}
        options={subjects.map((s) => ({
          value: String(s.assignment_id),
          label: `${s.subject_code} · ${s.subject_name}`,
        }))}
        onChange={setSelectedAssignmentId}
      />
      <InputField label="Assignment Title" value={title} onChangeText={setTitle} />
      <InputField label="Max Marks" value={maxMarks} keyboardType="numeric" onChangeText={setMaxMarks} />

      {error ? <ErrorBanner message={error} onRetry={loadData} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      {loading ? (
        <LoadingState label="Loading student roster..." />
      ) : roster.length === 0 ? (
        <EmptyState title="No enrolled students" />
      ) : (
        <>
          {roster.map((st) => {
            const key = String(st.enrollment_id ?? st.id);
            return (
              <Card key={key}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text }}>
                  {st.student_name || st.full_name}
                </Text>
                <Text style={{ fontSize: 11, color: COLORS.textMuted, marginBottom: 6 }}>
                  Roll: {st.roll_number || '—'} · {st.department_code || ''}
                </Text>
                <InputField
                  label={`Marks (0 - ${maxMarks})`}
                  value={marksByStudent[key] || ''}
                  keyboardType="numeric"
                  onChangeText={(v) => setMarksByStudent((p) => ({ ...p, [key]: v }))}
                />
              </Card>
            );
          })}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><ActionButton label="Save Draft" variant="secondary" loading={saving} onPress={() => handleSave('DRAFT')} /></View>
            <View style={{ flex: 1 }}><ActionButton label="Submit Assignment" loading={saving} onPress={() => handleSave('SUBMITTED')} /></View>
          </View>
        </>
      )}
    </ScrollView>
  );
}
