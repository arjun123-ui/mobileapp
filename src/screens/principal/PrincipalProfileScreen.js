import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { principalService } from '../../api/principalService';
import { useAuth } from '../../context/AuthContext';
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

const toFormState = (data) => ({
  first_name: data?.first_name ?? '',
  last_name: data?.last_name ?? '',
  phone_number: data?.phone_number ?? '',
  employee_id: data?.employee_id ?? '',
  designation: data?.designation ?? '',
  qualification: data?.qualification ?? data?.qualifications ?? '',
  specialization: data?.specialization ?? '',
  experience_years:
    data?.experience_years !== null && data?.experience_years !== undefined
      ? String(data.experience_years)
      : '',
  blood_group: data?.blood_group ?? '',
  office_location: data?.office_location ?? '',
  bio: data?.bio ?? '',
});

export default function PrincipalProfileScreen() {
  const { updateUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState(toFormState(null));
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [pwdForm, setPwdForm] = useState({
    old_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState({ type: '', text: '' });

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const data = await principalService.getPrincipalProfile();
      setProfile(data);
      setForm(toFormState(data));
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load Principal profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSaveProfile = async () => {
    try {
      setSaving(true);
      setFeedback('');
      const updated = await principalService.updatePrincipalProfile({
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        phone_number: form.phone_number.trim(),
        employee_id: form.employee_id.trim(),
        designation: form.designation.trim(),
        qualification: form.qualification.trim(),
        qualifications: form.qualification.trim(),
        specialization: form.specialization.trim(),
        experience_years: form.experience_years === '' ? null : Number(form.experience_years),
        blood_group: form.blood_group,
        office_location: form.office_location.trim(),
        bio: form.bio.trim(),
      });
      setProfile(updated);
      setForm(toFormState(updated));
      setEditing(false);
      if (typeof updateUser === 'function') {
        updateUser({
          first_name: updated.first_name,
          last_name: updated.last_name,
          phone_number: updated.phone_number,
        });
      }
      setFeedback('Profile updated cleanly.');
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    setPwdFeedback({ type: '', text: '' });
    if (!pwdForm.old_password || !pwdForm.new_password || !pwdForm.confirm_password) {
      setPwdFeedback({ type: 'error', text: 'All password fields are required.' });
      return;
    }
    if (pwdForm.new_password !== pwdForm.confirm_password) {
      setPwdFeedback({ type: 'error', text: 'New password and confirm password do not match.' });
      return;
    }
    try {
      setPwdSaving(true);
      const res = await principalService.changePassword(pwdForm);
      setPwdForm({ old_password: '', new_password: '', confirm_password: '' });
      setPwdFeedback({ type: 'success', text: res?.message || 'Password updated successfully.' });
    } catch (err) {
      setPwdFeedback({
        type: 'error',
        text: err?.response?.data?.detail || 'Failed to update password.',
      });
    } finally {
      setPwdSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading Principal profile..." />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadProfile} />}
    >
      <SectionHeader
        eyebrow="PRINCIPAL PROFILE"
        title={`${profile?.first_name || ''} ${profile?.last_name || ''}`.trim() || profile?.username || 'Principal'}
        subtitle={profile?.email || ''}
        rightNode={
          <ActionButton
            label={editing ? 'Cancel' : 'Edit Profile'}
            variant="secondary"
            onPress={() => setEditing((v) => !v)}
          />
        }
      />

      {error ? <ErrorBanner message={error} onRetry={loadProfile} /> : null}
      {feedback ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{feedback}</Text>
        </Card>
      ) : null}

      <Card>
        {!editing ? (
          <>
            <InfoRow label="Email" value={profile?.email} />
            <InfoRow label="Phone" value={profile?.phone_number} />
            <InfoRow label="Employee ID" value={profile?.employee_id} />
            <InfoRow label="Designation" value={profile?.designation} />
            <InfoRow label="Qualification" value={profile?.qualification || profile?.qualifications} />
            <InfoRow label="Office Location" value={profile?.office_location} />
            <InfoRow label="Bio" value={profile?.bio} />
          </>
        ) : (
          <>
            <InputField label="First Name" value={form.first_name} onChangeText={(v) => setForm((f) => ({ ...f, first_name: v }))} />
            <InputField label="Last Name" value={form.last_name} onChangeText={(v) => setForm((f) => ({ ...f, last_name: v }))} />
            <InputField label="Phone Number" value={form.phone_number} onChangeText={(v) => setForm((f) => ({ ...f, phone_number: v }))} />
            <InputField label="Employee ID" value={form.employee_id} onChangeText={(v) => setForm((f) => ({ ...f, employee_id: v }))} />
            <InputField label="Designation" value={form.designation} onChangeText={(v) => setForm((f) => ({ ...f, designation: v }))} />
            <InputField label="Qualification" value={form.qualification} onChangeText={(v) => setForm((f) => ({ ...f, qualification: v }))} />
            <InputField label="Office Location" value={form.office_location} onChangeText={(v) => setForm((f) => ({ ...f, office_location: v }))} />
            <InputField label="Bio" value={form.bio} onChangeText={(v) => setForm((f) => ({ ...f, bio: v }))} multiline />
            <ActionButton label="Save Changes" loading={saving} onPress={handleSaveProfile} />
          </>
        )}
      </Card>

      <Card>
        <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, marginBottom: 10 }}>
          Change Password
        </Text>
        {pwdFeedback.text ? (
          <Card
            style={{
              backgroundColor: pwdFeedback.type === 'error' ? COLORS.roseBg : COLORS.emeraldBg,
              borderColor: pwdFeedback.type === 'error' ? COLORS.roseBorder : COLORS.emeraldBorder,
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: '700',
                color: pwdFeedback.type === 'error' ? COLORS.roseText : COLORS.emeraldText,
              }}
            >
              {pwdFeedback.text}
            </Text>
          </Card>
        ) : null}
        <InputField
          label="Current Password"
          value={pwdForm.old_password}
          onChangeText={(v) => setPwdForm((p) => ({ ...p, old_password: v }))}
          secureTextEntry
        />
        <InputField
          label="New Password"
          value={pwdForm.new_password}
          onChangeText={(v) => setPwdForm((p) => ({ ...p, new_password: v }))}
          secureTextEntry
        />
        <InputField
          label="Confirm New Password"
          value={pwdForm.confirm_password}
          onChangeText={(v) => setPwdForm((p) => ({ ...p, confirm_password: v }))}
          secureTextEntry
        />
        <ActionButton label="Update Password" loading={pwdSaving} onPress={handleChangePassword} />
      </Card>
    </ScrollView>
  );
}
