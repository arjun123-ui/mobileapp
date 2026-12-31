import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { hodService } from '../../../api/hodService';
import { teacherService } from '../../../api/teacherService';
import { useHodStream, useResolvedReadOnly } from '../../../context/HodStreamContext';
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

export default function ClassTeacherAssignmentScreen({ academicLevel: propLevel, departmentId: propDeptId, readOnly = false }) {
  const isReadOnlyMode = useResolvedReadOnly({ readOnly });
  const hodStream = useHodStream();
  const effectiveLevel = propLevel || hodStream.academicLevel || '';
  const effectiveDeptId = propDeptId || hodStream.departmentId || '';

  const [batches, setBatches] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [selectedByClass, setSelectedByClass] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = {
        view: 'batches',
        archived: 'false',
        ...(effectiveLevel ? { academic_level: effectiveLevel } : {}),
        ...(effectiveDeptId ? { department: effectiveDeptId } : {}),
      };
      const [ctRes, facRes] = await Promise.all([
        teacherService.getClassTeacherAssignments(params),
        hodService.getFacultyProfiles({
          ...(effectiveLevel ? { academic_level: effectiveLevel } : {}),
          ...(effectiveDeptId ? { department: effectiveDeptId } : {}),
        }),
      ]);
      const list = Array.isArray(ctRes) ? ctRes : ctRes?.results || [];
      setBatches(list);
      setTeachers(Array.isArray(facRes) ? facRes : []);
      const map = {};
      list.forEach((b) => {
        const cid = String(b.academic_class_id || b.id);
        map[cid] = b.class_teacher_id ? String(b.class_teacher_id) : '';
      });
      setSelectedByClass(map);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load class teacher assignments.');
    } finally {
      setLoading(false);
    }
  }, [effectiveLevel, effectiveDeptId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAssign = async (cls) => {
    if (isReadOnlyMode) return;
    const cid = cls.academic_class_id || cls.id;
    const fid = selectedByClass[String(cid)];
    if (!fid) return;
    try {
      setSavingId(cid);
      setNotice('');
      await hodService.assignClassTeacher(cid, Number(fid));
      setNotice('Class teacher assigned successfully.');
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to assign class teacher.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
    >
      <SectionHeader eyebrow="CLASS ADVISORS" title="Class Teacher Assignment" />
      {error ? <ErrorBanner message={error} onRetry={loadData} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      {loading ? (
        <LoadingState label="Loading class cohorts..." />
      ) : batches.length === 0 ? (
        <EmptyState title="No classes configured" />
      ) : (
        batches.map((cls) => {
          const cid = String(cls.academic_class_id || cls.id);
          return (
            <Card key={cid}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                  {cls.class_name || cls.course_code || `Class #${cid}`}
                </Text>
                <Badge
                  label={cls.faculty_name ? 'Assigned' : 'Unassigned'}
                  tone={cls.faculty_name ? 'emerald' : 'amber'}
                />
              </View>
              <Text style={{ fontSize: 11, color: COLORS.textMuted, marginBottom: 8 }}>
                {cls.admission_batch || cls.academic_year_name || ''} · Current: {cls.faculty_name || 'None'}
              </Text>
              <SelectorField
                label="Faculty Advisor"
                value={selectedByClass[cid] || ''}
                options={[
                  { value: '', label: '-- Select Faculty --' },
                  ...teachers.map((t) => ({
                    value: String(t.id),
                    label: t.full_name || t.name || t.username,
                  })),
                ]}
                onChange={(val) => {
                  if (!isReadOnlyMode) setSelectedByClass((p) => ({ ...p, [cid]: val }));
                }}
              />
              {!isReadOnlyMode ? (
                <ActionButton
                  label="Assign Class Teacher"
                  loading={savingId === (cls.academic_class_id || cls.id)}
                  onPress={() => handleAssign(cls)}
                />
              ) : null}
            </Card>
          );
        })
      )}
    </ScrollView>
  );
}
