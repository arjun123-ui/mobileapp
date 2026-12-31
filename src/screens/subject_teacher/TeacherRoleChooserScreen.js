import React, { useEffect, useState } from 'react';
import { SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { subjectTeacherService } from '../../api/subjectTeacher';
import { useNavigate } from '../../navigation/RouterContext';
import authStorage from '../../auth/storage';
import { COLORS, LoadingState } from '../../components/ui/NativeUI';

export default function TeacherRoleChooserScreen() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    let active = true;
    subjectTeacherService
      .getMyProfile()
      .then((data) => {
        if (!active) return;
        if (!data?.is_class_teacher) {
          authStorage.setItemSync('teacher_active_mode', 'SUBJECT_TEACHER');
          navigate('/subject-teacher/dashboard', { replace: true });
          return;
        }
        setProfile(data);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        navigate('/subject-teacher/dashboard', { replace: true });
      });

    return () => {
      active = false;
    };
  }, [navigate]);

  const chooseClassTeacher = () => {
    authStorage.setItemSync('teacher_active_mode', 'CLASS_TEACHER');
    navigate('/teacher/dashboard', { replace: true });
  };

  const chooseSubjectTeacher = () => {
    authStorage.setItemSync('teacher_active_mode', 'SUBJECT_TEACHER');
    navigate('/subject-teacher/dashboard', { replace: true });
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.root}>
        <LoadingState message="Checking role access..." />
      </SafeAreaView>
    );
  }

  const fullName =
    profile?.full_name ||
    `${profile?.first_name || ''} ${profile?.last_name || ''}`.trim() ||
    '';

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.card}>
        <Text style={styles.eyebrow}>SELECT WORKSPACE</Text>
        <Text style={styles.title}>How would you like to continue?</Text>
        {fullName ? <Text style={styles.sub}>{fullName}</Text> : null}

        <TouchableOpacity onPress={chooseClassTeacher} style={styles.optionCard}>
          <Text style={styles.optionTitle}>Class Teacher</Text>
          <Text style={styles.optionDesc}>
            Manage assigned class roster, attendance &amp; approvals.
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={chooseSubjectTeacher} style={styles.optionCard}>
          <Text style={styles.optionTitle}>Subject Teacher</Text>
          <Text style={styles.optionDesc}>
            View allocated subjects, today&apos;s classes &amp; attendance.
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f4f7f9', justifyContent: 'center', padding: 18 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  eyebrow: { fontSize: 10, fontWeight: '800', color: COLORS.primary, letterSpacing: 1, textAlign: 'center' },
  title: { fontSize: 20, fontWeight: '900', color: COLORS.text, textAlign: 'center', marginTop: 4, marginBottom: 6 },
  sub: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center', marginBottom: 16 },
  optionCard: {
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    backgroundColor: '#f8fafc',
  },
  optionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.primary },
  optionDesc: { fontSize: 12, color: COLORS.textMuted, marginTop: 4 },
});
