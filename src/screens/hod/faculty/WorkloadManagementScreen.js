import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { hodService } from '../../../api/hodService';
import { useHodStream } from '../../../context/HodStreamContext';
import FacultyDetailModal from '../../../components/principal/FacultyDetailModal';
import {
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  LoadingState,
  SectionHeader,
} from '../../../components/ui/NativeUI';

export default function WorkloadManagementScreen({ academicLevel: propLevel, departmentId: propDeptId }) {
  const hodStream = useHodStream();
  const effectiveLevel = propLevel || hodStream.academicLevel || '';
  const effectiveDeptId = propDeptId || hodStream.departmentId || '';

  const [teachers, setTeachers] = useState([]);
  const [selectedFaculty, setSelectedFaculty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadWorkload = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = {};
      if (effectiveLevel) params.academic_level = effectiveLevel;
      if (effectiveDeptId) params.department = effectiveDeptId;
      const data = await hodService.getFacultyProfiles(params, { timeout: 60000 });
      setTeachers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load workload distribution.');
    } finally {
      setLoading(false);
    }
  }, [effectiveLevel, effectiveDeptId]);

  useEffect(() => {
    loadWorkload();
  }, [loadWorkload]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadWorkload} />}
    >
      <SectionHeader eyebrow="HOURS & SUBJECT LOAD" title="Faculty Workload" />
      {error ? <ErrorBanner message={error} onRetry={loadWorkload} /> : null}
      {loading ? (
        <LoadingState label="Loading workload summary..." />
      ) : teachers.length === 0 ? (
        <EmptyState title="No faculty records found" />
      ) : (
        teachers.map((t) => {
          const subs = Array.isArray(t.assigned_subjects) ? t.assigned_subjects : [];
          return (
            <TouchableOpacity
              key={t.id}
              activeOpacity={0.85}
              onPress={() => setSelectedFaculty(t)}
            >
              <Card>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                    {t.full_name || t.name || t.username}
                  </Text>
                  <Badge
                    label={`${t.assigned_subjects_count ?? subs.length} subject(s)`}
                    tone="emerald"
                  />
                </View>
                <InfoRow label="Weekly Hours" value={t.weekly_hours ?? t.total_hours ?? '—'} />
                <InfoRow label="Class Advisor" value={t.class_teacher_for || t.assigned_class_name || 'No'} />
                {subs.slice(0, 6).map((s, i) => (
                  <Text key={i} style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 3 }}>
                    • {s.subject_code || s.code || ''} {s.subject_name || s.name}
                    {s.semester ? ` (Sem ${s.semester})` : ''}
                  </Text>
                ))}
                <View style={{ marginTop: 8 }}>
                  <Badge label="Tap for Schedule, Leaves & Subs →" tone="sky" />
                </View>
              </Card>
            </TouchableOpacity>
          );
        })
      )}

      <FacultyDetailModal
        visible={Boolean(selectedFaculty)}
        faculty={selectedFaculty}
        academicLevel={effectiveLevel}
        departmentId={effectiveDeptId}
        onClose={() => setSelectedFaculty(null)}
      />
    </ScrollView>
  );
}
