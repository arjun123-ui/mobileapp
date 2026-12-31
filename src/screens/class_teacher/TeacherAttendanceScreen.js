import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { teacherService } from '../../api/teacherService';
import {
  ActionButton,
  Badge,
  Card,
  ChipBar,
  COLORS,
  EmptyState,
  ErrorBanner,
  InputField,
  LoadingState,
  SectionHeader,
  SelectorField,
} from '../../components/ui/NativeUI';

const STATUS_OPTS = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'];

export default function TeacherAttendanceScreen() {
  const todayISO = new Date().toISOString().split('T')[0];
  const [mode, setMode] = useState('daily'); // daily | lecture
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [selectedSemester, setSelectedSemester] = useState('');
  const [dailyStudents, setDailyStudents] = useState([]);
  const [dailyRecords, setDailyRecords] = useState({});
  const [subjectOptions, setSubjectOptions] = useState([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
  const [subjectRoster, setSubjectRoster] = useState([]);
  const [subjectRecords, setSubjectRecords] = useState({});
  const [isSubjectEditable, setIsSubjectEditable] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadDaily = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await teacherService.getDailyAttendanceSession({
        date: selectedDate,
        ...(selectedSemester ? { semester: selectedSemester } : {}),
      });
      const list = Array.isArray(res?.students) ? res.students : Array.isArray(res?.records) ? res.records : [];
      setDailyStudents(list);
      const map = {};
      list.forEach((s) => {
        const key = String(s.enrollment_id || s.id);
        map[key] = s.status || 'PRESENT';
      });
      setDailyRecords(map);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load daily attendance sheet.');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, selectedSemester]);

  const loadSubjectOptions = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await teacherService.getClassSubjectOptions(
        selectedSemester ? { semester: selectedSemester } : {}
      );
      const subs = Array.isArray(res?.subjects) ? res.subjects : [];
      setSubjectOptions(subs);
      if (subs[0]?.assignment_id && !selectedAssignmentId) {
        setSelectedAssignmentId(String(subs[0].assignment_id));
      }
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load class subject options.');
    } finally {
      setLoading(false);
    }
  }, [selectedSemester, selectedAssignmentId]);

  useEffect(() => {
    if (mode === 'daily') loadDaily();
    else loadSubjectOptions();
  }, [mode, loadDaily, loadSubjectOptions]);

  useEffect(() => {
    if (mode !== 'lecture' || !selectedAssignmentId) return;
    const opt = subjectOptions.find((o) => String(o.assignment_id) === String(selectedAssignmentId));
    setIsSubjectEditable(Boolean(opt?.is_editable ?? opt?.is_own_subject));
    teacherService
      .getSubjectRoster({ assignmentId: selectedAssignmentId, date: selectedDate })
      .then((res) => {
        const list = Array.isArray(res?.roster) ? res.roster : Array.isArray(res?.students) ? res.students : [];
        setSubjectRoster(list);
        const map = {};
        list.forEach((r) => {
          map[String(r.enrollment_id || r.id)] = r.status || 'PRESENT';
        });
        setSubjectRecords(map);
      })
      .catch(() => setSubjectRoster([]));
  }, [mode, selectedAssignmentId, selectedDate, subjectOptions]);

  const handleSaveDaily = async () => {
    try {
      setSaving(true);
      setNotice('');
      await teacherService.markDailyAttendanceSession({
        date: selectedDate,
        ...(selectedSemester ? { semester: selectedSemester } : {}),
        records: dailyStudents.map((s) => ({
          enrollment_id: s.enrollment_id || s.id,
          status: dailyRecords[String(s.enrollment_id || s.id)] || 'PRESENT',
        })),
      });
      setNotice('Daily attendance saved cleanly.');
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not save daily attendance.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLecture = async () => {
    if (!isSubjectEditable || !selectedAssignmentId) return;
    try {
      setSaving(true);
      setNotice('');
      await teacherService.submitAttendance({
        teacher_assignment: Number(selectedAssignmentId),
        date: selectedDate,
        records: subjectRoster.map((s) => ({
          enrollment: s.enrollment_id || s.id,
          status: subjectRecords[String(s.enrollment_id || s.id)] || 'PRESENT',
        })),
      });
      setNotice('Subject lecture attendance submitted.');
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not submit subject attendance.');
    } finally {
      setSaving(false);
    }
  };

  const activeList = mode === 'daily' ? dailyStudents : subjectRoster;
  const activeRecords = mode === 'daily' ? dailyRecords : subjectRecords;
  const setStatus = (id, status) => {
    if (mode === 'lecture' && !isSubjectEditable) return;
    if (mode === 'daily') setDailyRecords((p) => ({ ...p, [id]: status }));
    else setSubjectRecords((p) => ({ ...p, [id]: status }));
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={mode === 'daily' ? loadDaily : loadSubjectOptions} />}
    >
      <SectionHeader eyebrow="CLASS ATTENDANCE" title="Daily & Subject Roll Call" />
      <ChipBar
        options={[
          { value: 'daily', label: 'Daily Class Attendance' },
          { value: 'lecture', label: 'Subject Lecture View' },
        ]}
        value={mode}
        onChange={setMode}
      />

      <View style={{ marginTop: 10 }}>
        <InputField label="Date (YYYY-MM-DD)" value={selectedDate} onChangeText={setSelectedDate} />
        {mode === 'lecture' ? (
          <SelectorField
            label="Subject & Assigned Faculty"
            value={selectedAssignmentId}
            options={subjectOptions.map((o) => ({
              value: String(o.assignment_id),
              label: `${o.subject_name || o.name} (${o.is_editable || o.is_own_subject ? 'Your Subject' : 'View Only'})`,
            }))}
            onChange={setSelectedAssignmentId}
          />
        ) : null}
      </View>

      {error ? <ErrorBanner message={error} onRetry={mode === 'daily' ? loadDaily : loadSubjectOptions} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      {loading ? (
        <LoadingState label="Loading attendance sheet..." />
      ) : activeList.length === 0 ? (
        <EmptyState title="No students in roster for this date/subject" />
      ) : (
        <>
          {activeList.map((s) => {
            const key = String(s.enrollment_id || s.id);
            const cur = activeRecords[key] || 'PRESENT';
            return (
              <Card key={key}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text }}>
                  {s.student_name || s.full_name || s.name}
                </Text>
                <Text style={{ fontSize: 11, color: COLORS.textMuted, marginBottom: 8 }}>
                  Roll: {s.roll_number || '—'} · Adm: {s.admission_number || '—'}
                </Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {STATUS_OPTS.map((opt) => (
                    <TouchableOpacity
                      key={opt}
                      disabled={mode === 'lecture' && !isSubjectEditable}
                      onPress={() => setStatus(key, opt)}
                      style={[styles.stBtn, cur === opt && styles.stBtnActive]}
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
          {mode === 'daily' || isSubjectEditable ? (
            <ActionButton
              label={mode === 'daily' ? 'Save Daily Attendance' : 'Save Subject Attendance'}
              loading={saving}
              onPress={mode === 'daily' ? handleSaveDaily : handleSaveLecture}
            />
          ) : (
            <Badge label="Read-Only: Another teacher's subject" tone="amber" />
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  stBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
});
