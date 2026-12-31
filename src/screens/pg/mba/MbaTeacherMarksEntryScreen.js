import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import mbaBasketService from '../../../api/pg/mbaBasketService';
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

export default function MbaTeacherMarksEntryScreen({
  mode = 'CA',
  subjects = [],
  selectedAssignmentId = '',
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
      const res = await mbaBasketService.getSubjectMarks({ assignment_id: selectedAssignmentId });
      setPayload(res);
      const map = {};
      (res?.roster || []).forEach((st) => {
        map[st.student_id] = {
          ca_marks: st.ca_marks ?? '',
          ese_marks: st.ese_marks ?? '',
          mooc_status: st.mooc_status || 'PENDING',
        };
      });
      setRowsByStudent(map);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load PG MBA marks.');
    } finally {
      setLoading(false);
    }
  }, [selectedAssignmentId]);

  useEffect(() => {
    loadMarks();
  }, [loadMarks]);

  const evalType = payload?.subject?.evaluation_type || 'STANDARD_100';
  const isMooc = evalType === 'MOOC_PASS_ONLY';
  const roster = Array.isArray(payload?.roster) ? payload.roster : [];

  const handleSave = async (actionMode) => {
    if (!selectedAssignmentId) return;
    try {
      setSaving(true);
      setError('');
      setNotice('');
      const marks = roster.map((st) => {
        const r = rowsByStudent[st.student_id] || {};
        if (isMooc) return { student_id: st.student_id, mooc_status: r.mooc_status || 'PENDING' };
        if (entryMode === 'CA') {
          return { student_id: st.student_id, ca_marks: r.ca_marks === '' ? null : Number(r.ca_marks) };
        }
        return { student_id: st.student_id, ese_marks: r.ese_marks === '' ? null : Number(r.ese_marks) };
      });
      const res = await mbaBasketService.saveSubjectMarks({
        assignment_id: Number(selectedAssignmentId),
        entry_mode: isMooc ? 'ALL' : entryMode,
        action: actionMode,
        marks,
      });
      setNotice(`${actionMode === 'DRAFT' ? 'Draft saved' : 'Published'} (${res?.saved_count ?? marks.length} records).`);
      await loadMarks();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to save PG MBA marks.');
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
        eyebrow="PG MBA MARKS"
        title={payload?.subject?.name || 'MBA Marks Entry'}
        subtitle={isMooc ? 'MOOC Pass / Fail Toggle' : 'CA (Max 25) · ESA (Max 75)'}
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

      {!isMooc ? (
        <ChipBar
          options={[
            { value: 'CA', label: 'CA (Max 25)' },
            { value: 'ESA', label: 'ESA (Max 75)' },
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
          <LoadingState label="Loading MBA roster..." />
        ) : roster.length === 0 ? (
          <EmptyState title="No enrolled MBA students for this subject" />
        ) : (
          <>
            {roster.map((st) => {
              const row = rowsByStudent[st.student_id] || {};
              return (
                <Card key={st.student_id}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text }}>
                    {st.student_name || st.full_name}
                  </Text>
                  <Text style={{ fontSize: 11, color: COLORS.textMuted, marginBottom: 8 }}>
                    Roll: {st.roll_number || '—'} · Adm: {st.admission_number || '—'}
                  </Text>
                  {isMooc ? (
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {['PASSED', 'FAILED', 'PENDING'].map((opt) => (
                        <TouchableOpacity
                          key={opt}
                          onPress={() =>
                            setRowsByStudent((p) => ({
                              ...p,
                              [st.student_id]: { ...row, mooc_status: opt },
                            }))
                          }
                          style={[styles.moocBtn, row.mooc_status === opt && styles.moocBtnActive]}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '800', color: row.mooc_status === opt ? '#fff' : COLORS.text }}>
                            {opt}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : entryMode === 'CA' ? (
                    <InputField
                      label="CA Marks (0 - 25)"
                      value={String(row.ca_marks ?? '')}
                      keyboardType="numeric"
                      onChangeText={(val) =>
                        setRowsByStudent((p) => ({ ...p, [st.student_id]: { ...row, ca_marks: val } }))
                      }
                    />
                  ) : (
                    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                      <View style={{ flex: 1 }}>
                        <InputField
                          label="ESA Marks (0 - 75)"
                          value={String(row.ese_marks ?? '')}
                          keyboardType="numeric"
                          onChangeText={(val) =>
                            setRowsByStudent((p) => ({ ...p, [st.student_id]: { ...row, ese_marks: val } }))
                          }
                        />
                      </View>
                      <Badge label={`CA: ${row.ca_marks ?? '—'}`} tone="slate" />
                    </View>
                  )}
                </Card>
              );
            })}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}><ActionButton label="Save Draft" variant="secondary" loading={saving} onPress={() => handleSave('DRAFT')} /></View>
              <View style={{ flex: 1 }}><ActionButton label="Submit & Publish" loading={saving} onPress={() => handleSave('PUBLISH')} /></View>
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  moocBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#f8fafc',
  },
  moocBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
});
