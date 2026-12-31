import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import StudentDetailModal from './StudentDetailModal';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  InfoRow,
  SearchInput,
} from '../ui/NativeUI';

function getPctTone(pct) {
  if (pct === null || pct === undefined || Number.isNaN(Number(pct))) return 'slate';
  const val = Number(pct);
  if (val >= 75) return 'emerald';
  if (val >= 65) return 'amber';
  return 'rose';
}

export default function BatchStudentsAttendanceTable({
  department,
  batch,
  onBackToBatches,
}) {
  const [search, setSearch] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);

  const classTeacherName =
    batch?.class_teacher_name ||
    batch?.class_teacher?.full_name ||
    batch?.class_teacher?.name ||
    batch?.class_teacher?.username ||
    'Not Assigned';

  const classTeacherEmail = batch?.class_teacher?.email || batch?.class_teacher_email || '';

  const students = useMemo(() => {
    const rawList = Array.isArray(batch?.students) ? batch.students : [];
    const q = search.trim().toLowerCase();
    if (!q) return rawList;
    return rawList.filter((st) => {
      const name = st.full_name || st.name || '';
      const roll = st.roll_number || st.register_number || st.admission_number || '';
      return `${name} ${roll}`.toLowerCase().includes(q);
    });
  }, [batch, search]);

  return (
    <View style={{ gap: 10 }}>
      <Card>
        <View style={{ marginBottom: 8 }}>
          <ActionButton
            title={`← Back to ${department?.department_code || 'Department'} Batches`}
            variant="secondary"
            onPress={onBackToBatches}
          />
        </View>

        <Text style={styles.batchTitle}>{batch?.batch_label || batch?.name || 'Batch'}</Text>
        <View style={styles.metaRow}>
          {batch?.semester_label ? (
            <Badge label={batch.semester_label} tone="emerald" />
          ) : null}
          {batch?.as_on_date ? (
            <Badge label={`As on ${batch.as_on_date}`} tone="slate" />
          ) : null}
          {batch?.average_attendance_percentage !== undefined &&
          batch?.average_attendance_percentage !== null ? (
            <Badge
              label={`Batch Avg: ${Number(batch.average_attendance_percentage).toFixed(1)}%`}
              tone="emerald"
            />
          ) : null}
        </View>

        <View style={styles.teacherBox}>
          <Text style={styles.teacherEyebrow}>CLASS TEACHER</Text>
          <Text style={styles.teacherName}>{classTeacherName}</Text>
          {classTeacherEmail ? (
            <Text style={styles.teacherEmail}>{classTeacherEmail}</Text>
          ) : null}
        </View>
      </Card>

      <SearchInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search student name or roll no..."
      />

      <Text style={styles.countLabel}>
        Students &amp; Cumulative Attendance ({students.length}) · Tap a student for dossier
      </Text>

      {students.length === 0 ? (
        <EmptyState title="No students found for this batch" />
      ) : (
        students.map((st, index) => {
          const name = st.full_name || st.name || 'Student';
          const roll = st.roll_number || st.register_number || st.admission_number || '—';
          const presentDays = st.present_days ?? st.attended_sessions ?? null;
          const totalDays = st.total_days ?? st.total_sessions ?? null;
          const pct =
            st.attendance_percentage !== undefined && st.attendance_percentage !== null
              ? Number(st.attendance_percentage)
              : null;
          const tone = getPctTone(pct);
          const pctBarColor =
            tone === 'emerald'
              ? '#10b981'
              : tone === 'amber'
              ? '#f59e0b'
              : tone === 'rose'
              ? '#ef4444'
              : '#94a3b8';

          return (
            <TouchableOpacity
              key={st.id || st.enrollment_id || index}
              activeOpacity={0.8}
              onPress={() => setSelectedStudent(st)}
            >
              <Card>
                <View style={styles.studentTop}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.studentName}>
                      {index + 1}. {name}
                    </Text>
                    <Text style={styles.studentRoll}>Roll / Reg: {roll}</Text>
                  </View>
                  <Badge
                    label={pct !== null && !Number.isNaN(pct) ? `${pct.toFixed(1)}%` : '—'}
                    tone={tone}
                  />
                </View>

                {pct !== null && !Number.isNaN(pct) ? (
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.min(100, Math.max(0, pct))}%`,
                          backgroundColor: pctBarColor,
                        },
                      ]}
                    />
                  </View>
                ) : null}

                <InfoRow
                  label="Present / Total"
                  value={
                    presentDays !== null && totalDays !== null
                      ? `${presentDays} / ${totalDays}`
                      : '—'
                  }
                />
              </Card>
            </TouchableOpacity>
          );
        })
      )}

      <StudentDetailModal
        visible={Boolean(selectedStudent)}
        student={selectedStudent}
        departmentId={department?.department_id ?? department?.id}
        academicLevel={department?.academic_level || ''}
        semester={batch?.active_semester || batch?.semester_number || ''}
        onClose={() => setSelectedStudent(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  batchTitle: { fontSize: 16, fontWeight: '900', color: COLORS.text },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  teacherBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: COLORS.emeraldBg,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
  },
  teacherEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.primary,
    letterSpacing: 0.7,
  },
  teacherName: { fontSize: 13, fontWeight: '800', color: COLORS.text, marginTop: 2 },
  teacherEmail: { fontSize: 11, color: COLORS.textMuted, marginTop: 1 },
  countLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  studentTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  studentName: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  studentRoll: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: '#e2e8f0',
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: { height: '100%', borderRadius: 999 },
});
