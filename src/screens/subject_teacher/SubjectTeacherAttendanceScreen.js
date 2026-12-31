import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { subjectTeacherService } from '../../api/subjectTeacher';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InputField,
  LoadingState,
  SearchInput,
  SectionHeader,
  SelectorField,
} from '../../components/ui/NativeUI';

const STATUS_OPTS = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'];

export default function SubjectTeacherAttendanceScreen() {
  const todayISO = new Date().toISOString().split('T')[0];
  const [date, setDate] = useState(todayISO);
  const [periodNumber, setPeriodNumber] = useState('1');
  const [subjects, setSubjects] = useState([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
  const [roster, setRoster] = useState([]);
  const [records, setRecords] = useState({});
  const [sessionId, setSessionId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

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

  const loadRoster = useCallback(async () => {
    if (!selectedAssignmentId) return;
    try {
      setLoading(true);
      setError('');
      const res = await subjectTeacherService.getSubjectRoster({
        assignmentId: selectedAssignmentId,
        date,
        periodNumber,
      });
      setSessionId(res?.session_id || null);
      const list = Array.isArray(res?.roster) ? res.roster : Array.isArray(res?.students) ? res.students : [];
      setRoster(list);
      const map = {};
      list.forEach((s) => {
        const key = String(s.enrollment_id || s.id);
        map[key] = s.status || 'PRESENT';
      });
      setRecords(map);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load student roster.');
    } finally {
      setLoading(false);
    }
  }, [selectedAssignmentId, date, periodNumber]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  const handleSave = async () => {
    if (!selectedAssignmentId) return;
    try {
      setSaving(true);
      setError('');
      setNotice('');
      const payload = {
        teacher_assignment: Number(selectedAssignmentId),
        date,
        period_number: Number(periodNumber) || 1,
        records: roster.map((s) => ({
          enrollment: s.enrollment_id || s.id,
          status: records[String(s.enrollment_id || s.id)] || 'PRESENT',
        })),
      };
      if (sessionId) {
        await subjectTeacherService.updateAttendanceSession(sessionId, payload);
        setNotice('Attendance session updated cleanly.');
      } else {
        await subjectTeacherService.createAttendanceSession(payload);
        setNotice('Attendance session saved cleanly.');
      }
      await loadRoster();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not save attendance.');
    } finally {
      setSaving(false);
    }
  };

  const filteredRoster = roster.filter((s) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return `${s.student_name || s.full_name || ''} ${s.roll_number || ''} ${s.department_name || ''}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadRoster} />}
    >
      <SectionHeader eyebrow="PERIOD ATTENDANCE" title="Subject Attendance" />

      <SelectorField
        label="Subject"
        value={selectedAssignmentId}
        options={subjects.map((s) => ({
          value: String(s.assignment_id),
          label: `${s.subject_code} · ${s.subject_name} (${s.class_name || ''})`,
        }))}
        onChange={setSelectedAssignmentId}
      />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 2 }}>
          <InputField label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} />
        </View>
        <View style={{ flex: 1 }}>
          <SelectorField
            label="Period"
            value={periodNumber}
            options={[1, 2, 3, 4, 5, 6, 7].map((p) => ({ value: String(p), label: `P${p}` }))}
            onChange={setPeriodNumber}
          />
        </View>
      </View>

      <SearchInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search student or home dept..." />

      {error ? <ErrorBanner message={error} onRetry={loadRoster} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder, marginTop: 8 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      <View style={{ marginTop: 10 }}>
        {loading ? (
          <LoadingState label="Loading enrolled students..." />
        ) : filteredRoster.length === 0 ? (
          <EmptyState title="No enrolled students found for this subject" />
        ) : (
          <>
            {filteredRoster.map((s) => {
              const key = String(s.enrollment_id || s.id);
              const cur = records[key] || 'PRESENT';
              return (
                <Card key={key}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                      {s.student_name || s.full_name}
                    </Text>
                    {s.department_code ? <Badge label={s.department_code} tone="sky" /> : null}
                  </View>
                  <Text style={{ fontSize: 11, color: COLORS.textMuted, marginBottom: 8 }}>
                    Roll: {s.roll_number || '—'} · Adm: {s.admission_number || '—'}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {STATUS_OPTS.map((opt) => (
                      <TouchableOpacity
                        key={opt}
                        onPress={() => setRecords((p) => ({ ...p, [key]: opt }))}
                        style={[styles.btnOpt, cur === opt && styles.btnOptActive]}
                      >
                        <Text style={{ fontSize: 10, fontWeight: '800', color: cur === opt ? '#fff' : COLORS.text }}>
                          {opt}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </Card>
              );
            })}
            <ActionButton
              label={sessionId ? 'Update Attendance Session' : 'Submit Attendance Session'}
              loading={saving}
              onPress={handleSave}
            />
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  btnOpt: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  btnOptActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
});
