import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  SectionHeader,
} from '../ui/NativeUI';

export default function DepartmentHubCards({
  department,
  activeSection,
  onBackToDepartments,
  onSelectSection,
  onAssignHod,
  onRemoveHod,
  onDeleteHod,
  onEditDept,
  onOpenBatches,
}) {
  if (!department) return null;

  const cards = [
    {
      key: 'FACULTY',
      title: 'Faculty',
      description: 'Faculty directory, workload, class teachers, and teaching log books.',
      badge:
        department.total_teachers !== undefined && department.total_teachers !== null
          ? `${department.total_teachers} Faculty`
          : 'Faculty',
    },
    {
      key: 'STUDENTS',
      title: 'Students',
      description: 'Attendance, profiles, results, course registrations, internals & conduct.',
      badge:
        department.total_students !== null && department.total_students !== undefined
          ? `${department.total_students} Students`
          : 'Students',
    },
    {
      key: 'TIMETABLE',
      title: 'Timetable',
      description: 'Department class schedules, periods, and weekly slots.',
      badge: 'Schedule',
    },
    {
      key: 'DEPARTMENT_REPORTS',
      title: 'Department Reports',
      description: 'Attendance summaries, academic analytics, and department overview.',
      badge: 'Reports',
    },
    {
      key: 'PENDING_APPROVALS',
      title: 'Pending & Approvals',
      description: 'Review pending requests, faculty onboarding, and approvals.',
      badge: 'Approvals',
    },
    {
      key: 'SUBJECTS',
      title: 'Subjects & Basket',
      description: 'Course basket setup and subject-faculty allocations.',
      badge: 'Courses',
    },
    {
      key: 'SUBSTITUTIONS',
      title: 'Substitutions',
      description: 'Period substitution coverage and temporary adjustments.',
      badge: 'Coverage',
    },
    {
      key: 'LEAVE_REQUEST',
      title: 'Leave Request',
      description: 'Faculty leave requests and department leave history.',
      badge: 'Leaves',
    },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
    >
      <View style={styles.topActionRow}>
        <ActionButton
          title="← All Departments"
          variant="secondary"
          onPress={onBackToDepartments}
        />
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {onOpenBatches ? (
            <ActionButton
              title={
                department.batches_count !== null && department.batches_count !== undefined
                  ? `Batches (${department.batches_count})`
                  : 'Active Batches'
              }
              variant="outline"
              onPress={() => onOpenBatches(department)}
            />
          ) : null}
          {onEditDept ? (
            <ActionButton title="Edit Dept" variant="outline" onPress={() => onEditDept(department)} />
          ) : null}
        </View>
      </View>

      <SectionHeader
        eyebrow={`${department.department_code || 'DEPT'} · ${department.academic_level || 'UG'} · PRINCIPAL VIEW-ONLY`}
        title={department.department_name || 'Department Hub'}
        subtitle={department.description || 'Tap any section card below to inspect department records'}
      />

      {/* Assigned HOD Card */}
      <Card style={styles.hodCard}>
        {department.hod ? (
          <View>
            <View style={styles.hodHeaderRow}>
              <View style={styles.hodAvatar}>
                <Text style={styles.hodAvatarText}>
                  {(department.hod.full_name || department.hod.username || 'HD')
                    .slice(0, 2)
                    .toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.hodEyebrow}>ASSIGNED HOD</Text>
                <Text style={styles.hodName}>
                  {department.hod.full_name || department.hod.username}
                </Text>
                {department.hod.email || department.hod.phone_number ? (
                  <Text style={styles.hodMeta}>
                    {[department.hod.email, department.hod.phone_number].filter(Boolean).join(' · ')}
                  </Text>
                ) : null}
              </View>
            </View>
            <View style={styles.hodBtnsRow}>
              {onAssignHod ? (
                <View style={{ flex: 1 }}>
                  <ActionButton
                    title="Reassign HOD"
                    variant="secondary"
                    onPress={() => onAssignHod(department)}
                  />
                </View>
              ) : null}
              {onRemoveHod ? (
                <View style={{ flex: 1 }}>
                  <ActionButton
                    title="Unassign"
                    variant="outline"
                    onPress={() => onRemoveHod(department)}
                  />
                </View>
              ) : null}
              {onDeleteHod ? (
                <View style={{ flex: 1 }}>
                  <ActionButton
                    title="Delete HOD"
                    variant="danger"
                    onPress={() => onDeleteHod(department)}
                  />
                </View>
              ) : null}
            </View>
          </View>
        ) : (
          <View style={styles.unassignedRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.unassignedTitle}>HOD Not Assigned</Text>
              <Text style={styles.hodMeta}>
                Assign an approved {department.academic_level || 'UG'} faculty or HOD candidate.
              </Text>
            </View>
            {onAssignHod ? (
              <ActionButton title="Assign HOD" onPress={() => onAssignHod(department)} />
            ) : null}
          </View>
        )}
      </Card>

      {/* 8 Department Hub Cards */}
      <View style={styles.grid}>
        {cards.map((item) => {
          const isSelected = activeSection === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              activeOpacity={0.8}
              style={[styles.hubCard, isSelected && styles.hubCardSelected]}
              onPress={() => onSelectSection && onSelectSection(item.key, department)}
            >
              <Badge label={item.badge} tone="emerald" />
              <Text style={styles.hubTitle}>{item.title}</Text>
              <Text style={styles.hubDesc} numberOfLines={3}>
                {item.description}
              </Text>
              <Text style={styles.hubCta}>Open →</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  topActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  hodCard: {
    borderColor: COLORS.emeraldBorder,
    backgroundColor: '#ffffff',
  },
  hodHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hodAvatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hodAvatarText: { color: '#fff', fontSize: 13, fontWeight: '900' },
  hodEyebrow: { fontSize: 10, fontWeight: '800', color: COLORS.primary, letterSpacing: 0.7 },
  hodName: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  hodMeta: { fontSize: 11, color: COLORS.textMuted, marginTop: 1 },
  hodBtnsRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  unassignedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  unassignedTitle: { fontSize: 13, fontWeight: '800', color: COLORS.amberText },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  hubCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
    minHeight: 136,
    justifyContent: 'space-between',
  },
  hubCardSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.emeraldBg,
  },
  hubTitle: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginTop: 8 },
  hubDesc: { fontSize: 11, color: COLORS.textMuted, marginTop: 4, lineHeight: 15 },
  hubCta: { fontSize: 11, fontWeight: '800', color: COLORS.primary, marginTop: 8 },
});
