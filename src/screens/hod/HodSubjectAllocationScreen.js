import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { hodService } from '../../api/hodService';
import { useAuth } from '../../context/AuthContext';
import { useHodStream, useResolvedReadOnly } from '../../context/HodStreamContext';
import { isMbaPgContext } from '../../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../../pages/pg/shared/isMcaPgScope';
import MbaSubjectAllocationScreen from '../pg/mba/MbaSubjectAllocationScreen';
import McaSubjectAllocationScreen from '../pg/mca/McaSubjectAllocationScreen';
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
} from '../../components/ui/NativeUI';

export default function HodSubjectAllocationScreen({ readOnly = false, isPrincipalReadOnly = false, canEdit = true }) {
  const isReadOnlyMode = useResolvedReadOnly({ readOnly, isPrincipalReadOnly, canEdit });
  const { user } = useAuth();
  const { departmentCode, departmentName, academicLevel, academicYear } = useHodStream();

  const isMba = isMbaPgContext({
    user,
    contextData: { academic_level: academicLevel, department_code: departmentCode, department_name: departmentName },
  });
  const isMca = isMcaPgContext({
    user,
    contextData: { academic_level: academicLevel, department_code: departmentCode, department_name: departmentName },
  });

  const [facultyList, setFacultyList] = useState([]);
  const [crossFacultyList, setCrossFacultyList] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [draftAssignments, setDraftAssignments] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [ownRes, crossRes, allocRes] = await Promise.all([
        hodService.getFacultyProfiles({ academic_level: academicLevel || undefined }).catch(() => []),
        hodService.getCrossDepartmentFaculty().catch(() => []),
        hodService.getAllAllocations({ academic_year: academicYear || undefined }).catch(() => []),
      ]);
      const fac = Array.isArray(ownRes) ? ownRes : [];
      const cross = Array.isArray(crossRes) ? crossRes : [];
      const allocList = Array.isArray(allocRes) ? allocRes : allocRes?.results || [];
      setFacultyList(fac);
      setCrossFacultyList(cross);
      setAllocations(allocList);

      const map = {};
      allocList.forEach((a) => {
        const key = String(a.id || a.course_basket_item_id || a.subject_id);
        map[key] = a.teacher_id ? String(a.teacher_id) : '';
      });
      setDraftAssignments(map);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load subject allocations.');
    } finally {
      setLoading(false);
    }
  }, [academicLevel, academicYear]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (isMba) {
    return (
      <MbaSubjectAllocationScreen
        facultyList={facultyList}
        crossFacultyList={crossFacultyList}
        readOnly={isReadOnlyMode}
      />
    );
  }
  if (isMca) {
    return (
      <McaSubjectAllocationScreen
        facultyList={facultyList}
        crossFacultyList={crossFacultyList}
        readOnly={isReadOnlyMode}
      />
    );
  }

  const allFacultyOptions = [
    { value: '', label: '-- Unassigned --' },
    ...facultyList.map((f) => ({
      value: String(f.id),
      label: `${f.full_name || f.name || f.username} (Own Dept)`,
    })),
    ...crossFacultyList.map((f) => ({
      value: String(f.id),
      label: `${f.full_name || f.name || f.username} (${f.department_code || f.department_name || 'External'})`,
    })),
  ];

  const handleSaveBulk = async () => {
    if (isReadOnlyMode) return;
    try {
      setSaving(true);
      setNotice('');
      const payloadRows = allocations.map((a) => {
        const key = String(a.id || a.course_basket_item_id || a.subject_id);
        return {
          course_basket_item_id: a.course_basket_item_id || a.id,
          subject_id: a.subject_id,
          teacher_id: draftAssignments[key] ? Number(draftAssignments[key]) : null,
          academic_class_id: a.academic_class_id,
        };
      });
      await hodService.saveBulkAllocations({ allocations: payloadRows });
      setNotice('Faculty subject allocations saved cleanly.');
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to save faculty allocations.');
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
        eyebrow="FACULTY ASSIGNMENT"
        title="Subject Allocation"
        subtitle="Assign internal or cross-department faculty to active courses"
      />

      {error ? <ErrorBanner message={error} onRetry={loadData} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      {loading ? (
        <LoadingState label="Loading allocations..." />
      ) : allocations.length === 0 ? (
        <EmptyState title="No configured subjects found for allocation" />
      ) : (
        <>
          {allocations.map((a, idx) => {
            const key = String(a.id || a.course_basket_item_id || a.subject_id || idx);
            return (
              <Card key={key}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: COLORS.primary }}>
                    {a.subject_code} · Sem {a.semester_number || a.semester || '—'}
                  </Text>
                  <Badge label={a.paper_type || 'CORE'} tone="emerald" />
                </View>
                <Text style={{ fontSize: 14, fontWeight: '700', color: COLORS.text, marginBottom: 8 }}>
                  {a.subject_name}
                </Text>
                <SelectorField
                  label="Assigned Faculty"
                  value={draftAssignments[key] || ''}
                  options={allFacultyOptions}
                  onChange={(val) => {
                    if (!isReadOnlyMode) {
                      setDraftAssignments((prev) => ({ ...prev, [key]: val }));
                    }
                  }}
                />
              </Card>
            );
          })}
          {!isReadOnlyMode ? (
            <ActionButton label="Save All Allocations" loading={saving} onPress={handleSaveBulk} />
          ) : null}
        </>
      )}
    </ScrollView>
  );
}
