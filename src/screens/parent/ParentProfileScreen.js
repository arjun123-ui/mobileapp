import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text } from 'react-native';
import { parentService } from '../../api/parentService';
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

export default function ParentProfileScreen() {
  const [profile, setProfile] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ full_name: '', phone_number: '', email: '' });
  const [pwdForm, setPwdForm] = useState({ old_password: '', new_password: '', confirm_password: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await parentService.getParentProfile();
      setProfile(res);
      setForm({
        full_name: res?.full_name || '',
        phone_number: res?.phone_number || '',
        email: res?.email || '',
      });
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load parent profile.');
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
      const updated = await parentService.updateParentProfile(form);
      setProfile(updated);
      setEditing(false);
      setNotice('Parent profile updated cleanly.');
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePwd = async () => {
    if (!pwdForm.old_password || !pwdForm.new_password || pwdForm.new_password !== pwdForm.confirm_password) {
      setError('Check current password and ensure new passwords match.');
      return;
    }
    try {
      setSaving(true);
      await parentService.changePassword(pwdForm);
      setPwdForm({ old_password: '', new_password: '', confirm_password: '' });
      setNotice('Password changed cleanly.');
    } catch (err) {
      setError(err?.response?.data?.detail || 'Password update failed.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading Parent Profile..." />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadProfile} />}
    >
      <SectionHeader
        eyebrow="GUARDIAN ACCOUNT"
        title={profile?.full_name || 'My Profile'}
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
            <InfoRow label="Full Name" value={profile?.full_name} />
            <InfoRow label="Phone Number" value={profile?.phone_number} />
            <InfoRow label="Email" value={profile?.email} />
            <InfoRow label="Relationship" value={profile?.relationship} />
          </>
        ) : (
          <>
            <InputField label="Full Name" value={form.full_name} onChangeText={(v) => setForm((f) => ({ ...f, full_name: v }))} />
            <InputField label="Phone" value={form.phone_number} onChangeText={(v) => setForm((f) => ({ ...f, phone_number: v }))} />
            <InputField label="Email" value={form.email} onChangeText={(v) => setForm((f) => ({ ...f, email: v }))} autoCapitalize="none" />
            <ActionButton label="Save Profile" loading={saving} onPress={handleSave} />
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
