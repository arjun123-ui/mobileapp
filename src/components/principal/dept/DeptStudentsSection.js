import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import HodStudentsScreen from '../../../screens/hod/students/HodStudentsScreen';
import HodStudentAttendanceScreen from '../../../screens/hod/students/HodStudentAttendanceScreen';
import HodStudentProfileScreen from '../../../screens/hod/students/HodStudentProfileScreen';
import HodStudentCourseRegistrationScreen from '../../../screens/hod/students/HodStudentCourseRegistrationScreen';
import HodStudentNotesScreen from '../../../screens/hod/students/HodStudentNotesScreen';
import HodStudentInternalsScreen from '../../../screens/hod/students/HodStudentInternalsScreen';
import HodStudentResultsScreen from '../../../screens/hod/students/HodStudentResultsScreen';
import HodStudentDisciplinaryScreen from '../../../screens/hod/students/HodStudentDisciplinaryScreen';
import HodStudentProgressReportScreen from '../../../screens/hod/students/HodStudentProgressReportScreen';
import TeacherFineScreen from '../../../screens/class_teacher/TeacherFineScreen';
import InterDepartmentStudentsExplorerScreen from '../../../screens/common/InterDepartmentStudentsExplorerScreen';
import { ActionButton, ChipBar, COLORS } from '../../ui/NativeUI';

const MODULE_TABS = [
  { value: 'attendance', label: 'Attendance' },
  { value: 'profile', label: 'Profile' },
  { value: 'course-registration', label: 'Course Reg' },
  { value: 'notes', label: 'Notes' },
  { value: 'internals', label: 'Internals' },
  { value: 'results', label: 'Results' },
  { value: 'fine', label: 'Fines' },
  { value: 'progress-report', label: 'Progress Report' },
  { value: 'disciplinary', label: 'Disciplinary' },
];

export default function DeptStudentsSection({ department, onBackToHub }) {
  const [activeModule, setActiveModule] = useState(null);
  const [navContext, setNavContext] = useState({});

  const deptId = department?.department_id ?? department?.id;
  const academicLevel = department?.academic_level || 'UG';

  const visibleTabs = useMemo(() => {
    if (academicLevel === 'UG') {
      return [...MODULE_TABS, { value: 'external-inter-dept', label: 'External / Inter-Dept' }];
    }
    return MODULE_TABS;
  }, [academicLevel]);

  const handleOpenModule = (moduleId, ctx = {}) => {
    setNavContext(ctx || {});
    setActiveModule(moduleId);
  };

  const filterContext = useMemo(
    () => ({
      department_id: deptId,
      department_code: department?.department_code || department?.code || '',
      department_name: department?.department_name || department?.name || '',
      academic_level: academicLevel,
      academic_year_name: navContext.batch || '',
      semester: navContext.semester || '',
    }),
    [deptId, department, academicLevel, navContext.batch, navContext.semester]
  );

  const sharedProps = {
    readOnly: true,
    isPrincipalReadOnly: true,
    departmentId: deptId,
    academicLevel,
    semester: navContext.semester || '',
    filterContext,
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <View style={styles.topBar}>
        <ActionButton
          title={
            activeModule
              ? `← Back to ${department?.department_code || 'Dept'} Students Hub`
              : `← Back to ${department?.department_code || 'Dept'} Hub`
          }
          variant="secondary"
          onPress={() => {
            if (activeModule) setActiveModule(null);
            else onBackToHub && onBackToHub();
          }}
        />
        {activeModule ? (
          <View style={{ marginTop: 8 }}>
            <ChipBar options={visibleTabs} value={activeModule} onChange={setActiveModule} />
          </View>
        ) : null}
      </View>

      {!activeModule ? (
        <HodStudentsScreen
          key={`stu-hub-${deptId}`}
          readOnly
          onSelectModule={handleOpenModule}
        />
      ) : activeModule === 'progress-report' ? (
        <HodStudentProgressReportScreen
          key={`stu-pr-${deptId}`}
          readOnly
          externalDepartmentId={deptId}
        />
      ) : activeModule === 'attendance' ? (
        <HodStudentAttendanceScreen key={`stu-att-${deptId}`} {...sharedProps} />
      ) : activeModule === 'profile' ? (
        <HodStudentProfileScreen key={`stu-prof-${deptId}`} {...sharedProps} />
      ) : activeModule === 'course-registration' ? (
        <HodStudentCourseRegistrationScreen key={`stu-creg-${deptId}`} {...sharedProps} />
      ) : activeModule === 'notes' ? (
        <HodStudentNotesScreen key={`stu-notes-${deptId}`} {...sharedProps} />
      ) : activeModule === 'internals' ? (
        <HodStudentInternalsScreen key={`stu-int-${deptId}`} {...sharedProps} />
      ) : activeModule === 'results' ? (
        <HodStudentResultsScreen key={`stu-res-${deptId}`} {...sharedProps} />
      ) : activeModule === 'fine' ? (
        <TeacherFineScreen key={`stu-fine-${deptId}`} {...sharedProps} />
      ) : activeModule === 'external-inter-dept' ? (
        <InterDepartmentStudentsExplorerScreen
          key={`stu-ext-${deptId}`}
          departmentId={deptId}
          academicYear={navContext.batch || ''}
          semester={navContext.semester || ''}
        />
      ) : (
        <HodStudentDisciplinaryScreen key={`stu-disc-${deptId}`} {...sharedProps} />
      )}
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
});
