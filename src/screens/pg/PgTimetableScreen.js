import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import mbaBasketService from '../../api/pg/mbaBasketService';
import mcaBasketService from '../../api/pg/mcaBasketService';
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

const DAYS = [
  { code: 'MON', label: 'Mon' },
  { code: 'TUE', label: 'Tue' },
  { code: 'WED', label: 'Wed' },
  { code: 'THU', label: 'Thu' },
  { code: 'FRI', label: 'Fri' },
];

export default function PgTimetableScreen({
  programme = 'MBA',
  role = 'HOD',
  studentId = null,
  readOnly = false,
}) {
  const normProg = String(programme || 'MBA').toUpperCase() === 'MCA' ? 'MCA' : 'MBA';
  const normRole = String(role || 'HOD').toUpperCase();
  const service = normProg === 'MCA' ? mcaBasketService : mbaBasketService;

  const [selectedBatch, setSelectedBatch] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');
  const [activeDay, setActiveDay] = useState('MON');
  const [data, setData] = useState(null);
  const [extraPeriods, setExtraPeriods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [slotForm, setSlotForm] = useState({
    slotId: null,
    periodNumber: 1,
    startTime: '',
    endTime: '',
    subjectId: '',
    paperCategory: 'CORE',
    teacherIds: [],
    primaryTeacherId: '',
    room: '',
  });

  const loadTimetable = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = { role: normRole };
      if (selectedBatch) params.batch = selectedBatch;
      if (selectedSemester) params.semester = selectedSemester;
      if (studentId) params.student_id = studentId;
      const res = await service.getTimetable(params);
      setData(res);
      if (res?.selected_batch && !selectedBatch) setSelectedBatch(res.selected_batch);
      if (res?.selected_semester && !selectedSemester) setSelectedSemester(String(res.selected_semester));
    } catch (err) {
      setError(err?.response?.data?.detail || `Unable to load PG ${normProg} timetable.`);
    } finally {
      setLoading(false);
    }
  }, [normProg, normRole, selectedBatch, selectedSemester, studentId, service]);

  useEffect(() => {
    loadTimetable();
  }, [loadTimetable]);

  const canEdit = Boolean(data?.permissions?.can_edit) && !readOnly;
  const availableBatches = Array.isArray(data?.available_batches) ? data.available_batches : [];
  const enabledSemesters =
    Array.isArray(data?.enabled_semesters) && data.enabled_semesters.length > 0
      ? data.enabled_semesters.map(Number)
      : [1, 2, 3, 4];

  const periods = useMemo(() => {
    const raw = Array.isArray(data?.periods) ? data.periods : [];
    const map = new Map();
    raw
      .filter((p) => !p.is_break)
      .forEach((p) => map.set(Number(p.period_number), { ...p }));
    extraPeriods.forEach((ep) => {
      if (!map.has(Number(ep.period_number))) map.set(Number(ep.period_number), ep);
    });
    return Array.from(map.values()).sort((a, b) => a.period_number - b.period_number);
  }, [data, extraPeriods]);

  const slots = Array.isArray(data?.slots) ? data.slots : [];
  const availableSubjects = Array.isArray(data?.available_subjects) ? data.available_subjects : [];
  const teachers = Array.isArray(data?.teachers) ? data.teachers : [];

  const handleAddPeriod = () => {
    const maxP = periods.reduce((m, p) => Math.max(m, Number(p.period_number) || 0), 6);
    const nextNum = maxP + 1;
    const newP = { period_number: nextNum, name: `Period ${nextNum}`, start_time: '15:30', end_time: '16:25' };
    setExtraPeriods((prev) => [...prev, newP]);
    openSlotModal(newP, null);
  };

  const openSlotModal = (pObj, existing) => {
    if (!canEdit) return;
    const tIds = existing?.teacher_ids
      ? existing.teacher_ids.map(String)
      : existing?.teacher_id
      ? [String(existing.teacher_id)]
      : [];
    setSlotForm({
      slotId: existing?.id || null,
      periodNumber: Number(pObj.period_number),
      startTime: pObj.start_time || existing?.start_time || '',
      endTime: pObj.end_time || existing?.end_time || '',
      subjectId: existing?.subject_id ? String(existing.subject_id) : availableSubjects[0]?.subject_id ? String(availableSubjects[0].subject_id) : '',
      paperCategory: existing?.paper_category || 'CORE',
      teacherIds: tIds,
      primaryTeacherId: existing?.primary_teacher_id ? String(existing.primary_teacher_id) : tIds[0] || '',
      room: existing?.room || '',
    });
    setModalOpen(true);
  };

  const handleSaveSlot = async () => {
    if (!canEdit || !slotForm.subjectId) return;
    const cleanTids = slotForm.teacherIds.map(Number).filter((n) => n > 0);
    const priId =
      slotForm.primaryTeacherId && cleanTids.includes(Number(slotForm.primaryTeacherId))
        ? Number(slotForm.primaryTeacherId)
        : cleanTids[0] || null;
    try {
      setSaving(true);
      await service.saveTimetableSlot({
        batch: data?.selected_batch || selectedBatch,
        semester: Number(data?.selected_semester || selectedSemester || 1),
        slot_id: slotForm.slotId || undefined,
        day_of_week: activeDay,
        period_number: Number(slotForm.periodNumber),
        start_time: slotForm.startTime || undefined,
        end_time: slotForm.endTime || undefined,
        subject_id: Number(slotForm.subjectId),
        paper_category: slotForm.paperCategory,
        teacher_ids: cleanTids,
        primary_teacher_id: priId,
        room: slotForm.room.trim(),
      });
      setModalOpen(false);
      setNotice(`PG ${normProg} timetable period saved.`);
      await loadTimetable();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to save PG timetable slot.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSlot = async () => {
    if (!canEdit || !slotForm.slotId) return;
    try {
      setSaving(true);
      await service.deleteTimetableSlot({ slot_id: slotForm.slotId });
      setModalOpen(false);
      await loadTimetable();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to remove period.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadTimetable} />}
    >
      <SectionHeader
        eyebrow={`PG ${normProg} TIMETABLE`}
        title={`PG ${normProg} Schedule`}
        subtitle={canEdit ? 'HOD Editable · Mix/Primary Supported' : 'Synced Weekly Schedule'}
        rightNode={
          canEdit ? <ActionButton label="+ Add Period" onPress={handleAddPeriod} /> : null
        }
      />

      {availableBatches.length > 0 ? (
        <SelectorField
          label="Batch"
          value={data?.selected_batch || selectedBatch}
          options={availableBatches.map((b) => ({
            value: typeof b === 'string' ? b : b.name,
            label: typeof b === 'string' ? b : b.name,
          }))}
          onChange={setSelectedBatch}
        />
      ) : null}

      <SelectorField
        label="Semester"
        value={String(data?.selected_semester || selectedSemester || enabledSemesters[0])}
        options={enabledSemesters.map((s) => ({ value: String(s), label: `Semester ${s}` }))}
        onChange={setSelectedSemester}
      />

      <View style={{ marginBottom: 10 }}>
        <ChipBar
          options={DAYS.map((d) => ({ value: d.code, label: d.label }))}
          value={activeDay}
          onChange={setActiveDay}
        />
      </View>

      {error ? <ErrorBanner message={error} onRetry={loadTimetable} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      {loading ? (
        <LoadingState label={`Loading PG ${normProg} timetable...`} />
      ) : periods.length === 0 ? (
        <EmptyState title="No timetable slots configured for this semester" />
      ) : (
        periods.map((p) => {
          const daySlots = slots.filter(
            (s) => s.day_of_week === activeDay && Number(s.period_number) === Number(p.period_number)
          );
          return (
            <TouchableOpacity
              key={p.period_number}
              disabled={!canEdit}
              onPress={() => openSlotModal(p, daySlots[0])}
            >
              <Card>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.text }}>
                    Period {p.period_number}
                  </Text>
                  <Text style={{ fontSize: 11, color: COLORS.textMuted }}>
                    {p.start_time?.slice(0, 5)} – {p.end_time?.slice(0, 5)}
                  </Text>
                </View>
                {daySlots.length === 0 ? (
                  <Text style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 6 }}>
                    {canEdit ? 'Empty · Tap to assign period' : 'Free Period'}
                  </Text>
                ) : (
                  daySlots.map((sl, i) => (
                    <View key={sl.id || i} style={{ marginTop: 6 }}>
                      <Badge label={sl.paper_category || 'CORE'} tone="emerald" />
                      <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, marginTop: 4 }}>
                        {sl.subject_code ? `${sl.subject_code} · ` : ''}{sl.subject_name}
                      </Text>
                      <Text style={{ fontSize: 11, color: COLORS.textMuted }}>
                        Faculty: {sl.faculty_display || sl.teacher_name || 'TBA'}{sl.room ? ` · Room ${sl.room}` : ''}
                      </Text>
                    </View>
                  ))
                )}
              </Card>
            </TouchableOpacity>
          );
        })
      )}

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', marginBottom: 12 }}>
            {activeDay} · Period {slotForm.periodNumber}
          </Text>
          <SelectorField
            label="Subject"
            value={slotForm.subjectId}
            options={availableSubjects.map((s) => ({
              value: String(s.subject_id),
              label: `${s.subject_code || ''} ${s.subject_name}`,
            }))}
            onChange={(val) => {
              const picked = availableSubjects.find((s) => String(s.subject_id) === val);
              setSlotForm((f) => ({
                ...f,
                subjectId: val,
                paperCategory: picked?.paper_category || f.paperCategory,
                teacherIds: Array.isArray(picked?.teacher_ids) ? picked.teacher_ids.map(String) : f.teacherIds,
                primaryTeacherId: picked?.primary_teacher_id ? String(picked.primary_teacher_id) : f.primaryTeacherId,
              }));
            }}
          />
          <SelectorField
            label="Primary Faculty"
            value={slotForm.primaryTeacherId}
            options={[
              { value: '', label: '-- Select Teacher --' },
              ...teachers.map((t) => ({ value: String(t.id), label: t.full_name || t.name || t.username })),
            ]}
            onChange={(val) =>
              setSlotForm((f) => ({
                ...f,
                primaryTeacherId: val,
                teacherIds: val ? Array.from(new Set([...f.teacherIds, val])) : f.teacherIds,
              }))
            }
          />
          <InputField label="Start Time (HH:MM)" value={slotForm.startTime} onChangeText={(v) => setSlotForm((f) => ({ ...f, startTime: v }))} />
          <InputField label="End Time (HH:MM)" value={slotForm.endTime} onChangeText={(v) => setSlotForm((f) => ({ ...f, endTime: v }))} />
          <InputField label="Room (Optional)" value={slotForm.room} onChangeText={(v) => setSlotForm((f) => ({ ...f, room: v }))} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><ActionButton label="Cancel" variant="secondary" onPress={() => setModalOpen(false)} /></View>
            <View style={{ flex: 1 }}><ActionButton label="Save Slot" loading={saving} onPress={handleSaveSlot} /></View>
          </View>
          {slotForm.slotId ? (
            <View style={{ marginTop: 10 }}>
              <ActionButton label="Remove Slot" variant="danger" loading={saving} onPress={handleDeleteSlot} />
            </View>
          ) : null}
        </ScrollView>
      </Modal>
    </ScrollView>
  );
}
