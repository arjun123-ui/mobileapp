import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Modal, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { hodService } from '../../../api/hodService';
import { useHodStream, useResolvedReadOnly } from '../../../context/HodStreamContext';
import FacultyDetailModal from '../../../components/principal/FacultyDetailModal';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  InputField,
  LoadingState,
  SearchInput,
  SectionHeader,
} from '../../../components/ui/NativeUI';

export default function TeachersProfilesScreen({
  academicLevel: propLevel,
  departmentId: propDeptId,
  filterContext = null,
  readOnly = false,
  isPrincipalReadOnly = false,
  isPrincipalView = false,
  canEdit = true,
}) {
  const isReadOnlyMode = useResolvedReadOnly({
    readOnly,
    isPrincipalReadOnly,
    isPrincipalView,
    canEdit,
  });
  const hodStream = useHodStream();
  const effectiveLevel = filterContext?.academic_level || propLevel || hodStream.academicLevel || '';
  const effectiveDeptId = filterContext?.department_id || propDeptId || hodStream.departmentId || '';

  const [teachers, setTeachers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detailFaculty, setDetailFaculty] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ first_name: '', last_name: '', phone_number: '', designation: '', employee_id: '' });
  const [saving, setSaving] = useState(false);

  const loadProfiles = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = {};
      if (effectiveLevel) params.academic_level = effectiveLevel;
      if (effectiveDeptId) params.department = effectiveDeptId;
      const data = await hodService.getFacultyProfiles(params, { timeout: 60000 });
      setTeachers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load faculty profiles.');
    } finally {
      setLoading(false);
    }
  }, [effectiveLevel, effectiveDeptId]);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter((t) =>
      `${t.full_name || t.name || ''} ${t.email || ''} ${t.employee_id || ''} ${t.designation || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [teachers, searchQuery]);

  const handleSave = async () => {
    if (!editing?.id) return;
    try {
      setSaving(true);
      await hodService.updateFacultyProfile(editing.id, {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        phone_number: form.phone_number.trim(),
        designation: form.designation.trim(),
        employee_id: form.employee_id.trim(),
      });
      setEditing(null);
      await loadProfiles();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to update faculty profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (t) => {
    Alert.alert('Remove Faculty', `Remove ${t.full_name || t.name || t.username}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await hodService.deleteFacultyProfile(t.id);
            await loadProfiles();
          } catch (err) {
            setError(err?.response?.data?.detail || 'Could not remove faculty.');
          }
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadProfiles} />}
    >
      <SectionHeader eyebrow="FACULTY DIRECTORY" title={`Faculty Profiles (${filtered.length})`} />
      <SearchInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search by name, email or employee ID..." />

      {error ? <ErrorBanner message={error} onRetry={loadProfiles} /> : null}

      <View style={{ marginTop: 10 }}>
        {loading ? (
          <LoadingState label="Loading faculty profiles..." />
        ) : filtered.length === 0 ? (
          <EmptyState title="No faculty found" />
        ) : (
          filtered.map((t) => (
            <TouchableOpacity
              key={t.id}
              activeOpacity={0.8}
              onPress={() => setDetailFaculty(t)}
            >
              <Card>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                    {t.full_name || t.name || `${t.first_name || ''} ${t.last_name || ''}`.trim() || t.username}
                  </Text>
                  <Badge label={t.designation || 'Faculty'} tone="emerald" />
                </View>
                <InfoRow label="Email" value={t.email} />
                <InfoRow label="Phone" value={t.phone_number} />
                <InfoRow label="Employee ID" value={t.employee_id} />
                <InfoRow label="Department" value={t.department_name || t.department_code} />
                <InfoRow label="Qualification" value={t.qualification} />
                <View style={{ marginTop: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Badge label="Tap for Profile, Subjects & Workload →" tone="sky" />
                </View>
                {!isReadOnlyMode ? (
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    <View style={{ flex: 1 }}>
                      <ActionButton
                        label="Edit"
                        variant="secondary"
                        onPress={() => {
                          setEditing(t);
                          setForm({
                            first_name: t.first_name || '',
                            last_name: t.last_name || '',
                            phone_number: t.phone_number || '',
                            designation: t.designation || '',
                            employee_id: t.employee_id || '',
                          });
                        }}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <ActionButton label="Delete" variant="danger" onPress={() => handleDelete(t)} />
                    </View>
                  </View>
                ) : null}
              </Card>
            </TouchableOpacity>
          ))
        )}
      </View>

      <FacultyDetailModal
        visible={Boolean(detailFaculty)}
        faculty={detailFaculty}
        academicLevel={effectiveLevel}
        departmentId={effectiveDeptId}
        onClose={() => setDetailFaculty(null)}
      />

      <Modal visible={Boolean(editing)} animationType="slide" onRequestClose={() => setEditing(null)}>
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', marginBottom: 12 }}>Edit Faculty Profile</Text>
          <InputField label="First Name" value={form.first_name} onChangeText={(v) => setForm((f) => ({ ...f, first_name: v }))} />
          <InputField label="Last Name" value={form.last_name} onChangeText={(v) => setForm((f) => ({ ...f, last_name: v }))} />
          <InputField label="Phone" value={form.phone_number} onChangeText={(v) => setForm((f) => ({ ...f, phone_number: v }))} />
          <InputField label="Employee ID" value={form.employee_id} onChangeText={(v) => setForm((f) => ({ ...f, employee_id: v }))} />
          <InputField label="Designation" value={form.designation} onChangeText={(v) => setForm((f) => ({ ...f, designation: v }))} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><ActionButton label="Cancel" variant="secondary" onPress={() => setEditing(null)} /></View>
            <View style={{ flex: 1 }}><ActionButton label="Save" loading={saving} onPress={handleSave} /></View>
          </View>
        </ScrollView>
      </Modal>
    </ScrollView>
  );
}
