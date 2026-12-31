import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { principalService } from '../../api/principalService';
import { useAuth } from '../../context/AuthContext';
import { authStorage } from '../../auth/storage';
import { useNavigate } from '../../navigation/RouterContext';
import {
  ActionButton,
  Card,
  COLORS,
  ErrorBanner,
  InputField,
  SectionHeader,
} from '../../components/ui/NativeUI';

export default function TeacherSettingsScreen() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ old_password: '', new_password: '', confirm_password: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleChangePwd = async () => {
    setError('');
    setSuccess('');
    if (!form.old_password || !form.new_password || form.new_password !== form.confirm_password) {
      setError('Verify your current password and make sure new passwords match.');
      return;
    }
    try {
      setSaving(true);
      await principalService.changePassword(form);
      setForm({ old_password: '', new_password: '', confirm_password: '' });
      setSuccess('Password changed cleanly.');
    } catch (err) {
      setError(err?.response?.data?.detail || 'Password update failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 14, paddingBottom: 40 }}>
      <SectionHeader eyebrow="SECURITY & SESSION" title="Settings" />
      <Card>
        <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, marginBottom: 8 }}>
          Change Password
        </Text>
        {error ? <ErrorBanner message={error} /> : null}
        {success ? (
          <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{success}</Text>
          </Card>
        ) : null}
        <InputField label="Current Password" value={form.old_password} onChangeText={(v) => setForm((p) => ({ ...p, old_password: v }))} secureTextEntry />
        <InputField label="New Password" value={form.new_password} onChangeText={(v) => setForm((p) => ({ ...p, new_password: v }))} secureTextEntry />
        <InputField label="Confirm Password" value={form.confirm_password} onChangeText={(v) => setForm((p) => ({ ...p, confirm_password: v }))} secureTextEntry />
        <ActionButton label="Update Password" loading={saving} onPress={handleChangePwd} />
      </Card>

      <Card>
        <ActionButton
          label="Switch Role Mode (Subject / Class Teacher)"
          variant="secondary"
          onPress={() => {
            authStorage.removeItemSync('teacher_active_mode');
            navigate('/teacher/role-chooser');
          }}
        />
        <View style={{ marginTop: 10 }}>
          <ActionButton
            label="Sign Out"
            variant="danger"
            onPress={() => {
              if (logout) logout();
              navigate('/login', { replace: true });
            }}
          />
        </View>
      </Card>
    </ScrollView>
  );
}
