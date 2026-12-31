import React, { useEffect, useState } from 'react';
import { SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { subjectTeacherService } from '../../api/subjectTeacher';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from '../../navigation/RouterContext';
import authStorage from '../../auth/storage';
import { COLORS, LoadingState } from '../../components/ui/NativeUI';

export default function HodRoleChooserScreen() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [hasSubjects, setHasSubjects] = useState(true);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    const hasFlagAccess = Boolean(
      user?.is_subject_teacher ||
        user?.has_subject_teacher_access ||
        user?.is_second_language_department ||
        (Number(user?.assigned_subjects_count) || 0) > 0
    );
    subjectTeacherService
      .getSubjectOptions()
      .then((data) => {
        if (!active) return;
        const subs = Array.isArray(data?.subjects) ? data.subjects : [];
        if (subs.length === 0 && !hasFlagAccess) {
          authStorage.setItemSync('role_choice_confirmed', 'true');
          navigate('/hod/dashboard', { replace: true });
        } else {
          setHasSubjects(true);
          setChecking(false);
        }
      })
      .catch(() => {
        if (!active) return;
        if (!hasFlagAccess) {
          authStorage.setItemSync('role_choice_confirmed', 'true');
          navigate('/hod/dashboard', { replace: true });
        } else {
          setHasSubjects(true);
          setChecking(false);
        }
      });
    return () => {
      active = false;
    };
  }, [navigate, user]);

  const enterAsHod = () => {
    authStorage.setItemSync('role_choice_confirmed', 'true');
    authStorage.setItemSync('hod_active_mode', 'HOD');
    navigate('/hod/dashboard', { replace: true });
  };

  const enterAsFaculty = () => {
    authStorage.setItemSync('role_choice_confirmed', 'true');
    authStorage.setItemSync('hod_active_mode', 'FACULTY');
    navigate('/subject-teacher/dashboard', { replace: true });
  };

  if (checking || !hasSubjects) {
    return (
      <SafeAreaView style={styles.root}>
        <LoadingState message="Checking HOD assignments..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.card}>
        <Text style={styles.eyebrow}>DEPARTMENT HEAD &amp; FACULTY</Text>
        <Text style={styles.title}>Continue as HOD or Faculty?</Text>
        <Text style={styles.sub}>
          You have active teaching assignments. Select how you want to enter.
        </Text>

        <TouchableOpacity onPress={enterAsHod} style={styles.optionCard}>
          <Text style={styles.optionTitle}>HOD Portal</Text>
          <Text style={styles.optionDesc}>
            Department management, approvals, faculty &amp; reports.
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={enterAsFaculty} style={styles.optionCard}>
          <Text style={styles.optionTitle}>Faculty (Subject Teacher)</Text>
          <Text style={styles.optionDesc}>
            Mark subject attendance &amp; view your teaching subjects.
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#eef1f5', justifyContent: 'center', padding: 18 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  eyebrow: { fontSize: 10, fontWeight: '800', color: COLORS.textMuted, letterSpacing: 0.8 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.text, marginTop: 4 },
  sub: { fontSize: 12, color: COLORS.textMuted, marginTop: 4, marginBottom: 16 },
  optionCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    backgroundColor: '#f8fafc',
  },
  optionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.primary },
  optionDesc: { fontSize: 12, color: COLORS.textMuted, marginTop: 4 },
});
