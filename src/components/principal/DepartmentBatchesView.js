import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { principalService } from '../../api/principalService';
import BatchStudentsAttendanceTable from './BatchStudentsAttendanceTable';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  LoadingState,
  SectionHeader,
} from '../ui/NativeUI';

const getBatchKey = (batch, idx) =>
  String(batch?.id ?? batch?.batch_id ?? batch?.batch_code ?? `batch-${idx}`);

export default function DepartmentBatchesView({ department, onClose }) {
  const [departmentSummary, setDepartmentSummary] = useState(null);
  const [batches, setBatches] = useState([]);
  const [selectedBatchKey, setSelectedBatchKey] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const deptId = department?.department_id ?? department?.id;

  const loadDepartmentBatches = useCallback(async () => {
    if (!deptId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      setSelectedBatchKey(null);
      const data = await principalService.getDepartmentBatchesOverview(deptId);
      setDepartmentSummary(data?.department || null);
      const rawList = Array.isArray(data?.batches)
        ? data.batches
        : Array.isArray(data)
        ? data
        : [];
      setBatches(rawList);
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          'Failed to load active batches for this department.'
      );
      setBatches([]);
    } finally {
      setLoading(false);
    }
  }, [deptId]);

  useEffect(() => {
    loadDepartmentBatches();
  }, [loadDepartmentBatches]);

  if (!department) return null;

  const selectedBatch =
    batches.find((b, idx) => getBatchKey(b, idx) === selectedBatchKey) || null;

  const totalStu =
    departmentSummary?.total_students ?? department.total_students ?? null;

  return (
    <View style={{ gap: 10 }}>
      <SectionHeader
        eyebrow={`ACTIVE BATCHES · ${departmentSummary?.code || department.department_code || 'DEPT'}`}
        title={departmentSummary?.name || department.department_name || 'Department Batches'}
        subtitle={totalStu !== null ? `${totalStu} Enrolled Students` : 'Cumulative cohort attendance'}
        rightElement={
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <ActionButton
              title="Refresh"
              variant="outline"
              onPress={loadDepartmentBatches}
              loading={loading}
            />
            {onClose ? (
              <ActionButton title="Close" variant="secondary" onPress={onClose} />
            ) : null}
          </View>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={loadDepartmentBatches} /> : null}

      {loading ? (
        <LoadingState message="Loading active department batches..." />
      ) : batches.length === 0 ? (
        <EmptyState
          title="No active batches enabled"
          subtitle="Enable semesters for this department in Admin Batch Management to see active cohorts."
        />
      ) : selectedBatch ? (
        <BatchStudentsAttendanceTable
          department={department}
          batch={selectedBatch}
          onBackToBatches={() => setSelectedBatchKey(null)}
        />
      ) : (
        batches.map((b, idx) => {
          const key = getBatchKey(b, idx);
          const teacherName =
            b.class_teacher_name ||
            b.class_teacher?.full_name ||
            b.class_teacher?.name ||
            b.class_teacher?.username ||
            'Not Assigned';
          const studentCount = Array.isArray(b.students)
            ? b.students.length
            : Number(b.total_students ?? b.student_count ?? 0);

          return (
            <TouchableOpacity key={key} activeOpacity={0.8} onPress={() => setSelectedBatchKey(key)}>
              <Card>
                <View style={styles.batchHeader}>
                  <Text style={styles.batchName}>
                    {b.batch_label || b.name || `Batch ${idx + 1}`}
                  </Text>
                  <Badge
                    label={b.year_label || b.semester_label || `Batch ${idx + 1}`}
                    tone="emerald"
                  />
                </View>
                <InfoRow label="Class Teacher" value={teacherName} />
                <InfoRow label="Students" value={studentCount} />
                {b.semester_label ? (
                  <InfoRow label="Semesters" value={b.semester_label} />
                ) : null}
                {b.average_attendance_percentage !== undefined &&
                b.average_attendance_percentage !== null ? (
                  <InfoRow
                    label="Avg Attendance"
                    value={`${Number(b.average_attendance_percentage).toFixed(1)}%`}
                  />
                ) : null}
                <Badge label="Inspect Batch Attendance →" tone="sky" style={{ marginTop: 8 }} />
              </Card>
            </TouchableOpacity>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  batchHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  batchName: { fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 },
});
