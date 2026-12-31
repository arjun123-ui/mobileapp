import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import mbaBasketService from '../../../api/pg/mbaBasketService';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  LoadingState,
  SectionHeader,
  SelectorField,
} from '../../../components/ui/NativeUI';

export default function MbaSubjectAllocationScreen({
  initialBatch = '',
  initialSemester = 3,
  facultyList = [],
  crossFacultyList = [],
  readOnly = false,
}) {
  const [selectedBatch, setSelectedBatch] = useState(initialBatch || '');
  const [semester, setSemester] = useState(Number(initialSemester) || 3);
  const [allocData, setAllocData] = useState(null);
  const [assignmentsBySubject, setAssignmentsBySubject] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadAllocations = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await mbaBasketService.getAllocations({
        ...(selectedBatch ? { batch: selectedBatch } : {}),
        semester,
      });
      setAllocData(res);
      if (!selectedBatch && res?.batch_name) setSelectedBatch(res.batch_name);
      const map = {};
      (res?.subjects || []).forEach((s) => {
        const tIds = Array.isArray(s.assigned_teacher_ids) ? s.assigned_teacher_ids.map(String) : [];
        map[String(s.id)] = {
          isMix: Boolean(s.is_shared || tIds.length > 1),
          teacherIds: tIds,
          primaryTeacherId: s.primary_teacher_id ? String(s.primary_teacher_id) : tIds[0] || '',
        };
      });
      setAssignmentsBySubject(map);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load MBA subject allocations.');
    } finally {
      setLoading(false);
    }
  }, [selectedBatch, semester]);

  useEffect(() => {
    loadAllocations();
  }, [loadAllocations]);

  const handleSave = async () => {
    if (readOnly || !allocData?.scheme_id) return;
    try {
      setSaving(true);
      setNotice('');
      const payloadRows = (allocData?.subjects || []).map((p) => {
        const st = assignmentsBySubject[String(p.id)] || { isMix: false, teacherIds: [], primaryTeacherId: '' };
        const cleanIds = st.teacherIds.map(Number).filter((n) => n > 0);
        const priId = st.primaryTeacherId ? Number(st.primaryTeacherId) : cleanIds[0] || null;
        return {
          subject_id: Number(p.id),
          paper_type: p.paper_type,
          is_shared: Boolean(st.isMix && cleanIds.length > 1),
          teacher_ids: cleanIds,
          ...(priId ? { primary_teacher_id: priId } : {}),
        };
      });
      const res = await mbaBasketService.saveAllocations({
        scheme_id: allocData.scheme_id,
        allocations: payloadRows,
      });
      setNotice(res?.message || `MBA Semester ${semester} faculty allocations saved.`);
      await loadAllocations();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to save allocations.');
    } finally {
      setSaving(false);
    }
  };

  const allFac = [...facultyList, ...crossFacultyList];
  const subjects = Array.isArray(allocData?.subjects) ? allocData.subjects : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAllocations} />}
    >
      <SectionHeader eyebrow="PG MBA ALLOCATION" title={`MBA Faculty Assignment · Sem ${semester}`} />

      <SelectorField
        label="Semester"
        value={String(semester)}
        options={[1, 2, 3, 4].map((s) => ({ value: String(s), label: `Semester ${s}` }))}
        onChange={(v) => setSemester(Number(v))}
      />

      {error ? <ErrorBanner message={error} onRetry={loadAllocations} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      {loading ? (
        <LoadingState label="Loading MBA allocations..." />
      ) : subjects.length === 0 ? (
        <EmptyState title="No papers configured in MBA basket for this semester" />
      ) : (
        <>
          {subjects.map((p) => {
            const sid = String(p.id);
            const st = assignmentsBySubject[sid] || { isMix: false, teacherIds: [], primaryTeacherId: '' };
            return (
              <Card key={sid}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: COLORS.primary }}>
                    {p.code} · {p.paper_type}
                  </Text>
                  <TouchableOpacity
                    disabled={readOnly}
                    onPress={() =>
                      setAssignmentsBySubject((prev) => ({
                        ...prev,
                        [sid]: { ...st, isMix: !st.isMix },
                      }))
                    }
                  >
                    <Badge label={st.isMix ? 'Mix (Shared)' : 'Single · Tap for Mix'} tone={st.isMix ? 'amber' : 'slate'} />
                  </TouchableOpacity>
                </View>
                <Text style={{ fontSize: 14, fontWeight: '700', color: COLORS.text, marginBottom: 8 }}>{p.name}</Text>
                <SelectorField
                  label="Primary Teacher (Marks Entry)"
                  value={st.primaryTeacherId}
                  options={[
                    { value: '', label: '-- Select Faculty --' },
                    ...allFac.map((f) => ({
                      value: String(f.id),
                      label: `${f.full_name || f.name || f.username}${f.department_code ? ` (${f.department_code})` : ''}`,
                    })),
                  ]}
                  onChange={(val) => {
                    if (readOnly) return;
                    setAssignmentsBySubject((prev) => ({
                      ...prev,
                      [sid]: {
                        ...st,
                        primaryTeacherId: val,
                        teacherIds: val ? Array.from(new Set([...(st.teacherIds || []), val])) : st.teacherIds,
                      },
                    }));
                  }}
                />
              </Card>
            );
          })}
          {!readOnly ? <ActionButton label="Save MBA Allocations" loading={saving} onPress={handleSave} /> : null}
        </>
      )}
    </ScrollView>
  );
}
