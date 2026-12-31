import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { subjectTeacherService } from '../../../api/subjectTeacher';
import { useAuth } from '../../../context/AuthContext';
import { isMbaPgContext } from '../../../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../../../pages/pg/shared/isMcaPgScope';
import MbaTeacherMarksEntryScreen from '../../pg/mba/MbaTeacherMarksEntryScreen';
import McaTeacherMarksEntryScreen from '../../pg/mca/McaTeacherMarksEntryScreen';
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

export default function UniversityPracticalScreen() {
  const { user } = useAuth();
  const [subjects, setSubjects] = useState([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
  const [roster, setRoster] = useState([]);
  const [theoryByStudent, setTheoryByStudent] = useState({});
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
  const isMba = Boolean(activeSubject && (activeSubject.is_mba_pg || isMbaPgContext({ user, contextData: activeSubject })));
  const isMca = Boolean(activeSubject && (activeSubject.is_mca_pg || isMcaPgContext({ user, contextData: activeSubject })));

  const loadEse = useCallback(async () => {
    if (!selectedAssignmentId || isMba || isMca) return;
    try {
      setLoading(true);
      setError('');
      const [rosterRes, termRes] = await Promise.all([
        subjectTeacherService.getSubjectRoster({ assignmentId: selectedAssignmentId }),
        subjectTeacherService.getTermResults(selectedAssignmentId).catch(() => null),
      ]);
      setRoster(Array.isArray(rosterRes?.roster) ? rosterRes.roster : []);
      const rows = Array.isArray(termRes?.theory_results)
        ? termRes.theory_results
        : Array.isArray(termRes?.results)
        ? termRes.results
        : [];
      const map = {};
      rows.forEach((r) => {
        const key = String(r.enrollment_id ?? r.enrollment ?? '');
        if (key) map[key] = String(r.marks ?? r.total ?? '');
      });
      setTheoryByStudent(map);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load ESE marks.');
    } finally {
      setLoading(false);
    }
  }, [selectedAssignmentId, isMba, isMca]);

  useEffect(() => {
    loadEse();
  }, [loadEse]);

  if (isMba) {
    return (
      <MbaTeacherMarksEntryScreen
        mode="ESA"
        subjects={subjects}
        selectedAssignmentId={selectedAssignmentId}
        onSubjectChange={setSelectedAssignmentId}
      />
    );
  }
  if (isMca) {
    return (
      <McaTeacherMarksEntryScreen
        mode="ESA"
        subjects={subjects}
        selectedAssignmentId={selectedAssignmentId}
        selectedSemester={activeSubject?.semester_number}
        onSubjectChange={setSelectedAssignmentId}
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
        status,
        results: roster.map((s) => ({
          enrollment: s.enrollment_id ?? s.id,
          marks: theoryByStudent[String(s.enrollment_id ?? s.id)] === ''
            ? null
            : Number(theoryByStudent[String(s.enrollment_id ?? s.id)]),
        })),
      });
      setNotice(status === 'SUBMITTED' ? 'ESE marks submitted cleanly.' : 'Draft saved.');
      await loadEse();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to save ESE marks.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadEse} />}
    >
      <SectionHeader eyebrow="UNIVERSITY / END SEMESTER" title="ESE Theory & Practical Marks" />
      <SelectorField
        label="Subject"
        value={selectedAssignmentId}
        options={subjects.map((s) => ({
          value: String(s.assignment_id),
          label: `${s.subject_code} · ${s.subject_name}`,
        }))}
        onChange={setSelectedAssignmentId}
      />
      {error ? <ErrorBanner message={error} onRetry={loadEse} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      {loading ? (
        <LoadingState label="Loading ESE roster..." />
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
                  label="ESE Marks"
                  value={theoryByStudent[key] || ''}
                  keyboardType="numeric"
                  onChangeText={(v) => setTheoryByStudent((p) => ({ ...p, [key]: v }))}
                />
              </Card>
            );
          })}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><ActionButton label="Save Draft" variant="secondary" loading={saving} onPress={() => handleSave('DRAFT')} /></View>
            <View style={{ flex: 1 }}><ActionButton label="Submit ESE" loading={saving} onPress={() => handleSave('SUBMITTED')} /></View>
          </View>
        </>
      )}
    </ScrollView>
  );
}
