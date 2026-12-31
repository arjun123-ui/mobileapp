import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { hodService } from '../../api/hodService';
import { useAuth } from '../../context/AuthContext';
import { useHodStream, useResolvedReadOnly } from '../../context/HodStreamContext';
import { isMbaPgContext } from '../../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../../pages/pg/shared/isMcaPgScope';
import PgTimetableScreen from '../pg/PgTimetableScreen';
import { formatSubjectTypeLabel } from '../principal/PrincipalTimetableScreen';
import {
  ActionButton,
  Badge,
  Card,
  ChipBar,
  COLORS,
  EmptyState,
  ErrorBanner,
  LoadingState,
  SectionHeader,
  SelectorField,
} from '../../components/ui/NativeUI';

const DAYS_OF_WEEK = [
  { code: 'MON', label: 'Monday' },
  { code: 'TUE', label: 'Tuesday' },
  { code: 'WED', label: 'Wednesday' },
  { code: 'THU', label: 'Thursday' },
  { code: 'FRI', label: 'Friday' },
];

export default function HodTimetableScreen({ readOnly = false, isPrincipalReadOnly = false, canEdit = true }) {
  const isReadOnlyMode = useResolvedReadOnly({ readOnly, isPrincipalReadOnly, canEdit });
  const { user } = useAuth();
  const { departmentCode, departmentName, academicLevel } = useHodStream();

  const isMba = isMbaPgContext({
    user,
    contextData: { academic_level: academicLevel, department_code: departmentCode, department_name: departmentName },
  });
  const isMca = isMcaPgContext({
    user,
    contextData: { academic_level: academicLevel, department_code: departmentCode, department_name: departmentName },
  });

  if (isMba) return <PgTimetableScreen programme="MBA" role={isReadOnlyMode ? 'PRINCIPAL' : 'HOD'} readOnly={isReadOnlyMode} />;
  if (isMca) return <PgTimetableScreen programme="MCA" role={isReadOnlyMode ? 'PRINCIPAL' : 'HOD'} readOnly={isReadOnlyMode} />;

  return <UgHodTimetableScreen isReadOnlyMode={isReadOnlyMode} />;
}

