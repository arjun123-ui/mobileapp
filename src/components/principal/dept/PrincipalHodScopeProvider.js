import React, { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { HodStreamContext, resolveCourseForStream } from '../../../context/HodStreamContext';
import {
  clearPrincipalScopedDepartment,
  setPrincipalScopedDepartment,
} from '../../../api/client';
import { ChipBar, COLORS } from '../../ui/NativeUI';

export default function PrincipalHodScopeProvider({ department, readOnly = true, children }) {
  const deptId = department?.department_id ?? department?.id ?? null;
  const isEnglishDept = Boolean(department?.is_english_department);
  const isSecondLanguageDept = Boolean(department?.is_second_language_department);
  const isLanguageDept = Boolean(
    department?.is_language_department || isEnglishDept || isSecondLanguageDept
  );
  const courses = useMemo(
    () => (Array.isArray(department?.courses) ? department.courses : []),
    [department?.courses]
  );

  const [activeStream, setActiveStream] = useState('COMM_ENGLISH');

  useMemo(() => {
    if (deptId) {
      setPrincipalScopedDepartment(deptId, isEnglishDept ? activeStream : '');
    } else {
      clearPrincipalScopedDepartment();
    }
  }, [deptId, isEnglishDept, activeStream]);

  useEffect(() => {
    if (deptId) {
      setPrincipalScopedDepartment(deptId, isEnglishDept ? activeStream : '');
    } else {
      clearPrincipalScopedDepartment();
    }
    return () => {
      clearPrincipalScopedDepartment();
    };
  }, [deptId, isEnglishDept, activeStream]);

  const activeCourse = useMemo(
    () => (isEnglishDept ? resolveCourseForStream(courses, activeStream) : courses[0] || null),
    [isEnglishDept, courses, activeStream]
  );

  const contextValue = useMemo(
    () => ({
      departmentId: deptId,
      departmentCode: department?.department_code || department?.code || '',
      departmentName: department?.department_name || department?.name || '',
      academicLevel: department?.academic_level || '',
      isLanguageDept,
      isEnglishDept,
      isSecondLanguageDept,
      classTeacherDisabled: Boolean(department?.class_teacher_disabled || isSecondLanguageDept),
      courses,
      activeStream,
      setActiveStream,
      activeCourse,
      streamCode: isEnglishDept
        ? activeStream === 'LITERATURE'
          ? 'BA_LIT'
          : 'BA_CE'
        : '',
      streamLabel: isEnglishDept
        ? activeStream === 'LITERATURE'
          ? 'BA Literature'
          : 'BA Communicative English'
        : department?.department_name || '',
      scopedDepartmentId: deptId,
      hasAssignedDepartment: Boolean(deptId),
      deptAssignmentChecked: true,
      isPrincipalScope: true,
      isReadOnly: Boolean(readOnly),
    }),
    [
      isLanguageDept,
      isEnglishDept,
      isSecondLanguageDept,
      department,
      courses,
      activeStream,
      activeCourse,
      deptId,
      readOnly,
    ]
  );

  return (
    <HodStreamContext.Provider value={contextValue}>
      {isEnglishDept ? (
        <View style={{ marginBottom: 10 }}>
          <Text
            style={{
              fontSize: 10,
              fontWeight: '800',
              color: COLORS.primary,
              marginBottom: 4,
              textTransform: 'uppercase',
            }}
          >
            English Department Stream
          </Text>
          <ChipBar
            options={[
              { value: 'COMM_ENGLISH', label: 'BA Comm. English' },
              { value: 'LITERATURE', label: 'BA Literature' },
            ]}
            value={activeStream}
            onChange={setActiveStream}
          />
        </View>
      ) : null}
      {children}
    </HodStreamContext.Provider>
  );
}
