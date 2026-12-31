import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { subjectTeacherService } from '../../api/subjectTeacher';
import { authStorage } from '../../auth/storage';
import { useNavigate } from '../../navigation/RouterContext';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  ErrorBanner,
  InfoRow,
  LoadingState,
  SectionHeader,
} from '../../components/ui/NativeUI';

export default function HodProfileScreen() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const data = await subjectTeacherService.getMyProfile();
      setProfile(data);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load HOD profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSwitchToFacultyProfile = () => {
    authStorage.setItemSync('role_choice_confirmed', 'true');
    authStorage.setItemSync('hod_active_mode', 'FACULTY');
    navigate('/subject-teacher/profile');
  };

  if (loading) return <LoadingState label="Loading HOD profile..." />;
  if (error || !profile) {
    return (
      <View style={{ flex: 1, padding: 16, backgroundColor: COLORS.bg }}>
        <ErrorBanner message={error || 'Profile unavailable.'} onRetry={loadProfile} />
      </View>
    );
  }

  const fullName =
    profile.full_name || `${profile.first_name || ''} ${profile.last_name || ''}`.trim() || profile.username;
  const assignedSubjects = Array.isArray(profile.assigned_subjects) ? profile.assigned_subjects : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadProfile} />}
    >
      <SectionHeader
        eyebrow="HEAD OF DEPARTMENT"
        title={fullName}
        subtitle={profile.department_name || ''}
        rightNode={
          <ActionButton label="Faculty Mode" variant="secondary" onPress={handleSwitchToFacultyProfile} />
        }
      />

      <Card>
        <InfoRow label="Email" value={profile.email} />
        <InfoRow label="Phone" value={profile.phone_number} />
        <InfoRow label="Employee ID" value={profile.employee_id} />
        <InfoRow label="Designation" value={profile.designation} />
        <InfoRow label="Qualification" value={profile.qualification || profile.qualifications} />
        <InfoRow label="Department Code" value={profile.department_code} />
      </Card>

      <Card>
        <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, marginBottom: 8 }}>
          Assigned Teaching Subjects ({assignedSubjects.length})
        </Text>
        {assignedSubjects.length === 0 ? (
          <Text style={{ fontSize: 12, color: COLORS.textMuted }}>No assigned teaching subjects.</Text>
        ) : (
          assignedSubjects.map((s, idx) => (
            <View
              key={idx}
              style={{
                paddingVertical: 8,
                borderTopWidth: 1,
                borderTopColor: COLORS.border,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: COLORS.text }}>
                  {s.subject_name || s.name}
                </Text>
                <Text style={{ fontSize: 11, color: COLORS.textMuted }}>{s.subject_code || s.code}</Text>
              </View>
              <Badge label={`Sem ${s.semester || '—'}`} tone="emerald" />
            </View>
          ))
        )}
      </Card>
    </ScrollView>
  );
}
