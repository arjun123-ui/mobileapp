import React, { useCallback, useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { teacherService } from '../api/teacherService';
import apiClient from '../api/client';
import { useLocation, useNavigate } from '../navigation/RouterContext';
import { authStorage } from '../auth/storage';
import { addAppEventListener } from '../utils/events';
import { COLORS, PortalShell } from '../components/ui/NativeUI';

export default function TeacherLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);
  const [meta, setMeta] = useState({
    isClassTeacher: false,
    className: '',
    totalStudents: 0,
    academicYear: '',
    teacherName: '',
    department: '',
    designation: 'Faculty Member',
  });

  const refreshApprovalCounts = useCallback(async () => {
    try {
      const approvalsRes = await teacherService.getPendingApprovals().catch(() => null);
      if (approvalsRes?.counts) {
        const regCount = Number(approvalsRes.counts.registered_students || 0);
        const lvCount = Number(approvalsRes.counts.leave_requests || 0);
        const courseCount = Number(approvalsRes.counts.pending_approvals || 0);
        setPendingApprovalsCount(regCount + lvCount + courseCount);
      }
    } catch {
      // keep silent
    }
  }, []);

  useEffect(() => {
    const loadLayoutData = async () => {
      try {
        const [assignmentsRes, summaryRes, approvalsRes] = await Promise.all([
          apiClient.get('/faculty/class-teacher-assignments/').catch(() => null),
          teacherService.getDashboardSummary().catch(() => null),
          teacherService.getPendingApprovals().catch(() => null),
        ]);

        const rawList = assignmentsRes?.data?.results || assignmentsRes?.data || [];
        const assignmentsList = Array.isArray(rawList) ? rawList : [];
        const summaryClass = summaryRes?.class_summary || null;

        let selectedAssignment = null;
        if (assignmentsList.length > 0) {
          if (summaryClass?.class_id) {
            selectedAssignment =
              assignmentsList.find(
                (a) =>
                  String(a.academic_class || a.academic_class_id || a.id) ===
                  String(summaryClass.class_id)
              ) || assignmentsList[0];
          } else {
            selectedAssignment = assignmentsList[0];
          }
        }

        const profile = summaryRes?.teacher_profile || {};
        const realDepartment =
          profile.department_name ||
          profile.department?.name ||
          user?.department_name ||
          user?.department?.name ||
          (typeof user?.department === 'string' ? user.department : '') ||
          'Faculty';

        let isClassTeacher = false;
        let resolvedClassName = 'No Class Assigned';
        let resolvedYear = '';
        let resolvedStudentCount = 0;

        if (summaryClass && (summaryClass.active_semester || summaryClass.semester_number)) {
          isClassTeacher = true;
          const course =
            summaryClass.course_code ||
            selectedAssignment?.course_code ||
            selectedAssignment?.course_name ||
            realDepartment;
          const semNum = summaryClass.active_semester || summaryClass.semester_number;
          const batch =
            summaryClass.admission_batch ||
            summaryClass.academic_year ||
            selectedAssignment?.academic_year_name ||
            '';
          resolvedClassName = `${course} ${semNum ? `S${semNum}` : ''} ${batch ? `· ${batch}` : ''}`.trim();
          resolvedYear = batch;
          resolvedStudentCount =
            summaryClass.total_students ?? selectedAssignment?.students_count ?? 0;
        } else if (selectedAssignment) {
          isClassTeacher = true;
          const course =
            selectedAssignment.course_code ||
            selectedAssignment.course_name ||
            selectedAssignment.course?.code ||
            realDepartment;
          const enabledList = Array.isArray(selectedAssignment.enabled_semesters)
            ? selectedAssignment.enabled_semesters
            : [];
          const semNum =
            selectedAssignment.effective_semester ||
            (enabledList.length > 0 ? enabledList[enabledList.length - 1] : null) ||
            selectedAssignment.semester ||
            selectedAssignment.semester_number ||
            '';
          const batch =
            selectedAssignment.admission_batch ||
            selectedAssignment.batch ||
            selectedAssignment.academic_year_name ||
            '';
          resolvedClassName = `${course} ${semNum ? `S${semNum}` : ''} ${batch ? `· ${batch}` : ''}`.trim();
          resolvedYear =
            selectedAssignment.academic_year_name || selectedAssignment.academic_year || '';
          resolvedStudentCount =
            summaryRes?.class_summary?.total_students ??
            selectedAssignment.students_count ??
            selectedAssignment.total_students ??
            0;
        } else if (summaryRes?.is_class_teacher || summaryRes?.class_summary?.class_name) {
          isClassTeacher = true;
          resolvedClassName = summaryRes.class_summary?.class_name || 'Assigned Class';
          resolvedYear = summaryRes.class_summary?.academic_year || '';
          resolvedStudentCount = summaryRes.class_summary?.total_students || 0;
        }

        const savedMode = authStorage.getItemSync('teacher_active_mode');
        if (!isClassTeacher) {
          authStorage.setItemSync('teacher_active_mode', 'SUBJECT_TEACHER');
          navigate('/subject-teacher/dashboard', { replace: true });
          return;
        } else if (!savedMode && location.pathname === '/teacher/dashboard') {
          navigate('/teacher/role-chooser', { replace: true });
          return;
        } else if (!savedMode) {
          authStorage.setItemSync('teacher_active_mode', 'CLASS_TEACHER');
        }

        const fullName =
          profile.name ||
          user?.full_name ||
          (profile.first_name ? `${profile.first_name} ${profile.last_name || ''}`.trim() : null) ||
          user?.username ||
          'Faculty Member';

        setMeta({
          isClassTeacher,
          className: resolvedClassName,
          totalStudents: resolvedStudentCount,
          academicYear: resolvedYear,
          teacherName: fullName,
          department: realDepartment,
          designation: profile.designation || user?.designation || 'Faculty Member',
        });

        const summary = summaryRes?.class_summary || {};
        if (approvalsRes?.counts) {
          const regCount = Number(approvalsRes.counts.registered_students || 0);
          const lvCount = Number(approvalsRes.counts.leave_requests || 0);
          const courseCount = Number(approvalsRes.counts.pending_approvals || 0);
          setPendingApprovalsCount(regCount + lvCount + courseCount);
        } else {
          setPendingApprovalsCount(summary.pending_leave_requests ?? 0);
        }
      } catch (err) {
        console.error('Layout initialization failed:', err);
      }
    };

    loadLayoutData();
  }, [user, navigate, location.pathname]);

  useEffect(() => {
    const unsub = addAppEventListener('approvalsUpdated', refreshApprovalCounts);
    return unsub;
  }, [refreshApprovalCounts]);

  const handleSwitchToSubjectTeacher = () => {
    authStorage.setItemSync('teacher_active_mode', 'SUBJECT_TEACHER');
    navigate('/subject-teacher/dashboard');
  };

  const handleLogout = () => {
    authStorage.removeItemSync('teacher_active_mode');
    if (logout) logout();
    navigate('/login', { replace: true });
  };

  const navItems = [
    { name: 'Dashboard', path: '/teacher/dashboard' },
    { name: 'Attendance', path: '/teacher/attendance' },
    {
      name: 'Students',
      path: '/teacher/students',
      badge: meta.isClassTeacher && meta.totalStudents > 0 ? meta.totalStudents : null,
    },
    { name: 'Timetable', path: '/teacher/timetable' },
    { name: 'Substitutions', path: '/teacher/substitutions' },
    { name: 'Progress Report', path: '/teacher/progress-report' },
    { name: 'Late & Movement', path: '/teacher/late-movement' },
    { name: 'Class Log Book', path: '/teacher/log-book' },
    {
      name: 'Pending Approvals',
      path: '/teacher/approvals',
      badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : null,
    },
    { name: 'Notices', path: '/teacher/notices' },
    { name: 'Messages', path: '/teacher/parent-messages' },
    { name: 'Profile', path: '/teacher/profile' },
    { name: 'Fine', path: '/teacher/fine' },
    { name: 'Settings', path: '/teacher/settings' },
  ];

  const activeNav = navItems.find((n) => location.pathname.startsWith(n.path));

  const headerExtra = (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <Text style={{ flex: 1, fontSize: 11, fontWeight: '700', color: COLORS.textMuted }} numberOfLines={1}>
        {meta.className || meta.department || 'Class Teacher'}
      </Text>
      <TouchableOpacity
        onPress={handleSwitchToSubjectTeacher}
        style={{
          backgroundColor: COLORS.emeraldBg,
          borderColor: COLORS.emeraldBorder,
          borderWidth: 1,
          borderRadius: 9,
          paddingHorizontal: 10,
          paddingVertical: 7,
        }}
      >
        <Text style={{ color: COLORS.primary, fontSize: 11, fontWeight: '700' }}>
          Switch to Subject Teacher
        </Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <PortalShell
      brandSubtitle={meta.department ? `Class Teacher · ${meta.department}` : 'Class Teacher Portal'}
      headerTitle={activeNav?.name || 'Class Teacher Dashboard'}
      roleBadge="CLASS TEACHER"
      userName={meta.teacherName}
      navItems={navItems}
      activePath={location.pathname}
      onNavigate={(path) => navigate(path)}
      onLogout={handleLogout}
      headerExtra={headerExtra}
    >
      {children}
    </PortalShell>
  );
}
