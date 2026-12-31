import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import mcaBasketService from '../../../api/pg/mcaBasketService';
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
} from '../../../components/ui/NativeUI';

export default function McaTeacherMarksEntryScreen({
  mode = 'CA',
  subjects = [],
  selectedAssignmentId = '',
  selectedSemester = '',
  onSubjectChange,
}) {
  const [entryMode, setEntryMode] = useState(String(mode).toUpperCase() === 'ESA' ? 'ESA' : 'CA');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [payload, setPayload] = useState(null);
  const [rowsByStudent, setRowsByStudent] = useState({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadMarks = useCallback(async () => {
    if (!selectedAssignmentId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      const res = await mcaBasketService.getSubjectMarks({
        assignment_id: selectedAssignmentId,
        ...(selectedSemester ? { semester: selectedSemester } : {}),
      });
      setPayload(res);
      const map = {};
      (res?.roster || []).forEach((st) => {
        map[st.student_id] = {
          ca_marks: st.ca_marks ?? '',
          ese_marks: st.ese_marks ?? '',
          skill_result: st.skill_result || 'PENDING',
          is_absent: Boolean(st.is_absent),
        };
      });
      setRowsByStudent(map);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load PG MCA marks.');
    } finally {
      setLoading(false);
    }
  }, [selectedAssignmentId, selectedSemester]);

  useEffect(() => {
    loadMarks();
  }, [loadMarks]);

  const isSkill = payload?.subject?.paper_mode === 'SKILL_ENHANCEMENT';
  const roster = Array.isArray(payload?.roster) ? payload.roster : [];

  const handleSave = async (status) => {
    if (!selectedAssignmentId) return;
    try {
      setSaving(true);
      setError('');
      setNotice('');
      const entries = roster.map((r) => {
        const st = rowsByStudent[r.student_id] || {};
        if (isSkill) {
          return {
            student_id: r.student_id,
            skill_result: st.skill_result || 'PENDING',
            is_absent: Boolean(st.is_absent),
          };
        }
        return {
          student_id: r.student_id,
          is_absent: Boolean(st.is_absent),
          ...(entryMode === 'CA'
            ? { ca_marks: st.ca_marks === '' ? null : Number(st.ca_marks) }
            : { ese_marks: st.ese_marks === '' ? null : Number(st.ese_marks) }),
        };
      });
      const res = await mcaBasketService.saveSubjectMarks({
        assignment_id: selectedAssignmentId,
        semester: payload?.semester || selectedSemester || undefined,
        entry_mode: entryMode,
        status,
        entries,
      });
      setNotice(res?.detail || `PG MCA ${entryMode} marks (${status}) saved.`);
      await loadMarks();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to save PG MCA marks.');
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
      <SectionHeader
        eyebrow="PG MCA MARKS"
        title={payload?.subject?.name || 'MCA Marks Entry'}
        subtitle={payload?.subject?.code || ''}
      />

      {subjects.length > 0 && onSubjectChange ? (
        <SelectorField
          label="Subject"
          value={String(selectedAssignmentId)}
          options={subjects.map((s) => ({
            value: String(s.assignment_id || s.id),
            label: `${s.subject_code} · ${s.subject_name}`,
          }))}
          onChange={onSubjectChange}
        />
      ) : null}

      {!isSkill ? (
        <ChipBar
          options={[
            { value: 'CA', label: 'CA Marks' },
            { value: 'ESA', label: 'ESA Marks' },
          ]}
          value={entryMode}
          onChange={setEntryMode}
        />
      ) : null}

      {error ? <ErrorBanner message={error} onRetry={loadMarks} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder, marginTop: 8 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      <View style={{ marginTop: 10 }}>
        {loading ? (
          <LoadingState label="Loading PG MCA marks grid..." />
        ) : roster.length === 0 ? (
          <EmptyState title="No enrolled PG MCA students found" />
        ) : (
          <>
            {roster.map((st) => {
              const row = rowsByStudent[st.student_id] || {};
              return (
                <Card key={st.student_id}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text }}>
                        {st.student_name || st.full_name}
                      </Text>
                      <Text style={{ fontSize: 11, color: COLORS.textMuted }}>Roll: {st.roll_number || '—'}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() =>
                        setRowsByStudent((p) => ({
                          ...p,
                          [st.student_id]: { ...row, is_absent: !row.is_absent },
                        }))
                      }
                    >
                      <Badge label={row.is_absent ? 'Absent (Ab)' : 'Present'} tone={row.is_absent ? 'rose' : 'emerald'} />
                    </TouchableOpacity>
                  </View>
                  {isSkill ? (
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {['P', 'F', 'PENDING'].map((opt) => (
                        <TouchableOpacity
                          key={opt}
                          onPress={() =>
                            setRowsByStudent((p) => ({ ...p, [st.student_id]: { ...row, skill_result: opt } }))
                          }
                          style={[styles.btnOpt, row.skill_result === opt && styles.btnOptActive]}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '800', color: row.skill_result === opt ? '#fff' : COLORS.text }}>
                            {opt}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : !row.is_absent ? (
                    <InputField
                      label={entryMode === 'CA' ? 'CA Marks' : 'ESA Marks'}
                      value={String(entryMode === 'CA' ? row.ca_marks ?? '' : row.ese_marks ?? '')}
                      keyboardType="numeric"
                      onChangeText={(val) =>
                        setRowsByStudent((p) => ({
                          ...p,
                          [st.student_id]: {
                            ...row,
                            [entryMode === 'CA' ? 'ca_marks' : 'ese_marks']: val,
                          },
                        }))
                      }
                    />
                  ) : null}
                </Card>
              );
            })}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}><ActionButton label="Save Draft" variant="secondary" loading={saving} onPress={() => handleSave('DRAFT')} /></View>
              <View style={{ flex: 1 }}><ActionButton label="Submit & Sync" loading={saving} onPress={() => handleSave('SUBMITTED')} /></View>
            </View>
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
