import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { teacherService } from '../../api/teacherService';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from '../../navigation/RouterContext';
import { isMbaPgContext } from '../../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../../pages/pg/shared/isMcaPgScope';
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
} from '../../components/ui/NativeUI';

export default function TeacherStudentsScreen() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [students, setStudents] = useState([]);
  const [classMeta, setClassMeta] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    roll_number: '',
    admission_number: '',
    email: '',
    phone_number: '',
    parent_name: '',
    parent_phone: '',
    parent_password: '',
    password: '',
  });

  const loadRoster = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await teacherService.getClassRoster();
      setClassMeta(res);
      setStudents(Array.isArray(res?.students) ? res.students : Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load class students.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  const isMca = isMcaPgContext({ user, contextData: classMeta });
  const isMba = isMbaPgContext({ user, contextData: classMeta });

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) =>
      `${s.full_name || s.name || ''} ${s.roll_number || ''} ${s.admission_number || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [students, searchQuery]);

  const handleSaveStudent = async () => {
    if (!form.first_name.trim()) return;
    try {
      setSaving(true);
      setError('');
      if (editingStudent) {
        await teacherService.updateStudentProfile(editingStudent.student_id || editingStudent.id, form);
      } else {
        await teacherService.addStudent(form);
      }
      setModalOpen(false);
      await loadRoster();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not save student record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (s) => {
    Alert.alert('Delete Student', `Permanently delete ${s.full_name || s.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await teacherService.deleteStudentPermanently(s.student_id || s.id, s.enrollment_id);
            await loadRoster();
          } catch (err) {
            setError(err?.response?.data?.detail || 'Failed to remove student.');
          }
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadRoster} />}
    >
      <SectionHeader
        eyebrow="CLASS STUDENTS HUB"
        title={`Students (${filtered.length})`}
        rightNode={
          <ActionButton
            label="+ Add Student"
            onPress={() => {
              setEditingStudent(null);
              setForm({
                first_name: '',
                last_name: '',
                roll_number: '',
                admission_number: '',
                email: '',
                phone_number: '',
                parent_name: '',
                parent_phone: '',
                parent_password: '',
                password: '',
              });
              setModalOpen(true);
            }}
          />
        }
      />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
        {[
          { label: 'Course Reg', path: '/teacher/students/course-registration' },
          { label: 'Marks', path: '/teacher/students/marks' },
          { label: 'Notes', path: '/teacher/students/notes' },
          { label: 'Progress Report', path: '/teacher/progress-report' },
          ...(!isMca && !isMba ? [{ label: 'External', path: '/teacher/external-students' }] : []),
        ].map((lnk) => (
          <TouchableOpacity
            key={lnk.path}
            onPress={() => navigate(lnk.path)}
            style={{
              backgroundColor: COLORS.emeraldBg,
              borderColor: COLORS.emeraldBorder,
              borderWidth: 1,
              paddingHorizontal: 10,
              paddingVertical: 7,
              borderRadius: 8,
            }}
          >
            <Text style={{ fontSize: 11, fontWeight: '800', color: COLORS.primary }}>{lnk.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <SearchInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search roll, admission or name..." />
      {error ? <ErrorBanner message={error} onRetry={loadRoster} /> : null}

      <View style={{ marginTop: 10 }}>
        {loading ? (
          <LoadingState label="Loading class roster..." />
        ) : filtered.length === 0 ? (
          <EmptyState title="No students in this class" />
        ) : (
          filtered.map((s) => (
            <Card key={s.student_id || s.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                  {s.full_name || s.name}
                </Text>
                <Badge label={`Roll ${s.roll_number || '—'}`} tone="emerald" />
              </View>
              <InfoRow label="Admission No" value={s.admission_number} />
              <InfoRow label="Phone" value={s.phone_number || s.mobile_number} />
              <InfoRow label="Parent / Phone" value={`${s.parent_name || '—'} · ${s.parent_phone || '—'}`} />
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <View style={{ flex: 1 }}>
                  <ActionButton
                    label="Edit"
                    variant="secondary"
                    onPress={() => {
                      setEditingStudent(s);
                      setForm({
                        first_name: s.first_name || '',
                        last_name: s.last_name || '',
                        roll_number: String(s.roll_number || ''),
                        admission_number: String(s.admission_number || ''),
                        email: s.email || '',
                        phone_number: s.phone_number || '',
                        parent_name: s.parent_name || '',
                        parent_phone: s.parent_phone || '',
                        parent_password: '',
                        password: '',
                      });
                      setModalOpen(true);
                    }}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <ActionButton label="Delete" variant="danger" onPress={() => handleDelete(s)} />
                </View>
              </View>
            </Card>
          ))
        )}
      </View>

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', marginBottom: 12 }}>
            {editingStudent ? 'Edit Student & Parent Profile' : 'Add New Student'}
          </Text>
          <InputField label="First Name *" value={form.first_name} onChangeText={(v) => setForm((f) => ({ ...f, first_name: v }))} />
          <InputField label="Last Name" value={form.last_name} onChangeText={(v) => setForm((f) => ({ ...f, last_name: v }))} />
          <InputField label="Roll Number" value={form.roll_number} onChangeText={(v) => setForm((f) => ({ ...f, roll_number: v }))} />
          <InputField label="Admission Number" value={form.admission_number} onChangeText={(v) => setForm((f) => ({ ...f, admission_number: v }))} />
          <InputField label="Student Email" value={form.email} onChangeText={(v) => setForm((f) => ({ ...f, email: v }))} autoCapitalize="none" />
          <InputField label="Student Phone" value={form.phone_number} onChangeText={(v) => setForm((f) => ({ ...f, phone_number: v }))} keyboardType="phone-pad" />
          <InputField label="Parent Name" value={form.parent_name} onChangeText={(v) => setForm((f) => ({ ...f, parent_name: v }))} />
          <InputField label="Parent Phone" value={form.parent_phone} onChangeText={(v) => setForm((f) => ({ ...f, parent_phone: v }))} keyboardType="phone-pad" />
          <InputField label="Parent Password (Optional / Update)" value={form.parent_password} onChangeText={(v) => setForm((f) => ({ ...f, parent_password: v }))} secureTextEntry />
          {!editingStudent ? (
            <InputField label="Student Initial Password" value={form.password} onChangeText={(v) => setForm((f) => ({ ...f, password: v }))} secureTextEntry />
          ) : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><ActionButton label="Cancel" variant="secondary" onPress={() => setModalOpen(false)} /></View>
            <View style={{ flex: 1 }}><ActionButton label="Save Student" loading={saving} onPress={handleSaveStudent} /></View>
          </View>
        </ScrollView>
      </Modal>
    </ScrollView>
  );
}
