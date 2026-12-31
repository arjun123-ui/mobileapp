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
  LoadingState,
  SectionHeader,
  SelectorField,
} from '../../../components/ui/NativeUI';

export default function McaCourseRegistrationScreen({
  isClassTeacher = false,
  studentId: propStudentId = null,
  readOnly = false,
}) {
  const [semester, setSemester] = useState('1');
  const [selectedStudentId, setSelectedStudentId] = useState(propStudentId ? String(propStudentId) : '');
  const [data, setData] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadOptions = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = { semester: Number(semester) };
      if (selectedStudentId) params.student_id = selectedStudentId;
      const res = await mcaBasketService.getRegistrationOptions(params);
      setData(res);
      const roster = Array.isArray(res?.roster) ? res.roster : [];
      if (isClassTeacher && !selectedStudentId && roster[0]?.student_id) {
        setSelectedStudentId(String(roster[0].student_id));
      }
      const courses = res?.scheme?.courses || [];
      const savedIds = res?.enrollment?.selected_subject_ids;
      if (Array.isArray(savedIds) && savedIds.length > 0) {
        setSelectedIds(savedIds.map(Number));
      } else {
        setSelectedIds(courses.map((c) => Number(c.subject_id || c.id)).filter(Boolean));
      }
    } catch (err) {
      setError(err?.response?.data?.detail || 'Unable to load PG MCA course registration.');
    } finally {
      setLoading(false);
    }
  }, [semester, selectedStudentId, isClassTeacher]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  const handleRegister = async () => {
    if (readOnly) return;
    try {
      setSaving(true);
      setError('');
      await mcaBasketService.registerCourses({
        semester: Number(semester),
        ...(selectedStudentId ? { student_id: Number(selectedStudentId) } : {}),
        selected_subject_ids: selectedIds,
      });
      setNotice('PG MCA semester courses registered successfully.');
      await loadOptions();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to register PG MCA courses.');
    } finally {
      setSaving(false);
    }
  };

  const courses = Array.isArray(data?.scheme?.courses) ? data.scheme.courses : [];
  const roster = Array.isArray(data?.roster) ? data.roster : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadOptions} />}
    >
      <SectionHeader eyebrow="PG MCA COURSES" title="MCA Direct Course Registration" />

      <SelectorField
        label="Semester"
        value={semester}
        options={[1, 2, 3, 4].map((s) => ({ value: String(s), label: `Semester ${s}` }))}
        onChange={setSemester}
      />

      {isClassTeacher && roster.length > 0 ? (
        <SelectorField
          label="Student"
          value={selectedStudentId}
          options={roster.map((r) => ({
            value: String(r.student_id || r.id),
            label: `${r.full_name || r.student_name} (${r.roll_number || '—'})`,
          }))}
          onChange={setSelectedStudentId}
        />
      ) : null}

      {error ? <ErrorBanner message={error} onRetry={loadOptions} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      {loading ? (
        <LoadingState label="Loading semester basket..." />
      ) : courses.length === 0 ? (
        <EmptyState title="No MCA basket subjects published for this semester" />
      ) : (
        <>
          {courses.map((c) => {
            const sid = Number(c.subject_id || c.id);
            const active = selectedIds.includes(sid);
            return (
              <TouchableOpacity
                key={sid}
                disabled={readOnly}
                onPress={() =>
                  setSelectedIds((p) => (p.includes(sid) ? p.filter((x) => x !== sid) : [...p, sid]))
                }
              >
                <Card>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: COLORS.primary }}>
                        {c.subject_code || c.code} · {c.credits ?? 3} cr
                      </Text>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: COLORS.text }}>
                        {c.subject_name || c.name}
                      </Text>
                    </View>
                    <Badge label={active ? '✓ Included' : 'Tap to add'} tone={active ? 'emerald' : 'slate'} />
                  </View>
                </Card>
              </TouchableOpacity>
            );
          })}
          {!readOnly ? (
            <ActionButton label="Save MCA Registration" loading={saving} onPress={handleRegister} />
          ) : null}
        </>
      )}
    </ScrollView>
  );
}
