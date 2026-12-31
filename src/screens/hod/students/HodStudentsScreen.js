import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { hodService } from '../../../api/hodService';
import { useAuth } from '../../../context/AuthContext';
import { useHodStream } from '../../../context/HodStreamContext';
import { useNavigate } from '../../../navigation/RouterContext';
import { isMbaPgContext } from '../../../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../../../pages/pg/shared/isMcaPgScope';
import { Badge, COLORS, LoadingState, SectionHeader, SelectorField } from '../../../components/ui/NativeUI';

export default function HodStudentsScreen({ onSelectModule = null, readOnly = false }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const hodStream = useHodStream();
  const [batches, setBatches] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState('');
  const [selectedSem, setSelectedSem] = useState('');
  const [loading, setLoading] = useState(true);

  const isMba = isMbaPgContext({
    user,
    stream: hodStream,
    contextData: {
      academic_level: hodStream?.academicLevel || user?.academic_level,
      department_code: hodStream?.departmentCode || user?.department_code,
      department_name: hodStream?.departmentName || user?.department_name,
    },
  });
  const isMca = isMcaPgContext({
    user,
    stream: hodStream,
    contextData: {
      academic_level: hodStream?.academicLevel || user?.academic_level,
      department_code: hodStream?.departmentCode || user?.department_code,
      department_name: hodStream?.departmentName || user?.department_name,
    },
  });

  useEffect(() => {
    hodService
      .getHodEnabledGovernance()
      .then((res) => {
        const arr = Array.isArray(res) ? res : [];
        setBatches(arr);
        if (arr[0]?.name) {
          setSelectedBatch(arr[0].name);
          if (arr[0].enabled_semesters?.[0]) setSelectedSem(String(arr[0].enabled_semesters[0]));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState label="Loading Student Modules..." />;

  const cards = [
    { key: 'attendance', title: 'Attendance', path: '/hod/students/attendance', sub: 'Daily & subject-wise registers' },
    { key: 'profile', title: 'Student Profile', path: '/hod/students/profile', sub: 'Student dossier & guardian contacts' },
    { key: 'course-registration', title: 'Course Registration', path: '/hod/students/course-registration', sub: isMba ? 'Track & minor packages' : 'Core, Minor & MDC papers' },
    { key: 'notes', title: 'Notes & Materials', path: '/hod/students/notes', sub: 'Uploaded study resources' },
    { key: 'internals', title: 'Internal Marks', path: '/hod/students/internals', sub: 'CA / CCA mark status' },
    { key: 'results', title: 'Results', path: '/hod/students/results', sub: 'Semester results & GPA' },
    { key: 'disciplinary', title: 'Disciplinary', path: '/hod/students/disciplinary', sub: 'Conduct records' },
    { key: 'progress-report', title: 'Progress Report', path: '/hod/students/progress-report', sub: 'Consolidated semester report' },
    ...(isMba ? [{ key: 'mba-track-roster', title: 'MBA Track Roster', path: '/hod/mba/track-roster', sub: 'Major & cross-track minor view' }] : []),
    ...(!isMba && !isMca
      ? [{ key: 'external-inter-dept', title: 'External / Inter-Department', path: '/hod/students/external-inter-dept', sub: 'Incoming & outgoing Minor/MDC' }]
      : []),
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 14, paddingBottom: 40 }}>
      <SectionHeader
        eyebrow={hodStream?.departmentName || 'DEPARTMENT'}
        title="Students Hub"
        subtitle="Select a module to inspect cohort student records"
      />
      {batches.length > 0 ? (
        <SelectorField
          label="Active Batch"
          value={selectedBatch}
          options={batches.map((b) => ({ value: b.name, label: b.name }))}
          onChange={setSelectedBatch}
        />
      ) : null}

      <View style={styles.grid}>
        {cards.map((c) => (
          <TouchableOpacity
            key={c.path}
            style={styles.card}
            onPress={() => {
              if (onSelectModule) {
                onSelectModule(c.key, { batch: selectedBatch, semester: selectedSem });
              } else {
                navigate(c.path, { state: { batch: selectedBatch, semester: selectedSem } });
              }
            }}
          >
            <Text style={styles.title}>{c.title}</Text>
            <Text style={styles.sub}>{c.sub}</Text>
            <Badge label="Open →" tone="emerald" style={{ marginTop: 8 }} />
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  title: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  sub: { fontSize: 11, color: COLORS.textMuted, marginTop: 4 },
});
