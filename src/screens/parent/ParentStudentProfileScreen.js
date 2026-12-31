import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { parentService } from '../../api/parentService';
import {
  Card,
  COLORS,
  ErrorBanner,
  InfoRow,
  LoadingState,
  SectionHeader,
  useOutletContext,
} from '../../components/ui/NativeUI';

export default function ParentStudentProfileScreen() {
  const { activeChild } = useOutletContext() || {};
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProfile = useCallback(async () => {
    if (!activeChild?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      const res = await parentService.getStudentProfile({ student_id: activeChild.id });
      setProfile(res);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load student profile.');
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  if (loading) return <LoadingState label="Loading ward profile..." />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadProfile} />}
    >
      <SectionHeader
        eyebrow="STUDENT DOSSIER"
        title={profile?.full_name || activeChild?.name || 'Student Profile'}
        subtitle={profile?.class_name || activeChild?.class_label || ''}
      />
      {error ? <ErrorBanner message={error} onRetry={loadProfile} /> : null}
      <Card>
        <InfoRow label="Admission No" value={profile?.admission_number} />
        <InfoRow label="Roll Number" value={profile?.roll_number} />
        <InfoRow label="Department" value={profile?.department_name} />
        <InfoRow label="Batch / Year" value={profile?.batch || profile?.academic_year} />
        <InfoRow label="Semester" value={profile?.semester} />
        <InfoRow label="Email" value={profile?.email} />
        <InfoRow label="Phone" value={profile?.phone_number} />
        <InfoRow label="Blood Group" value={profile?.blood_group} />
        <InfoRow label="Class Advisor" value={profile?.class_teacher_name} />
        <InfoRow label="Address" value={profile?.address} />
      </Card>
    </ScrollView>
  );
}
