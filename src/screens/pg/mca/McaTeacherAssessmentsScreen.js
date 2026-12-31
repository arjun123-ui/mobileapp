import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import mcaBasketService from '../../../api/pg/mcaBasketService';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InputField,
  LoadingState,
  SectionHeader,
} from '../../../components/ui/NativeUI';

export default function McaTeacherAssessmentsScreen({
  kind = 'ASSIGNMENT',
  selectedAssignmentId = '',
  selectedSemester = '',
}) {
  const isModel = String(kind).toUpperCase() === 'MODEL_EXAM';
  const [title, setTitle] = useState(isModel ? 'MCA Model Exam' : 'MCA Assignment 1');
  const [maxMarks, setMaxMarks] = useState('25');
  const [roster, setRoster] = useState([]);
  const [rows, setRows] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(async () => {
    if (!selectedAssignmentId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      const res = await mcaBasketService.getAssessments({
        assignment_id: selectedAssignmentId,
        kind: isModel ? 'MODEL_EXAM' : 'ASSIGNMENT',
        ...(selectedSemester ? { semester: selectedSemester } : {}),
      });
      const list = Array.isArray(res?.roster) ? res.roster : [];
      setRoster(list);
      if (res?.max_marks) setMaxMarks(String(res.max_marks));
      const map = {};
      list.forEach((st) => {
        map[st.student_id] = {
          marks_obtained: st.marks_obtained ?? '',
          is_absent: Boolean(st.is_absent),
          remarks: st.remarks || '',
        };
      });
      setRows(map);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load PG MCA assessments.');
    } finally {
      setLoading(false);
    }
  }, [selectedAssignmentId, isModel, selectedSemester]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (status) => {
    try {
      setSaving(true);
      setError('');
      await mcaBasketService.saveAssessments({
        assignment_id: selectedAssignmentId,
        kind: isModel ? 'MODEL_EXAM' : 'ASSIGNMENT',
        title,
        max_marks: Number(maxMarks) || 25,
        status,
        entries: roster.map((st) => {
          const r = rows[st.student_id] || {};
          return {
            student_id: st.student_id,
            marks_obtained: r.marks_obtained === '' ? null : Number(r.marks_obtained),
            is_absent: Boolean(r.is_absent),
            remarks: r.remarks || '',
          };
        }),
      });
      setNotice(`${isModel ? 'Model Exam' : 'Assignment'} marks (${status}) saved.`);
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to save assessment.');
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
      <SectionHeader
        eyebrow="PG MCA ASSESSMENT"
        title={isModel ? 'MCA Model Exam' : 'MCA Assignments'}
      />

      <InputField label="Title" value={title} onChangeText={setTitle} />
      <InputField label="Max Marks" value={maxMarks} keyboardType="numeric" onChangeText={setMaxMarks} />

      {error ? <ErrorBanner message={error} onRetry={loadData} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      {loading ? (
        <LoadingState label="Loading enrolled students..." />
      ) : roster.length === 0 ? (
        <EmptyState title="No enrolled students" />
      ) : (
        <>
          {roster.map((st) => {
            const r = rows[st.student_id] || {};
            return (
              <Card key={st.student_id}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                    {st.student_name || st.full_name}
                  </Text>
                  <TouchableOpacity
                    onPress={() =>
                      setRows((p) => ({ ...p, [st.student_id]: { ...r, is_absent: !r.is_absent } }))
                    }
                  >
                    <Badge label={r.is_absent ? 'Absent' : 'Present'} tone={r.is_absent ? 'rose' : 'emerald'} />
                  </TouchableOpacity>
                </View>
                {!r.is_absent ? (
                  <InputField
                    label={`Marks (0 - ${maxMarks})`}
                    value={String(r.marks_obtained ?? '')}
                    keyboardType="numeric"
                    onChangeText={(v) =>
                      setRows((p) => ({ ...p, [st.student_id]: { ...r, marks_obtained: v } }))
                    }
                  />
                ) : null}
              </Card>
            );
          })}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><ActionButton label="Save Draft" variant="secondary" loading={saving} onPress={() => handleSave('DRAFT')} /></View>
            <View style={{ flex: 1 }}><ActionButton label="Submit" loading={saving} onPress={() => handleSave('SUBMITTED')} /></View>
          </View>
        </>
      )}
    </ScrollView>
  );
}
