import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { hodService } from '../../../api/hodService';
import { teacherService } from '../../../api/teacherService';
import { logbookService } from '../../../api/logbookService';
import { useHodStream } from '../../../context/HodStreamContext';
import TeachersProfilesScreen from '../../../screens/hod/faculty/TeachersProfilesScreen';
import WorkloadManagementScreen from '../../../screens/hod/faculty/WorkloadManagementScreen';
import ClassTeacherAssignmentScreen from '../../../screens/hod/faculty/ClassTeacherAssignmentScreen';
import DigitalLogBookScreen from '../../../screens/common/DigitalLogBookScreen';
import {
  ActionButton,
  Badge,
  ChipBar,
  COLORS,
  KpiCard,
  SectionHeader,
} from '../../ui/NativeUI';

export default function DeptFacultySection({ department, onBackToHub }) {
  const [activeSubCard, setActiveSubCard] = useState(null); // PROFILES | WORKLOAD | CLASS_TEACHER | LOG_BOOK
  const [counts, setCounts] = useState({
    faculty: 0,
    assignments: 0,
    classTeachers: 0,
    logs: 0,
  });
  const [loadingCounts, setLoadingCounts] = useState(true);

  const { isSecondLanguageDept, classTeacherDisabled } = useHodStream();
  const ctDisabled = Boolean(
    classTeacherDisabled ||
      isSecondLanguageDept ||
      department?.class_teacher_disabled ||
      department?.is_second_language_department
  );
  const deptId = department?.department_id ?? department?.id;
  const deptLevel = department?.academic_level || '';

  const loadFacultyHubCounts = useCallback(async () => {
    if (!deptId) return;
    try {
      setLoadingCounts(true);
      const params = {
        department: deptId,
        department_id: deptId,
        ...(deptLevel ? { academic_level: deptLevel } : {}),
      };
      const [facRes, assignRes, ctRes, logRes] = await Promise.allSettled([
        hodService.getFacultyProfiles(params),
        hodService.getFacultyAssignments({ department_id: deptId }),
        ctDisabled
          ? Promise.resolve([])
          : teacherService.getClassTeacherAssignments({
              view: 'batches',
              archived: 'false',
              department: deptId,
            }),
        logbookService.getLogBookEntries({ scope: 'HOD', department_id: deptId }),
      ]);

      const facArr =
        facRes.status === 'fulfilled'
          ? Array.isArray(facRes.value)
            ? facRes.value
            : facRes.value?.results || []
          : [];
      const assignArr =
        assignRes.status === 'fulfilled'
          ? Array.isArray(assignRes.value)
            ? assignRes.value
            : assignRes.value?.results || []
          : [];
      const ctArr =
        ctRes.status === 'fulfilled'
          ? Array.isArray(ctRes.value)
            ? ctRes.value
            : ctRes.value?.results || []
          : [];
      const assignedCtCount = ctArr.filter((b) =>
        Boolean(b.class_teacher_id || b.class_teacher || b.faculty_name)
      ).length;
      const logVal = logRes.status === 'fulfilled' ? logRes.value : [];
      const logsArr = Array.isArray(logVal?.results)
        ? logVal.results
        : Array.isArray(logVal?.entries)
        ? logVal.entries
        : Array.isArray(logVal)
        ? logVal
        : [];

      setCounts({
        faculty: facArr.length,
        assignments: assignArr.length,
        classTeachers: assignedCtCount,
        logs: logsArr.length,
      });
    } catch {
      // safe fallback
    } finally {
      setLoadingCounts(false);
    }
  }, [deptId, deptLevel, ctDisabled]);

  useEffect(() => {
    loadFacultyHubCounts();
  }, [loadFacultyHubCounts]);

  const subCards = [
    {
      key: 'PROFILES',
      title: 'Teachers Profile',
      description: `Inspect ${department?.department_code || 'department'} faculty profiles, qualifications & details.`,
      badge: loadingCounts ? '...' : `${counts.faculty} Faculty`,
      disabled: false,
    },
    {
      key: 'WORKLOAD',
      title: 'Teachers Workload',
      description: 'Weekly hours, subject allocations & monthly workload distribution.',
      badge: loadingCounts ? '...' : `${counts.assignments} Courses`,
      disabled: false,
    },
    {
      key: 'CLASS_TEACHER',
      title: 'Class Teacher',
      description: ctDisabled
        ? 'Disabled for Second Language departments.'
        : 'Batch class teacher assignments.',
      badge: ctDisabled ? 'Disabled' : loadingCounts ? '...' : `${counts.classTeachers} Assigned`,
      disabled: ctDisabled,
    },
    {
      key: 'LOG_BOOK',
      title: 'Log Book',
      description: 'Subject-wise log book entries and topics taught per period.',
      badge: loadingCounts ? '...' : `${counts.logs} Logs`,
      disabled: false,
    },
  ];

  const enabledTabs = subCards
    .filter((c) => !c.disabled)
    .map((c) => ({ value: c.key, label: c.title }));

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <View style={styles.topBar}>
        <ActionButton
          title={
            activeSubCard
              ? `← Back to ${department?.department_code || 'Dept'} Faculty Cards`
              : `← Back to ${department?.department_code || 'Dept'} Hub`
          }
          variant="secondary"
          onPress={() => {
            if (activeSubCard) setActiveSubCard(null);
            else onBackToHub && onBackToHub();
          }}
        />
        {activeSubCard ? (
          <View style={{ marginTop: 8 }}>
            <ChipBar
              options={enabledTabs}
              value={activeSubCard}
              onChange={(key) => setActiveSubCard(key)}
            />
          </View>
        ) : null}
      </View>

      {!activeSubCard ? (
        <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 40 }}>
          <SectionHeader
            eyebrow={`${department?.department_code || 'DEPT'} · FACULTY OVERSIGHT`}
            title={`${department?.department_name || 'Department'} · Faculty`}
            subtitle="Inspect faculty profiles, workloads, class advisors & log books"
          />

          <View style={styles.kpiGrid}>
            {subCards.map((card) => (
              <TouchableOpacity
                key={card.key}
                activeOpacity={card.disabled ? 1 : 0.8}
                style={[styles.subCard, card.disabled && { opacity: 0.55 }]}
                onPress={() => !card.disabled && setActiveSubCard(card.key)}
              >
                <Badge label={card.badge} tone={card.disabled ? 'slate' : 'emerald'} />
                <Text style={styles.subTitle}>{card.title}</Text>
                <Text style={styles.subDesc} numberOfLines={3}>
                  {card.description}
                </Text>
                {!card.disabled ? (
                  <Text style={styles.openText}>Open →</Text>
                ) : (
                  <Text style={styles.disabledText}>Not applicable</Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      ) : null}

      {activeSubCard === 'PROFILES' ? (
        <TeachersProfilesScreen
          key={`prof-${deptId}`}
          readOnly
          isPrincipalView
          departmentId={deptId}
          academicLevel={deptLevel}
        />
      ) : null}

      {activeSubCard === 'WORKLOAD' ? (
        <WorkloadManagementScreen
          key={`work-${deptId}`}
          readOnly
          isPrincipalView
          departmentId={deptId}
          academicLevel={deptLevel}
        />
      ) : null}

      {activeSubCard === 'CLASS_TEACHER' && !ctDisabled ? (
        <ClassTeacherAssignmentScreen
          key={`ct-${deptId}`}
          readOnly
          isPrincipalView
          departmentId={deptId}
          academicLevel={deptLevel}
        />
      ) : null}

      {activeSubCard === 'LOG_BOOK' ? (
        <DigitalLogBookScreen key={`log-${deptId}`} role="HOD" scope="HOD" readOnly />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    padding: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  subCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
    minHeight: 136,
    justifyContent: 'space-between',
  },
  subTitle: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginTop: 8 },
  subDesc: { fontSize: 11, color: COLORS.textMuted, marginTop: 4, lineHeight: 15 },
  openText: { fontSize: 11, fontWeight: '800', color: COLORS.primary, marginTop: 8 },
  disabledText: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted, marginTop: 8 },
});
