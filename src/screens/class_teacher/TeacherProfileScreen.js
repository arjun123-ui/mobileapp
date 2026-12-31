import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text } from 'react-native';
import { teacherService } from '../../api/teacherService';
import { useAuth } from '../../context/AuthContext';
import { emitAppEvent } from '../../utils/events';
import {
  ActionButton,
  Card,
  COLORS,
  ErrorBanner,
  InfoRow,
  InputField,
  LoadingState,
  SectionHeader,
} from '../../components/ui/NativeUI';

export default function TeacherProfileScreen() {
  const { updateUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ first_name: '', last_name: '', phone_number: '', designation: '', qualification: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const data = await teacherService.getMyProfile();
      setProfile(data);
      setForm({
        first_name: data?.first_name || '',
        last_name: data?.last_name || '',
        phone_number: data?.phone_number || '',
        designation: data?.designation || '',
        qualification: data?.qualification || '',
      });
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSave = async () => {
    try {
      setSaving(true);
      setError('');
      const updated = await teacherService.updateMyProfile(form);
      setProfile(updated);
      setEditing(false);
      setNotice('Profile saved cleanly.');
      if (updateUser) {
        updateUser({
          first_name: updated.first_name,
          last_name: updated.last_name,
          full_name: `${updated.first_name || ''} ${updated.last_name || ''}`.trim(),
        });
      }
      emitAppEvent('faculty-profile-updated', updated);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading profile..." />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadProfile} />}
    >
      <SectionHeader
        eyebrow="CLASS TEACHER PROFILE"
        title={profile?.full_name || `${profile?.first_name || ''} ${profile?.last_name || ''}`.trim() || 'Faculty'}
        subtitle={profile?.email || ''}
        rightNode={
          <ActionButton
            label={editing ? 'Cancel' : 'Edit'}
            variant="secondary"
            onPress={() => setEditing((v) => !v)}
          />
        }
      />
      {error ? <ErrorBanner message={error} onRetry={loadProfile} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      <Card>
        {!editing ? (
          <>
            <InfoRow label="Email" value={profile?.email} />
            <InfoRow label="Phone" value={profile?.phone_number} />
            <InfoRow label="Department" value={profile?.department_name || profile?.department_code} />
            <InfoRow label="Employee ID" value={profile?.employee_id} />
            <InfoRow label="Designation" value={profile?.designation} />
            <InfoRow label="Qualification" value={profile?.qualification} />
          </>
        ) : (
          <>
            <InputField label="First Name" value={form.first_name} onChangeText={(v) => setForm((f) => ({ ...f, first_name: v }))} />
            <InputField label="Last Name" value={form.last_name} onChangeText={(v) => setForm((f) => ({ ...f, last_name: v }))} />
            <InputField label="Phone" value={form.phone_number} onChangeText={(v) => setForm((f) => ({ ...f, phone_number: v }))} />
            <InputField label="Designation" value={form.designation} onChangeText={(v) => setForm((f) => ({ ...f, designation: v }))} />
            <InputField label="Qualification" value={form.qualification} onChangeText={(v) => setForm((f) => ({ ...f, qualification: v }))} />
            <ActionButton label="Save Changes" loading={saving} onPress={handleSave} />
          </>
        )}
      </Card>
    </ScrollView>
  );
}
