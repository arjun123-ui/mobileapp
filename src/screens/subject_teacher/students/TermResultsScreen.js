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

export default function TermResultsScreen() {
  const { user } = useAuth();
  const [subjects, setSubjects] = useState([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
  const [examTitle, setExamTitle] = useState('Model Exam');
  const [maxMarks, setMaxMarks] = useState('20');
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
      const [rosterRes, termRes] = await Promise.all([
        subjectTeacherService.getSubjectRoster({ assignmentId: selectedAssignmentId }),
        subjectTeacherService.getTermResults(selectedAssignmentId).catch(() => null),
      ]);
      setRoster(Array.isArray(rosterRes?.roster) ? rosterRes.roster : []);
      if (termRes?.max_marks) setMaxMarks(String(termRes.max_marks));
      const rows = Array.isArray(termRes?.results)
        ? termRes.results
        : Array.isArray(termRes?.term_results)
        ? termRes.term_results
        : [];
      const map = {};
      rows.forEach((r) => {
        const key = String(r.enrollment_id ?? r.enrollment ?? '');
        if (key) map[key] = String(r.marks_obtained ?? r.marks ?? '');
      });
      setMarksByStudent(map);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load model exam marks.');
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
        kind="MODEL_EXAM"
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
      await subjectTeacherService.saveTermResults({
        assignment_id: Number(selectedAssignmentId),
        title: examTitle.trim() || 'Model Exam',
        max_marks: Number(maxMarks) || 20,
        status,
        entries: roster.map((s) => ({
          enrollment_id: s.enrollment_id ?? s.id,
          enrollment: s.enrollment_id ?? s.id,
          marks_obtained:
            marksByStudent[String(s.enrollment_id ?? s.id)] === ''
              ? null
              : Number(marksByStudent[String(s.enrollment_id ?? s.id)]),
        })),
      });
      setNotice(
        status === 'SUBMITTED'
          ? 'Term exam results submitted and synced.'
          : 'Term exam draft saved cleanly.'
      );
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not save term exam marks.');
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
      <SectionHeader eyebrow="MODEL / TERM EXAM" title="Term Exam Results" />
      <SelectorField
        label="Subject"
        value={selectedAssignmentId}
        options={subjects.map((s) => ({
          value: String(s.assignment_id),
          label: `${s.subject_code} · ${s.subject_name}`,
        }))}
        onChange={setSelectedAssignmentId}
      />
      <InputField label="Exam Title" value={examTitle} onChangeText={setExamTitle} />
      <InputField label="Max Marks" value={maxMarks} keyboardType="numeric" onChangeText={setMaxMarks} />

      {error ? <ErrorBanner message={error} onRetry={loadData} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      {loading ? (
        <LoadingState label="Loading model exam roster..." />
      ) : roster.length === 0 ? (
        <EmptyState title="No enrolled students found" />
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
            <View style={{ flex: 1 }}><ActionButton label="Save Marks Draft" variant="secondary" loading={saving} onPress={() => handleSave('DRAFT')} /></View>
            <View style={{ flex: 1 }}><ActionButton label="Submit Marks" loading={saving} onPress={() => handleSave('SUBMITTED')} /></View>
          </View>
        </>
      )}
    </ScrollView>
  );
}