function UgHodTimetableScreen({ isReadOnlyMode }) {
  const [classes, setClasses] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [slots, setSlots] = useState([]);
  const [allocatedSubjects, setAllocatedSubjects] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');
  const [selectedDay, setSelectedDay] = useState('MON');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [targetPeriod, setTargetPeriod] = useState(null);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadConfig = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [cfg, pRes] = await Promise.all([
        hodService.getTimetableConfig({}),
        hodService.getPeriods({}),
      ]);
      const clsList = cfg?.classes || cfg?.cohorts || [];
      setClasses(clsList);
      setPeriods(Array.isArray(pRes) ? pRes : []);
      setAllocatedSubjects(cfg?.allocated_subjects || []);
      if (clsList.length > 0 && !selectedClassId) {
        setSelectedClassId(String(clsList[0].id));
        const sem = clsList[0].semesters?.[0] || clsList[0].active_semester || 4;
        setSelectedSemester(String(sem));
      }
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load HOD timetable configuration.');
    } finally {
      setLoading(false);
    }
  }, [selectedClassId]);

  useEffect(() => {
    loadConfig();
  }, []);

  const loadSlots = useCallback(async () => {
    if (!selectedClassId || !selectedSemester) return;
    try {
      const [sRes, cfg] = await Promise.all([
        hodService.getTimetableSlots({ academic_class: selectedClassId, semester: selectedSemester }),
        hodService.getTimetableConfig({ class_id: selectedClassId, semester: selectedSemester }),
      ]);
      setSlots(Array.isArray(sRes) ? sRes : []);
      setAllocatedSubjects(cfg?.allocated_subjects || []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load timetable slots.');
    }
  }, [selectedClassId, selectedSemester]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  const activeClass = classes.find((c) => String(c.id) === String(selectedClassId));
  const semNum = Number(selectedSemester || 0);
  // Sem 1-3 controlled by Principal; Sem 4+ managed by HOD
  const canEditSemester = !isReadOnlyMode && semNum >= 4;

  const uniquePeriods = useMemo(() => {
    const map = new Map();
    periods.forEach((p) => {
      const n = Number(p.period_number);
      if (n && !map.has(n)) map.set(n, p);
    });
    return Array.from(map.values()).sort((a, b) => a.period_number - b.period_number);
  }, [periods]);

  const openModal = (pObj, existingSlot) => {
    if (!canEditSemester) return;
    setEditingSlot(existingSlot || null);
    const matched =
      periods.find((p) => p.day_of_week === selectedDay && Number(p.period_number) === Number(pObj.period_number)) ||
      pObj;
    setTargetPeriod(matched);
    setSelectedAssignmentId(
      String(existingSlot?.teacher_assignment?.id || existingSlot?.teacher_assignment || '')
    );
    setModalOpen(true);
  };

  const handleSaveSlot = async () => {
    if (!targetPeriod?.id || !selectedAssignmentId || !selectedClassId) return;
    const picked = allocatedSubjects.find((s) => String(s.assignment_id) === String(selectedAssignmentId));
    try {
      setSubmitting(true);
      setError('');
      const payload = {
        period: Number(targetPeriod.id),
        academic_class: Number(selectedClassId),
        teacher_assignment: Number(selectedAssignmentId),
        course_category: picked?.paper_type || 'CORE',
        slot_type: 'CORE',
      };
      if (editingSlot?.id) await hodService.updateTimetableSlot(editingSlot.id, payload);
      else await hodService.createTimetableSlot(payload);
      setModalOpen(false);
      setNotice('Timetable slot saved.');
      await loadSlots();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to save timetable slot.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSlot = async () => {
    if (!editingSlot?.id) return;
    try {
      setSubmitting(true);
      await hodService.deleteTimetableSlot(editingSlot.id);
      setModalOpen(false);
      await loadSlots();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to delete slot.');
    } finally {
      setSubmitting(false);
    }
  };

  const semOptions = Array.isArray(activeClass?.semesters) && activeClass.semesters.length > 0
    ? activeClass.semesters.map((s) => ({ value: String(s), label: `Semester ${s}${Number(s) <= 3 ? ' (Principal View-Only)' : ''}` }))
    : [1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({ value: String(s), label: `Semester ${s}` }));

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadSlots} />}
    >
      <SectionHeader
        eyebrow="DEPARTMENT TIMETABLE"
        title="HOD Timetable"
        subtitle={semNum > 0 && semNum <= 3 ? 'Semesters 1–3 are managed by Principal (Read-Only)' : 'HOD assigns Periods for Semester 4+'}
      />

      <SelectorField
        label="Class Cohort"
        value={selectedClassId}
        options={classes.map((c) => ({ value: String(c.id), label: c.name || `${c.course_code || ''} ${c.academic_year_name || ''}` }))}
        onChange={setSelectedClassId}
      />
      <SelectorField
        label="Semester"
        value={selectedSemester}
        options={semOptions}
        onChange={setSelectedSemester}
      />

      <View style={{ marginBottom: 10 }}>
        <ChipBar
          options={DAYS_OF_WEEK.map((d) => ({ value: d.code, label: d.label.slice(0, 3) }))}
          value={selectedDay}
          onChange={setSelectedDay}
        />
      </View>

      {error ? <ErrorBanner message={error} onRetry={loadSlots} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      {loading ? (
        <LoadingState label="Loading timetable..." />
      ) : uniquePeriods.length === 0 ? (
        <EmptyState title="No period timings defined" />
      ) : (
        uniquePeriods.map((p) => {
          const slot = slots.find((s) => {
            const pd = s?.period_detail || {};
            return String(pd.day_of_week || s?.day_of_week || '').toUpperCase().slice(0, 3) === selectedDay && Number(pd.period_number || s?.period_number || 0) === Number(p.period_number);
          });
          return (
            <TouchableOpacity key={p.period_number} disabled={!canEditSemester} onPress={() => openModal(p, slot)}>
              <Card>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.text }}>
                    Period {p.period_number}
                  </Text>
                  <Text style={{ fontSize: 11, color: COLORS.textMuted }}>
                    {p.start_time?.slice(0, 5)} – {p.end_time?.slice(0, 5)}
                  </Text>
                </View>
                {slot ? (
                  <View style={{ marginTop: 6 }}>
                    <Badge label={formatSubjectTypeLabel(slot.subject_category_display || slot.paper_type)} tone="emerald" />
                    <Text style={{ fontSize: 13, fontWeight: '700', color: COLORS.text, marginTop: 4 }}>
                      {slot.subject_name || slot.subject_code || 'Assigned Subject'}
                    </Text>
                    <Text style={{ fontSize: 11, color: COLORS.textMuted }}>
                      Faculty: {slot.faculty_name || slot.teacher_name || 'TBA'}
                    </Text>
                  </View>
                ) : (
                  <Text style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 6 }}>
                    {canEditSemester ? 'Unassigned · Tap to assign faculty' : 'Unassigned'}
                  </Text>
                )}
              </Card>
            </TouchableOpacity>
          );
        })
      )}

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', marginBottom: 12 }}>
            Assign {selectedDay} Period {targetPeriod?.period_number}
          </Text>
          <SelectorField
            label="Subject & Teacher"
            value={selectedAssignmentId}
            options={allocatedSubjects.map((a) => ({
              value: String(a.assignment_id),
              label: `${a.subject_code || ''} ${a.subject_name} · ${a.faculty_name || 'TBA'}`,
            }))}
            onChange={setSelectedAssignmentId}
          />
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <View style={{ flex: 1 }}><ActionButton label="Cancel" variant="secondary" onPress={() => setModalOpen(false)} /></View>
            <View style={{ flex: 1 }}><ActionButton label="Save Slot" loading={submitting} onPress={handleSaveSlot} /></View>
          </View>
          {editingSlot?.id ? (
            <View style={{ marginTop: 10 }}>
              <ActionButton label="Delete Slot" variant="danger" loading={submitting} onPress={handleDeleteSlot} />
            </View>
          ) : null}
        </ScrollView>
      </Modal>
    </ScrollView>
  );
}
