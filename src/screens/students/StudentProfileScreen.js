import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text } from 'react-native';
import studentService from '../../api/studentService';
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

export default function StudentProfileScreen() {
  const [profile, setProfile] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ phone_number: '', address: '', blood_group: '' });
  const [pwdForm, setPwdForm] = useState({ old_password: '', new_password: '', confirm_password: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await studentService.getProfile();
      setProfile(res);
      setForm({
        phone_number: res?.phone_number || '',
        address: res?.address || '',
        blood_group: res?.blood_group || '',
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
      const updated = await studentService.updateProfile(form);
      setProfile(updated);
      setEditing(false);
      setNotice('Profile updated cleanly.');
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePwd = async () => {
    if (!pwdForm.old_password || !pwdForm.new_password || pwdForm.new_password !== pwdForm.confirm_password) {
      setError('Verify passwords match.');
      return;
    }
    try {
      setSaving(true);
      await studentService.changePassword(pwdForm);
      setPwdForm({ old_password: '', new_password: '', confirm_password: '' });
      setNotice('Password changed successfully.');
    } catch (err) {
      setError(err?.response?.data?.detail || 'Password change failed.');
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
        eyebrow="STUDENT ACCOUNT"
        title={profile?.full_name || 'Student Profile'}
        subtitle={`${profile?.class_name || profile?.department_name || ''} · Adm ${profile?.admission_number || '—'}`}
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
            <InfoRow label="Roll No" value={profile?.roll_number} />
            <InfoRow label="Admission No" value={profile?.admission_number} />
            <InfoRow label="Phone" value={profile?.phone_number} />
            <InfoRow label="Address" value={profile?.address} />
            <InfoRow label="Blood Group" value={profile?.blood_group} />
            <InfoRow label="Parent / Guardian" value={profile?.parent_name} />
          </>
        ) : (
          <>
            <InputField label="Phone Number" value={form.phone_number} onChangeText={(v) => setForm((f) => ({ ...f, phone_number: v }))} />
            <InputField label="Address" value={form.address} onChangeText={(v) => setForm((f) => ({ ...f, address: v }))} multiline />
            <InputField label="Blood Group" value={form.blood_group} onChangeText={(v) => setForm((f) => ({ ...f, blood_group: v }))} />
            <ActionButton label="Save Changes" loading={saving} onPress={handleSave} />
          </>
        )}
      </Card>

      <Card>
        <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, marginBottom: 8 }}>
          Change Password
        </Text>
        <InputField label="Current Password" value={pwdForm.old_password} onChangeText={(v) => setPwdForm((p) => ({ ...p, old_password: v }))} secureTextEntry />
        <InputField label="New Password" value={pwdForm.new_password} onChangeText={(v) => setPwdForm((p) => ({ ...p, new_password: v }))} secureTextEntry />
        <InputField label="Confirm Password" value={pwdForm.confirm_password} onChangeText={(v) => setPwdForm((p) => ({ ...p, confirm_password: v }))} secureTextEntry />
        <ActionButton label="Update Password" loading={saving} onPress={handlePwd} />
      </Card>
    </ScrollView>
  );
}
