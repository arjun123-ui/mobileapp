import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { subjectTeacherService } from '../../api/subjectTeacher';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from '../../navigation/RouterContext';
import { isMbaPgContext } from '../../pages/pg/shared/isMbaPgScope';
import MbaTeacherClassesScreen from '../pg/mba/MbaTeacherClassesScreen';
import {
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  LoadingState,
  SectionHeader,
} from '../../components/ui/NativeUI';

export default function SubjectTeacherClassesScreen() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadClasses = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await subjectTeacherService.getMySubjectClasses();
      setClasses(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load subject classes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  const isMba = isMbaPgContext({ user, contextData: classes[0] || user });
  if (isMba && !loading && classes.some((c) => isMbaPgContext({ contextData: c }))) {
    return <MbaTeacherClassesScreen />;
  }

  const hubCards = [
    { key: 'STUDENTS', title: 'Class Roster', to: '/subject-teacher/students/class-list', sub: 'View enrolled internal & inter-dept students' },
    { key: 'INTERNAL_MARKS', title: 'CCA / CA Marks', to: '/subject-teacher/students/internal-marks', sub: 'Manage continuous internal assessments' },
    { key: 'UNIVERSITY_PRACTICAL', title: 'ESE / Practical Marks', to: '/subject-teacher/students/university-practical', sub: 'Theory & Lab end-semester marks' },
    { key: 'ASSIGNMENTS', title: 'Assignments', to: '/subject-teacher/students/assignments', sub: 'Create & grade student assignments' },
    { key: 'TERM_RESULTS', title: 'Model / Term Exam', to: '/subject-teacher/students/term-results', sub: 'Enter and publish exam scores' },
    { key: 'COURSE_NOTES', title: 'Course Notes', to: '/subject-teacher/students/course-notes', sub: 'Upload and share study PDFs' },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadClasses} />}
    >
      <SectionHeader eyebrow="MY TEACHING WORKSPACE" title="My Classes & Grading" />

      {error ? <ErrorBanner message={error} onRetry={loadClasses} /> : null}

      <View style={styles.grid}>
        {hubCards.map((c) => (
          <TouchableOpacity key={c.key} style={styles.hubCard} onPress={() => navigate(c.to)}>
            <Text style={styles.hubTitle}>{c.title}</Text>
            <Text style={styles.hubSub}>{c.sub}</Text>
            <Badge label="Open →" tone="emerald" style={{ marginTop: 8 }} />
          </TouchableOpacity>
        ))}
      </View>

      <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, marginTop: 14, marginBottom: 8 }}>
        Assigned Subjects ({classes.length})
      </Text>
      {loading ? (
        <LoadingState label="Loading subjects..." />
      ) : classes.length === 0 ? (
        <EmptyState title="No subjects assigned yet" />
      ) : (
        classes.map((cl, idx) => (
          <Card key={cl.assignment_id || cl.id || idx}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: COLORS.primary }}>
                {cl.subject_code} · Sem {cl.semester || '—'}
              </Text>
              <Badge label={`${cl.students_count ?? 0} students`} tone="emerald" />
            </View>
            <Text style={{ fontSize: 14, fontWeight: '700', color: COLORS.text }}>{cl.subject_name}</Text>
            <Text style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 2 }}>
              {cl.class_name || cl.course_code || ''} · {cl.academic_year_name || cl.admission_batch || ''}
            </Text>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  hubCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  hubTitle: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  hubSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 4 },
});
