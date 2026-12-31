import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { principalService } from '../../api/principalService';
import PgTimetableScreen from '../pg/PgTimetableScreen';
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

export function formatSubjectTypeLabel(rawType = '') {
  const s = String(rawType || '').trim().toUpperCase();
  if (!s) return 'CORE';
  if (s.includes('SECOND_LANG') || s.includes('LANGUAGE')) return 'LANGUAGE';
  if (s.includes('ENGLISH')) return 'ENGLISH AEC';
  if (s.includes('MINOR_1') || s === 'MINOR1') return 'MINOR 1';
  if (s.includes('MINOR_2') || s === 'MINOR2') return 'MINOR 2';
  if (s.includes('MDC')) return 'MDC';
  if (s.includes('AEC')) return 'AEC';
  if (s.includes('SEC')) return 'SEC';
  if (s.includes('VAC')) return 'VAC';
  if (s.includes('ELECTIVE')) return 'ELECTIVE';
  return s.replace(/_/g, ' ');
}

export default function PrincipalTimetableScreen() {
  const [timetableScopeTab, setTimetableScopeTab] = useState('UG'); // UG | MBA | MCA
  const [departments, setDepartments] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [cohorts, setCohorts] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [allocatedSubjects, setAllocatedSubjects] = useState([]);
  const [slots, setSlots] = useState([]);

  const [selectedDeptId, setSelectedDeptId] = useState('ALL');
  const [selectedBatchId, setSelectedBatchId] = useState('ALL');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');
  const [selectedDay, setSelectedDay] = useState('MON');

  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [actionMsg, setActionMsg] = useState(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [targetPeriod, setTargetPeriod] = useState(null);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
  const [selectedClassroomId, setSelectedClassroomId] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [conflictErrors, setConflictErrors] = useState([]);
  const [canReplaceConflict, setCanReplaceConflict] = useState(false);

  const loadMasterConfig = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [configData, periodsRes] = await Promise.all([
        principalService.getMasterTimetableConfig({}),
        principalService.getPeriods(),
      ]);
      const cohortList = configData?.cohorts || [];
      setDepartments(configData?.departments || []);
      setAcademicYears(configData?.academic_years || []);
      setCohorts(cohortList);
      setClassrooms(configData?.classrooms || []);
      setPeriods(Array.isArray(periodsRes) ? periodsRes : periodsRes?.results || []);
      setAllocatedSubjects(configData?.allocated_subjects || []);

      if (cohortList.length > 0 && !selectedClassId) {
        const first = cohortList[0];
        setSelectedClassId(String(first.id));
        const sem = Array.isArray(first.semesters) && first.semesters[0] ? String(first.semesters[0]) : '1';
        setSelectedSemester(sem);
      }
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load Master Timetable configuration.');
    } finally {
      setLoading(false);
    }
  }, [selectedClassId]);

  useEffect(() => {
    loadMasterConfig();
  }, []);

  const filteredCohorts = useMemo(() => {
    return cohorts.filter((c) => {
      if (selectedDeptId !== 'ALL' && String(c.department_id) !== String(selectedDeptId)) return false;
      if (selectedBatchId !== 'ALL' && String(c.academic_year_id) !== String(selectedBatchId)) return false;
      return true;
    });
  }, [cohorts, selectedDeptId, selectedBatchId]);

  useEffect(() => {
    if (filteredCohorts.length === 0) {
      if (selectedClassId) setSelectedClassId('');
      return;
    }
    if (!filteredCohorts.some((c) => String(c.id) === String(selectedClassId))) {
      const next = filteredCohorts[0];
      setSelectedClassId(String(next.id));
      const nextSem = Array.isArray(next.semesters) && next.semesters[0] ? String(next.semesters[0]) : '';
      setSelectedSemester(nextSem);
    }
  }, [filteredCohorts, selectedClassId]);

  const activeCohort = useMemo(
    () => filteredCohorts.find((c) => String(c.id) === String(selectedClassId)) || null,
    [filteredCohorts, selectedClassId]
  );

  const availableSemesters = useMemo(() => {
    if (!activeCohort || !Array.isArray(activeCohort.semesters)) return [];
    return [...activeCohort.semesters].map(Number).filter((s) => !Number.isNaN(s) && s >= 1).sort((a, b) => a - b);
  }, [activeCohort]);

  const isSelectedSemesterEditable = Boolean(selectedSemester && Number(selectedSemester) <= 3);

  const loadSlotsAndConfig = useCallback(async (classId, semester) => {
    if (!classId || !semester) {
      setSlots([]);
      return;
    }
    try {
      setSlotsLoading(true);
      const [slotsRes, cfgRes] = await Promise.all([
        principalService.getTimetableSlots({ academic_class: classId, semester }),
        principalService.getMasterTimetableConfig({ class_id: classId, semester }),
      ]);
      const list = Array.isArray(slotsRes) ? slotsRes : slotsRes?.results || [];
      const seenCells = new Map();
      list.forEach((slot) => {
        const pd = slot?.period_detail || {};
        const day = String(pd.day_of_week || slot?.day_of_week || '').toUpperCase().slice(0, 3);
        const pNum = Number(pd.period_number || slot?.period_number || 0);
        const key = `${slot?.academic_class || classId}_${day}_${pNum}`;
        if (!seenCells.has(key)) seenCells.set(key, slot);
      });
      setSlots(Array.from(seenCells.values()));
      setAllocatedSubjects(cfgRes?.allocated_subjects || []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load Master Timetable slots.');
    } finally {
      setSlotsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedClassId && selectedSemester) {
      loadSlotsAndConfig(selectedClassId, selectedSemester);
    }
  }, [selectedClassId, selectedSemester, loadSlotsAndConfig]);

  const uniquePeriods = useMemo(() => {
    const map = new Map();
    periods.forEach((p) => {
      const pNum = Number(p.period_number);
      if (pNum && !map.has(pNum)) map.set(pNum, p);
    });
    return Array.from(map.values()).sort((a, b) => a.period_number - b.period_number);
  }, [periods]);

  const openSlotModal = (periodObj, existingSlot) => {
    if (!isSelectedSemesterEditable) return;
    setEditingSlot(existingSlot || null);
    const cohortAyId = activeCohort?.academic_year_id ? Number(activeCohort.academic_year_id) : null;
    const matched =
      (cohortAyId &&
        periods.find(
          (p) =>
            Number(p.academic_year) === cohortAyId &&
            p.day_of_week === selectedDay &&
            Number(p.period_number) === Number(periodObj.period_number)
        )) ||
      periods.find(
        (p) => p.day_of_week === selectedDay && Number(p.period_number) === Number(periodObj.period_number)
      );
    setTargetPeriod(matched || periodObj);
    const assignId = existingSlot?.teacher_assignment?.id || existingSlot?.teacher_assignment || '';
    setSelectedAssignmentId(String(assignId));
    setSelectedClassroomId(existingSlot?.classroom ? String(existingSlot.classroom) : '');
    setConflictErrors([]);
    setCanReplaceConflict(false);
    setIsModalOpen(true);
  };

  const submitSlot = async (replaceExisting = false) => {
    if (!targetPeriod?.id || !selectedAssignmentId || !selectedClassId) return;
    const matchedAssigned = allocatedSubjects.find(
      (s) => String(s.assignment_id) === String(selectedAssignmentId)
    );
    const pType = String(matchedAssigned?.subject_category_display || matchedAssigned?.paper_type || '').toUpperCase();
    const isBasketElectiveSlot = Boolean(
      matchedAssigned?.course_basket_item_id &&
        (matchedAssigned?.is_sharing ||
          pType.includes('MDC') ||
          pType.includes('MINOR') ||
          pType.includes('SECOND_LANG') ||
          pType.includes('LANGUAGE') ||
          pType.includes('ENGLISH') ||
          pType.includes('AEC'))
    );
    const payload = {
      period: Number(targetPeriod.id),
      slot_type: isBasketElectiveSlot ? 'BASKET_ELECTIVE' : 'CORE',
      academic_class: Number(selectedClassId),
      teacher_assignment: Number(selectedAssignmentId),
      course_category: matchedAssigned?.paper_type || 'CORE',
      classroom: selectedClassroomId ? Number(selectedClassroomId) : null,
      replace_existing: replaceExisting,
      ...(matchedAssigned?.course_basket_item_id
        ? { course_basket_item: Number(matchedAssigned.course_basket_item_id) }
        : {}),
    };

    try {
      setFormSubmitting(true);
      setConflictErrors([]);
      if (editingSlot?.id) {
        await principalService.updateTimetableSlot(editingSlot.id, payload);
      } else {
        await principalService.createTimetableSlot(payload);
      }
      setActionMsg('Master Timetable slot saved cleanly.');
      setIsModalOpen(false);
      await loadSlotsAndConfig(selectedClassId, selectedSemester);
    } catch (err) {
      const resData = err?.response?.data;
      setCanReplaceConflict(Boolean(resData?.can_replace));
      if (Array.isArray(resData?.conflicts)) {
        setConflictErrors(resData.conflicts.map((c) => (typeof c === 'string' ? c : c.message || JSON.stringify(c))));
      } else {
        setConflictErrors([resData?.detail || 'Could not assign timetable slot.']);
      }
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleDeleteSlot = async () => {
    if (!editingSlot?.id) return;
    try {
      setFormSubmitting(true);
      await principalService.deleteTimetableSlot(editingSlot.id);
      setIsModalOpen(false);
      setActionMsg('Slot removed.');
      await loadSlotsAndConfig(selectedClassId, selectedSemester);
    } catch (err) {
      setConflictErrors([err?.response?.data?.detail || 'Could not delete slot.']);
    } finally {
      setFormSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading || slotsLoading} onRefresh={() => loadSlotsAndConfig(selectedClassId, selectedSemester)} />}
    >
      <SectionHeader
        eyebrow="TIMETABLE GOVERNANCE"
        title="Master Timetable"
        subtitle="Principal manages UG Sem 1–3 · PG view-only"
      />

      <ChipBar
        options={[
          { value: 'UG', label: 'UG Master (Sem 1–3)' },
          { value: 'MBA', label: 'PG MBA Timetable' },
          { value: 'MCA', label: 'PG MCA Timetable' },
        ]}
        value={timetableScopeTab}
        onChange={setTimetableScopeTab}
      />

      {timetableScopeTab !== 'UG' ? (
        <View style={{ marginTop: 12 }}>
          <PgTimetableScreen programme={timetableScopeTab} readOnly />
        </View>
      ) : (
        <View style={{ marginTop: 12 }}>
          {error ? <ErrorBanner message={error} onRetry={loadMasterConfig} /> : null}
          {actionMsg ? (
            <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{actionMsg}</Text>
            </Card>
          ) : null}

          <SelectorField
            label="Department"
            value={selectedDeptId}
            options={[
              { value: 'ALL', label: 'All Departments' },
              ...departments.map((d) => ({ value: String(d.id), label: `${d.name} (${d.code})` })),
            ]}
            onChange={setSelectedDeptId}
          />
          <SelectorField
            label="Batch / Academic Year"
            value={selectedBatchId}
            options={[
              { value: 'ALL', label: 'All Batches' },
              ...academicYears.map((b) => ({ value: String(b.id), label: b.name })),
            ]}
            onChange={setSelectedBatchId}
          />
          <SelectorField
            label="Cohort / Class"
            value={selectedClassId}
            options={filteredCohorts.map((c) => ({
              value: String(c.id),
              label: c.name || `${c.course_code || ''} ${c.year_label || ''}`,
            }))}
            onChange={setSelectedClassId}
          />
          <SelectorField
            label="Semester"
            value={selectedSemester}
            options={availableSemesters.map((s) => ({
              value: String(s),
              label: `Semester ${s}${s > 3 ? ' (HOD View-Only)' : ''}`,
            }))}
            onChange={setSelectedSemester}
          />

          <View style={{ marginBottom: 10 }}>
            <ChipBar
              options={DAYS_OF_WEEK.map((d) => ({ value: d.code, label: d.label.slice(0, 3) }))}
              value={selectedDay}
              onChange={setSelectedDay}
            />
          </View>

          {loading || slotsLoading ? (
            <LoadingState label="Loading timetable slots..." />
          ) : uniquePeriods.length === 0 ? (
            <EmptyState title="No period timings configured" />
          ) : (
            uniquePeriods.map((p) => {
              const slot = slots.find((s) => {
                const pd = s?.period_detail || {};
                const day = String(pd.day_of_week || s?.day_of_week || '').toUpperCase().slice(0, 3);
                const pNum = Number(pd.period_number || s?.period_number || 0);
                return day === selectedDay && pNum === Number(p.period_number);
              });
              const typeLabel = slot
                ? formatSubjectTypeLabel(slot.subject_category_display || slot.paper_type || slot.course_category)
                : '';

              return (
                <TouchableOpacity
                  key={p.period_number}
                  disabled={!isSelectedSemesterEditable}
                  onPress={() => openSlotModal(p, slot)}
                  activeOpacity={0.8}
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
                    {slot ? (
                      <View style={{ marginTop: 8 }}>
                        <Badge label={typeLabel} tone="emerald" />
                      </View>
                    ) : (
                      <Text style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 6 }}>
                        {isSelectedSemesterEditable ? 'Unassigned · Tap to assign Subject Type' : 'Unassigned'}
                      </Text>
                    )}
                  </Card>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      )}

      <Modal visible={isModalOpen} animationType="slide" onRequestClose={() => setIsModalOpen(false)}>
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', marginBottom: 12 }}>
            {editingSlot ? 'Edit Master Slot' : 'Assign Master Slot'} · {selectedDay} P{targetPeriod?.period_number}
          </Text>
          {conflictErrors.length > 0 ? (
            <ErrorBanner message={conflictErrors.join('\n')} />
          ) : null}
          <SelectorField
            label="Subject / Teacher Allocation"
            value={selectedAssignmentId}
            options={allocatedSubjects.map((a) => ({
              value: String(a.assignment_id),
              label: `${formatSubjectTypeLabel(a.subject_category_display || a.paper_type)} · ${a.subject_name || a.subject_code} (${a.faculty_name || 'TBA'})`,
            }))}
            onChange={setSelectedAssignmentId}
          />
          <SelectorField
            label="Classroom (Optional)"
            value={selectedClassroomId}
            options={[
              { value: '', label: 'Default Room' },
              ...classrooms.map((r) => ({ value: String(r.id), label: r.name || r.room_number })),
            ]}
            onChange={setSelectedClassroomId}
          />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <View style={{ flex: 1 }}>
              <ActionButton label="Cancel" variant="secondary" onPress={() => setIsModalOpen(false)} />
            </View>
            {canReplaceConflict ? (
              <View style={{ flex: 1 }}>
                <ActionButton label="Replace Existing" loading={formSubmitting} onPress={() => submitSlot(true)} />
              </View>
            ) : (
              <View style={{ flex: 1 }}>
                <ActionButton label="Save & Lock" loading={formSubmitting} onPress={() => submitSlot(false)} />
              </View>
            )}
          </View>
          {editingSlot?.id ? (
            <View style={{ marginTop: 10 }}>
              <ActionButton label="Delete Slot" variant="danger" loading={formSubmitting} onPress={handleDeleteSlot} />
            </View>
          ) : null}
        </ScrollView>
      </Modal>
    </ScrollView>
  );
}
