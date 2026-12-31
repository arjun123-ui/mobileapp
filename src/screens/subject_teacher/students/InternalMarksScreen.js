import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { subjectTeacherService } from '../../../api/subjectTeacher';
import { useAuth } from '../../../context/AuthContext';
import { useLocation } from '../../../navigation/RouterContext';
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

export default function InternalMarksScreen() {
  const { user } = useAuth();
  const location = useLocation();
  const [subjects, setSubjects] = useState([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState(
    location.state?.assignmentId ? String(location.state.assignmentId) : ''
  );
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
        if (!selectedAssignmentId && subs[0]?.assignment_id) {
          setSelectedAssignmentId(String(subs[0].assignment_id));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const activeSubject = subjects.find((s) => String(s.assignment_id) === String(selectedAssignmentId));
  const isMba = Boolean(activeSubject && (activeSubject.is_mba_pg || isMbaPgContext({ user, contextData: activeSubject })));
  const isMca = Boolean(activeSubject && (activeSubject.is_mca_pg || isMcaPgContext({ user, contextData: activeSubject })));

  const loadMarks = useCallback(async () => {
    if (!selectedAssignmentId || isMba || isMca) return;
    try {
      setLoading(true);
      setError('');
      const [rosterRes, marksRes] = await Promise.all([
        subjectTeacherService.getSubjectRoster({ assignmentId: selectedAssignmentId }),
        subjectTeacherService.getInternalMarks(selectedAssignmentId).catch(() => null),
      ]);
      const list = Array.isArray(rosterRes?.roster) ? rosterRes.roster : [];
      setRoster(list);
      const rows = Array.isArray(marksRes) ? marksRes : marksRes?.results || marksRes?.marks || [];
      const map = {};
      rows.forEach((r) => {
        const key = String(r.enrollment_id ?? r.enrollment ?? '');
        if (key) {
          map[key] = {
            lecture_sa: String(r.lecture_sa ?? ''),
            lecture_fa: String(r.lecture_fa ?? ''),
            practical_sa: String(r.practical_sa ?? ''),
            practical_fa: String(r.practical_fa ?? ''),
          };
        }
      });
      setMarksByStudent(map);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load internal marks.');
    } finally {
      setLoading(false);
    }
  }, [selectedAssignmentId, isMba, isMca]);

  useEffect(() => {
    loadMarks();
  }, [loadMarks]);

  if (isMba) {
    return (
      <MbaTeacherMarksEntryScreen
        mode="CA"
        subjects={subjects}
        selectedAssignmentId={selectedAssignmentId}
        onSubjectChange={setSelectedAssignmentId}
      />
    );
  }
  if (isMca) {
    return (
      <McaTeacherMarksEntryScreen
        mode="CA"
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
      await subjectTeacherService.saveInternalMarks({
        assignment_id: Number(selectedAssignmentId),
        status,
        marks: roster.map((s) => {
          const eid = s.enrollment_id ?? s.id;
          const row = marksByStudent[String(eid)] || {};
          return {
            enrollment: eid,
            lecture_sa: row.lecture_sa === '' ? null : Number(row.lecture_sa),
            lecture_fa: row.lecture_fa === '' ? null : Number(row.lecture_fa),
            practical_sa: row.practical_sa === '' ? null : Number(row.practical_sa),
            practical_fa: row.practical_fa === '' ? null : Number(row.practical_fa),
          };
        }),
      });
      setNotice(status === 'SUBMITTED' ? 'Internal marks submitted successfully.' : 'Draft saved.');
      await loadMarks();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to save internal marks.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadMarks} />}
    >
      <SectionHeader eyebrow="CONTINUOUS ASSESSMENT" title="CCA / Internal Marks" />
      <SelectorField
        label="Subject"
        value={selectedAssignmentId}
        options={subjects.map((s) => ({
          value: String(s.assignment_id),
          label: `${s.subject_code} · ${s.subject_name}`,
        }))}
        onChange={setSelectedAssignmentId}
      />
      {error ? <ErrorBanner message={error} onRetry={loadMarks} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      {loading ? (
        <LoadingState label="Loading internal marks sheet..." />
      ) : roster.length === 0 ? (
        <EmptyState title="No enrolled students found" />
      ) : (
        <>
          {roster.map((st) => {
            const key = String(st.enrollment_id ?? st.id);
            const row = marksByStudent[key] || { lecture_sa: '', lecture_fa: '', practical_sa: '', practical_fa: '' };
            return (
              <Card key={key}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text }}>
                  {st.student_name || st.full_name}
                </Text>
                <Text style={{ fontSize: 11, color: COLORS.textMuted, marginBottom: 8 }}>
                  Roll: {st.roll_number || '—'} · {st.department_code || ''}
                </Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <InputField
                      label="SA"
                      value={row.lecture_sa}
                      keyboardType="numeric"
                      onChangeText={(v) =>
                        setMarksByStudent((p) => ({ ...p, [key]: { ...row, lecture_sa: v } }))
                      }
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <InputField
                      label="FA"
                      value={row.lecture_fa}
                      keyboardType="numeric"
                      onChangeText={(v) =>
                        setMarksByStudent((p) => ({ ...p, [key]: { ...row, lecture_fa: v } }))
                      }
                    />
                  </View>
                </View>
              </Card>
            );
          })}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><ActionButton label="Save Draft" variant="secondary" loading={saving} onPress={() => handleSave('DRAFT')} /></View>
            <View style={{ flex: 1 }}><ActionButton label="Submit Marks" loading={saving} onPress={() => handleSave('SUBMITTED')} /></View>
          </View>
        </>
      )}
    </ScrollView>
  );
}
