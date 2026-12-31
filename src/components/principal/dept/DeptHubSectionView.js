import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import HodTimetableScreen from '../../../screens/hod/HodTimetableScreen';
import HodDashboardScreen from '../../../screens/hod/HodDashboardScreen';
import HodPendingApprovalsScreen from '../../../screens/hod/HodPendingApprovalsScreen';
import HodCourseBasketScreen from '../../../screens/hod/HodCourseBasketScreen';
import HodSubjectAllocationScreen from '../../../screens/hod/HodSubjectAllocationScreen';
import SubstitutionsScreen from '../../../screens/common/SubstitutionsScreen';
import LeaveManagementScreen from '../../../screens/hod/LeaveManagementScreen';
import { ActionButton, ChipBar, COLORS } from '../../ui/NativeUI';

const TITLE_MAP = {
  TIMETABLE: 'Timetable',
  DEPARTMENT_REPORTS: 'Department Reports',
  PENDING_APPROVALS: 'Pending & Approvals',
  SUBJECTS: 'Subjects & Course Basket',
  SUBSTITUTIONS: 'Substitutions',
  LEAVE_REQUEST: 'Leave Request',
};

export default function DeptHubSectionView({
  sectionKey,
  department,
  onBackToHub,
  onNavigateSection = null,
}) {
  const [subjectsSubTab, setSubjectsSubTab] = useState('BASKET');
  const deptId = department?.department_id ?? department?.id;

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <View style={styles.topBar}>
        <ActionButton
          title={`← Back to ${department?.department_code || 'Dept'} Hub`}
          variant="secondary"
          onPress={onBackToHub}
        />
        <Text style={styles.headerTitle}>
          {department?.department_name || 'Department'} · {TITLE_MAP[sectionKey] || sectionKey}
        </Text>
        {sectionKey === 'SUBJECTS' ? (
          <View style={{ marginTop: 8 }}>
            <ChipBar
              options={[
                { value: 'BASKET', label: 'Course Basket & Subjects' },
                { value: 'ALLOCATION', label: 'Faculty Mapping' },
              ]}
              value={subjectsSubTab}
              onChange={setSubjectsSubTab}
            />
          </View>
        ) : null}
      </View>

      {sectionKey === 'TIMETABLE' ? (
        <HodTimetableScreen key={`tt-${deptId}`} readOnly />
      ) : null}

      {sectionKey === 'DEPARTMENT_REPORTS' ? (
        <HodDashboardScreen
          key={`rep-${deptId}`}
          readOnly
          onNavigateSection={onNavigateSection}
        />
      ) : null}

      {sectionKey === 'PENDING_APPROVALS' ? (
        <HodPendingApprovalsScreen
          key={`pa-${deptId}`}
          readOnly
          isPrincipalView
          onNavigateSection={onNavigateSection}
        />
      ) : null}

      {sectionKey === 'SUBJECTS' ? (
        subjectsSubTab === 'BASKET' ? (
          <HodCourseBasketScreen key={`cb-${deptId}`} readOnly />
        ) : (
          <HodSubjectAllocationScreen key={`sa-${deptId}`} readOnly />
        )
      ) : null}

      {sectionKey === 'SUBSTITUTIONS' ? (
        <SubstitutionsScreen
          key={`sub-${deptId}`}
          scope="HOD"
          departmentId={deptId}
          academicLevel={department?.academic_level || ''}
        />
      ) : null}

      {sectionKey === 'LEAVE_REQUEST' ? (
        <LeaveManagementScreen
          key={`lv-${deptId}`}
          departmentId={deptId}
          academicLevel={department?.academic_level || ''}
          readOnly
          isPrincipalView
        />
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
  headerTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.text,
    marginTop: 8,
  },
});
