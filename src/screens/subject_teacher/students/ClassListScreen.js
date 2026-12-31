import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { subjectTeacherService } from '../../../api/subjectTeacher';
import mcaBasketService from '../../../api/pg/mcaBasketService';
import { useAuth } from '../../../context/AuthContext';
import { isMcaPgContext } from '../../../pages/pg/shared/isMcaPgScope';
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

export default function ClassListScreen() {
  const { user } = useAuth();
  const [subjects, setSubjects] = useState([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
  const [roster, setRoster] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSubjects = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await subjectTeacherService.getSubjectOptions();
      const subs = Array.isArray(res?.subjects) ? res.subjects : [];
      setSubjects(subs);
      if (subs[0]?.assignment_id && !selectedAssignmentId) {
        setSelectedAssignmentId(String(subs[0].assignment_id));
      }
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load assigned subjects.');
    } finally {
      setLoading(false);
    }
  }, [selectedAssignmentId]);

  useEffect(() => {
    loadSubjects();
  }, []);

  const activeSubject = subjects.find((s) => String(s.assignment_id) === String(selectedAssignmentId));
  const isMca = Boolean(activeSubject && (activeSubject.is_mca_pg || isMcaPgContext({ user, contextData: activeSubject })));

  const loadRoster = useCallback(async () => {
    if (!selectedAssignmentId) return;
    try {
      setLoading(true);
      setError('');
      const res = isMca
        ? await mcaBasketService.getSubjectRoster({ assignment_id: selectedAssignmentId })
        : await subjectTeacherService.getSubjectRoster({ assignmentId: selectedAssignmentId });
      const list = Array.isArray(res?.roster) ? res.roster : Array.isArray(res?.students) ? res.students : [];
      setRoster(list);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load class roster.');
    } finally {
      setLoading(false);
    }
  }, [selectedAssignmentId, isMca]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  const filtered = roster.filter((s) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return `${s.student_name || s.full_name || ''} ${s.roll_number || ''} ${s.admission_number || ''} ${s.department_code || ''}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadRoster} />}
    >
      <SectionHeader eyebrow="ENROLLED STUDENTS" title={`Subject Class List (${filtered.length})`} />

      <SelectorField
        label="Subject"
        value={selectedAssignmentId}
        options={subjects.map((s) => ({
          value: String(s.assignment_id),
          label: `${s.subject_code} · ${s.subject_name} (${s.class_name || ''})`,
        }))}
        onChange={setSelectedAssignmentId}
      />
      <SearchInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search name, roll, or dept..." />

      {error ? <ErrorBanner message={error} onRetry={loadRoster} /> : null}

      <View style={{ marginTop: 10 }}>
        {loading ? (
          <LoadingState label="Loading enrolled students..." />
        ) : filtered.length === 0 ? (
          <EmptyState title="No enrolled students found for this subject" />
        ) : (
          filtered.map((s, idx) => (
            <Card key={s.enrollment_id || s.student_id || idx}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                  {s.student_name || s.full_name || s.name}
                </Text>
                {s.department_code ? <Badge label={s.department_code} tone="sky" /> : null}
              </View>
              <InfoRow label="Roll / Admission" value={`${s.roll_number || '—'} · ${s.admission_number || '—'}`} />
              <InfoRow label="Attendance" value={s.attendance_percentage != null ? `${Number(s.attendance_percentage).toFixed(1)}%` : '—'} />
            </Card>
          ))
        )}
      </View>
    </ScrollView>
  );
}
