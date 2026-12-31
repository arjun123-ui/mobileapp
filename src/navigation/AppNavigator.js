import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { NavigateRedirect, useLocation, useNavigate } from './RouterContext';
import ProtectedRoute from '../components/ProtectedRoute';
import SecondLanguageRestrictedGuard from '../components/guards/SecondLanguageRestrictedGuard';

// Auth & Role Choosers
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';
import UnauthorizedScreen from '../screens/UnauthorizedScreen';
import HodRoleChooserScreen from '../screens/hod/HodRoleChooserScreen';
import TeacherRoleChooserScreen from '../screens/subject_teacher/TeacherRoleChooserScreen';

// Role Layouts
import AdminLayout from '../layouts/AdminLayout';
import PrincipalLayout from '../layouts/PrincipalLayout';
import HodLayout from '../layouts/HodLayout';
import TeacherLayout from '../layouts/TeacherLayout';
import SubjectTeacherLayout from '../layouts/SubjectTeacherLayout';
import StudentLayout from '../layouts/StudentLayout';
import ParentsLayout from '../layouts/ParentsLayout';

// Admin Screens
import AdminDashboardScreen from '../screens/admin/AdminDashboardScreen';
import SemesterBatchManagementScreen from '../screens/admin/SemesterBatchManagementScreen';

// Principal Screens
import PrincipalDashboardScreen from '../screens/principal/PrincipalDashboardScreen';
import PrincipalHODsScreen from '../screens/principal/PrincipalHODsScreen';
import PrincipalFacultyManagementScreen from '../screens/principal/PrincipalFacultyManagementScreen';
import PrincipalStudentsManagementScreen from '../screens/principal/PrincipalStudentsManagementScreen';
import PrincipalProgressReportScreen from '../screens/principal/PrincipalProgressReportScreen';
import PrincipalTimetableScreen from '../screens/principal/PrincipalTimetableScreen';
import PrincipalPendingApprovalsScreen from '../screens/principal/PrincipalPendingApprovalsScreen';
import PrincipalNoticesScreen from '../screens/principal/PrincipalNoticesScreen';
import PrincipalMessagesScreen from '../screens/principal/PrincipalMessagesScreen';
import PrincipalProfileScreen from '../screens/principal/PrincipalProfileScreen';

// HOD Screens
import HodDashboardScreen from '../screens/hod/HodDashboardScreen';
import HodCollegeBasketScreen from '../screens/hod/HodCollegeBasketScreen';
import HodCourseBasketScreen from '../screens/hod/HodCourseBasketScreen';
import HodSubjectAllocationScreen from '../screens/hod/HodSubjectAllocationScreen';
import HodPendingApprovalsScreen from '../screens/hod/HodPendingApprovalsScreen';
import HodAnnouncementsScreen from '../screens/hod/HodAnnouncementsScreen';
import HodTimetableScreen from '../screens/hod/HodTimetableScreen';
import HodInterDeptStudentsScreen from '../screens/hod/HodInterDeptStudentsScreen';
import HodProfileScreen from '../screens/hod/HodProfileScreen';
import HodFacultyScreen from '../screens/hod/HodFacultyScreen';
import TeachersProfilesScreen from '../screens/hod/faculty/TeachersProfilesScreen';
import WorkloadManagementScreen from '../screens/hod/faculty/WorkloadManagementScreen';
import ClassTeacherAssignmentScreen from '../screens/hod/faculty/ClassTeacherAssignmentScreen';
import LeaveManagementScreen from '../screens/hod/LeaveManagementScreen';
import HodStudentsScreen from '../screens/hod/students/HodStudentsScreen';
import HodStudentAttendanceScreen from '../screens/hod/students/HodStudentAttendanceScreen';
import HodStudentProfileScreen from '../screens/hod/students/HodStudentProfileScreen';
import HodStudentResultsScreen from '../screens/hod/students/HodStudentResultsScreen';
import HodStudentCourseRegistrationScreen from '../screens/hod/students/HodStudentCourseRegistrationScreen';
import HodStudentInternalsScreen from '../screens/hod/students/HodStudentInternalsScreen';
import HodStudentNotesScreen from '../screens/hod/students/HodStudentNotesScreen';
import HodStudentDisciplinaryScreen from '../screens/hod/students/HodStudentDisciplinaryScreen';
import HodStudentProgressReportScreen from '../screens/hod/students/HodStudentProgressReportScreen';

// Class Teacher Screens
import TeacherDashboardScreen from '../screens/class_teacher/TeacherDashboardScreen';
import MySubjectClassesScreen from '../screens/class_teacher/MySubjectClassesScreen';
import TeacherApprovalsScreen from '../screens/class_teacher/TeacherApprovalsScreen';
import TeacherAttendanceScreen from '../screens/class_teacher/TeacherAttendanceScreen';
import TeacherStudentsScreen from '../screens/class_teacher/TeacherStudentsScreen';
import TeacherMarksScreen from '../screens/class_teacher/TeacherMarksScreen';
import CourseRegistrationScreen from '../screens/class_teacher/CourseRegistrationScreen';
import TeacherTimetableScreen from '../screens/class_teacher/TeacherTimetableScreen';
import TeacherFineScreen from '../screens/class_teacher/TeacherFineScreen';
import TeacherNoticesScreen from '../screens/class_teacher/TeacherNoticesScreen';
import TeacherNotesScreen from '../screens/class_teacher/TeacherNotesScreen';
import TeacherProgressReportScreen from '../screens/class_teacher/TeacherProgressReportScreen';
import TeacherProfileScreen from '../screens/class_teacher/TeacherProfileScreen';
import TeacherSettingsScreen from '../screens/class_teacher/TeacherSettingsScreen';

// Subject Teacher Screens
import SubjectTeacherDashboardScreen from '../screens/subject_teacher/SubjectTeacherDashboardScreen';
import SubjectTeacherClassesScreen from '../screens/subject_teacher/SubjectTeacherClassesScreen';
import SubjectTeacherAttendanceScreen from '../screens/subject_teacher/SubjectTeacherAttendanceScreen';
import SubjectTeacherTimetableScreen from '../screens/subject_teacher/SubjectTeacherTimetableScreen';
import SubjectTeacherLeaveRequestScreen from '../screens/subject_teacher/SubjectTeacherLeaveRequestScreen';
import SubjectTeacherNoticesScreen from '../screens/subject_teacher/SubjectTeacherNoticesScreen';
import SubjectTeacherProfileScreen from '../screens/subject_teacher/SubjectTeacherProfileScreen';
import ClassListScreen from '../screens/subject_teacher/students/ClassListScreen';
import InternalMarksScreen from '../screens/subject_teacher/students/InternalMarksScreen';
import UniversityPracticalScreen from '../screens/subject_teacher/students/UniversityPracticalScreen';
import AssignmentsScreen from '../screens/subject_teacher/students/AssignmentsScreen';
import TermResultsScreen from '../screens/subject_teacher/students/TermResultsScreen';
import CourseNotesScreen from '../screens/subject_teacher/students/CourseNotesScreen';

// Student Screens
import StudentDashboardScreen from '../screens/students/StudentDashboardScreen';
import StudentAttendanceScreen from '../screens/students/StudentAttendanceScreen';
import StudentMarksScreen from '../screens/students/StudentMarksScreen';
import StudentTimetableScreen from '../screens/students/StudentTimetableScreen';
import StudentCourseRegistrationScreen from '../screens/students/StudentCourseRegistrationScreen';
import StudentProgressReportScreen from '../screens/students/StudentProgressReportScreen';
import StudentDisciplinaryScreen from '../screens/students/StudentDisciplinaryScreen';
import StudentNotesScreen from '../screens/students/StudentNotesScreen';
import StudentNoticesScreen from '../screens/students/StudentNoticesScreen';
import StudentProfileScreen from '../screens/students/StudentProfileScreen';

// Parent Screens
import ParentDashboardScreen from '../screens/parent/ParentDashboardScreen';
import ParentStudentProfileScreen from '../screens/parent/ParentStudentProfileScreen';
import ParentCourseSubjectsScreen from '../screens/parent/ParentCourseSubjectsScreen';
import ParentAttendanceScreen from '../screens/parent/ParentAttendanceScreen';
import ParentMarksResultsScreen from '../screens/parent/ParentMarksResultsScreen';
import ParentTimetableScreen from '../screens/parent/ParentTimetableScreen';
import ParentAnnouncementsScreen from '../screens/parent/ParentAnnouncementsScreen';
import ParentTeacherCommunicationScreen from '../screens/parent/ParentTeacherCommunicationScreen';
import ParentReportsDownloadsScreen from '../screens/parent/ParentReportsDownloadsScreen';
import ParentProfileScreen from '../screens/parent/ParentProfileScreen';

// PG & Common Screens
import MbaTrackMinorRosterScreen from '../screens/pg/mba/MbaTrackMinorRosterScreen';
import SubstitutionsScreen from '../screens/common/SubstitutionsScreen';
import DigitalLogBookScreen from '../screens/common/DigitalLogBookScreen';
import LateMovementTrackingScreen from '../screens/common/LateMovementTrackingScreen';
import FacultyParentMessagesScreen from '../screens/common/FacultyParentMessagesScreen';
import ExternalOutgoingStudentsScreen from '../screens/common/ExternalOutgoingStudentsScreen';

function RootBootRedirect() {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f4f7f6' }}>
        <ActivityIndicator size="large" color="#085447" />
      </View>
    );
  }

  if (!isAuthenticated || !user) {
    return <NavigateRedirect to="/login" replace />;
  }

  switch (user.role) {
    case 'ADMIN':
      return <NavigateRedirect to="/admin/dashboard" replace />;
    case 'PRINCIPAL':
      return <NavigateRedirect to="/principal/dashboard" replace />;
    case 'HOD':
      return <NavigateRedirect to="/hod/dashboard" replace />;
    case 'TEACHER':
      return <NavigateRedirect to="/teacher/role-chooser" replace />;
    case 'STUDENT':
      return <NavigateRedirect to="/student/dashboard" replace />;
    case 'PARENT':
      return <NavigateRedirect to="/parent/dashboard" replace />;
    default:
      return <NavigateRedirect to="/login" replace />;
  }
}

export default function AppNavigator() {
  const location = useLocation();
  const navigate = useNavigate();
  const path = String(location?.pathname || '/').replace(/\/+$/, '') || '/';

  // Public Routes
  if (path === '/') return <RootBootRedirect />;
  if (path === '/login') return <LoginScreen />;
  if (path === '/register') return <RegisterScreen />;
  if (path === '/forgot-password') return <ForgotPasswordScreen />;
  if (path === '/unauthorized') return <UnauthorizedScreen />;

  // Admin Routes
  if (path === '/admin' || path === '/admin/portal' || path === '/admin/dashboard') {
    return (
      <ProtectedRoute allowedRoles={['ADMIN']}>
        <AdminLayout><AdminDashboardScreen /></AdminLayout>
      </ProtectedRoute>
    );
  }
  if (path === '/admin/principals') {
    return (
      <ProtectedRoute allowedRoles={['ADMIN']}>
        <AdminLayout><AdminDashboardScreen focusPrincipals /></AdminLayout>
      </ProtectedRoute>
    );
  }
  if (path === '/admin/semester-control') {
    return (
      <ProtectedRoute allowedRoles={['ADMIN']}>
        <AdminLayout><SemesterBatchManagementScreen /></AdminLayout>
      </ProtectedRoute>
    );
  }

  // Principal Routes
  if (path.startsWith('/principal')) {
    const activePrincipalRoute =
      path === '/principal'
        ? '/principal/dashboard'
        : path === '/principal/hods'
        ? '/principal/departments'
        : path === '/principal/substitutes'
        ? '/principal/substitutions'
        : path === '/principal/logbook'
        ? '/principal/log-book'
        : path === '/principal/reports'
        ? '/principal/progress-report'
        : path;

    let screen = <PrincipalDashboardScreen />;
    if (path === '/principal/departments' || path === '/principal/hods') {
      screen = <PrincipalHODsScreen />;
    } else if (path === '/principal/faculty') {
      screen = <PrincipalFacultyManagementScreen />;
    } else if (path === '/principal/students') {
      screen = <PrincipalStudentsManagementScreen />;
    } else if (path === '/principal/progress-report' || path === '/principal/reports') {
      screen = <PrincipalProgressReportScreen />;
    } else if (path === '/principal/leaves') {
      screen = <LeaveManagementScreen isPrincipalView isPrincipalLeaveConsole readOnly />;
    } else if (path === '/principal/substitutions' || path === '/principal/substitutes') {
      screen = <SubstitutionsScreen scope="PRINCIPAL" />;
    } else if (path === '/principal/log-book' || path === '/principal/logbook') {
      screen = <DigitalLogBookScreen role="PRINCIPAL" scope="PRINCIPAL" readOnly />;
    } else if (path === '/principal/timetable') {
      screen = <PrincipalTimetableScreen />;
    } else if (path === '/principal/late-movement') {
      screen = <LateMovementTrackingScreen role="PRINCIPAL" />;
    } else if (path === '/principal/approvals') {
      screen = <PrincipalPendingApprovalsScreen />;
    } else if (path === '/principal/notices') {
      screen = <PrincipalNoticesScreen />;
    } else if (path === '/principal/messages') {
      screen = <PrincipalMessagesScreen />;
    } else if (path === '/principal/profile') {
      screen = <PrincipalProfileScreen />;
    }

    return (
      <ProtectedRoute allowedRoles={['PRINCIPAL']}>
        <PrincipalLayout activeRoute={activePrincipalRoute} onNavigate={(target) => navigate(target)}>
          {screen}
        </PrincipalLayout>
      </ProtectedRoute>
    );
  }

  // HOD Routes
  if (path === '/hod/role-chooser') {
    return (
      <ProtectedRoute allowedRoles={['HOD']}>
        <HodRoleChooserScreen />
      </ProtectedRoute>
    );
  }
  if (path.startsWith('/hod')) {
    let screen = <HodDashboardScreen />;
    if (path === '/hod/college-basket') screen = <HodCollegeBasketScreen />;
    else if (path === '/hod/course-basket') screen = <HodCourseBasketScreen />;
    else if (path === '/hod/subject-allocation') screen = <HodSubjectAllocationScreen />;
    else if (path === '/hod/pending-approvals') screen = <HodPendingApprovalsScreen />;
    else if (path === '/hod/announcements') screen = <HodAnnouncementsScreen />;
    else if (path === '/hod/timetable') screen = <HodTimetableScreen />;
    else if (path === '/hod/parent-messages') screen = <FacultyParentMessagesScreen roleLabel="HOD" />;
    else if (path === '/hod/profile') screen = <HodProfileScreen />;
    else if (path === '/hod/mba/track-roster') screen = <MbaTrackMinorRosterScreen />;
    else if (path === '/hod/faculty') screen = <HodFacultyScreen />;
    else if (path === '/hod/faculty/profiles') screen = <TeachersProfilesScreen />;
    else if (path === '/hod/faculty/workload') screen = <WorkloadManagementScreen />;
    else if (path === '/hod/faculty/class-teachers') screen = <ClassTeacherAssignmentScreen />;
    else if (path === '/hod/faculty/leave') screen = <LeaveManagementScreen />;
    else if (path === '/hod/faculty/substitutions' || path === '/hod/substitutions') {
      screen = <SubstitutionsScreen scope="HOD" />;
    } else if (path === '/hod/faculty/log-book' || path === '/hod/log-book') {
      screen = <DigitalLogBookScreen role="HOD" scope="HOD" />;
    } else if (path === '/hod/students') {
      screen = <SecondLanguageRestrictedGuard><HodStudentsScreen /></SecondLanguageRestrictedGuard>;
    } else if (path === '/hod/students/attendance') {
      screen = <SecondLanguageRestrictedGuard><HodStudentAttendanceScreen /></SecondLanguageRestrictedGuard>;
    } else if (path === '/hod/students/profile') {
      screen = <SecondLanguageRestrictedGuard><HodStudentProfileScreen /></SecondLanguageRestrictedGuard>;
    } else if (path === '/hod/students/results') {
      screen = <SecondLanguageRestrictedGuard><HodStudentResultsScreen /></SecondLanguageRestrictedGuard>;
    } else if (path === '/hod/students/course-registration') {
      screen = <SecondLanguageRestrictedGuard><HodStudentCourseRegistrationScreen /></SecondLanguageRestrictedGuard>;
    } else if (path === '/hod/students/internals') {
      screen = <SecondLanguageRestrictedGuard><HodStudentInternalsScreen /></SecondLanguageRestrictedGuard>;
    } else if (path === '/hod/students/notes') {
      screen = <SecondLanguageRestrictedGuard><HodStudentNotesScreen /></SecondLanguageRestrictedGuard>;
    } else if (path === '/hod/students/disciplinary') {
      screen = <SecondLanguageRestrictedGuard><HodStudentDisciplinaryScreen /></SecondLanguageRestrictedGuard>;
    } else if (path === '/hod/students/progress-report') {
      screen = <SecondLanguageRestrictedGuard><HodStudentProgressReportScreen /></SecondLanguageRestrictedGuard>;
    } else if (path === '/hod/students/external-inter-dept') {
      screen = <SecondLanguageRestrictedGuard><HodInterDeptStudentsScreen initialTab="OUTGOING" /></SecondLanguageRestrictedGuard>;
    } else if (path === '/hod/inter-dept-students') {
      screen = <SecondLanguageRestrictedGuard><HodInterDeptStudentsScreen /></SecondLanguageRestrictedGuard>;
    } else if (path === '/hod/external-students') {
      screen = <SecondLanguageRestrictedGuard><ExternalOutgoingStudentsScreen role="HOD" /></SecondLanguageRestrictedGuard>;
    } else if (path === '/hod/late-movement') {
      screen = <SecondLanguageRestrictedGuard><LateMovementTrackingScreen role="HOD" /></SecondLanguageRestrictedGuard>;
    }

    return (
      <ProtectedRoute allowedRoles={['HOD']}>
        <HodLayout>{screen}</HodLayout>
      </ProtectedRoute>
    );
  }

  // Class Teacher Routes
  if (path === '/teacher/role-chooser') {
    return (
      <ProtectedRoute allowedRoles={['TEACHER']}>
        <TeacherRoleChooserScreen />
      </ProtectedRoute>
    );
  }
  if (path.startsWith('/teacher')) {
    let screen = <TeacherDashboardScreen />;
    if (path === '/teacher/attendance') screen = <TeacherAttendanceScreen />;
    else if (path === '/teacher/my-classes') screen = <MySubjectClassesScreen />;
    else if (path === '/teacher/students') screen = <TeacherStudentsScreen />;
    else if (path === '/teacher/students/marks') screen = <TeacherMarksScreen />;
    else if (path === '/teacher/students/course-registration') screen = <CourseRegistrationScreen />;
    else if (path === '/teacher/students/notes') screen = <TeacherNotesScreen />;
    else if (path === '/teacher/timetable') screen = <TeacherTimetableScreen />;
    else if (path === '/teacher/substitutions') screen = <SubstitutionsScreen scope="CLASS_TEACHER" />;
    else if (path === '/teacher/progress-report') screen = <TeacherProgressReportScreen />;
    else if (path === '/teacher/late-movement') screen = <LateMovementTrackingScreen role="CLASS_TEACHER" />;
    else if (path === '/teacher/log-book') screen = <DigitalLogBookScreen role="CLASS_TEACHER" scope="CLASS_TEACHER" />;
    else if (path === '/teacher/external-students') screen = <ExternalOutgoingStudentsScreen role="CLASS_TEACHER" />;
    else if (path === '/teacher/mba/track-roster') screen = <MbaTrackMinorRosterScreen />;
    else if (path === '/teacher/approvals') screen = <TeacherApprovalsScreen />;
    else if (path === '/teacher/notices') screen = <TeacherNoticesScreen />;
    else if (path === '/teacher/parent-messages') screen = <FacultyParentMessagesScreen roleLabel="Class Teacher" />;
    else if (path === '/teacher/profile') screen = <TeacherProfileScreen />;
    else if (path === '/teacher/fine') screen = <TeacherFineScreen />;
    else if (path === '/teacher/settings') screen = <TeacherSettingsScreen />;

    return (
      <ProtectedRoute allowedRoles={['TEACHER']}>
        <TeacherLayout>{screen}</TeacherLayout>
      </ProtectedRoute>
    );
  }

  // Subject Teacher Routes
  if (path.startsWith('/subject-teacher')) {
    let screen = <SubjectTeacherDashboardScreen />;
    if (path === '/subject-teacher/classes') screen = <SubjectTeacherClassesScreen />;
    else if (path === '/subject-teacher/students' || path === '/subject-teacher/students/class-list') {
      screen = <ClassListScreen />;
    } else if (path === '/subject-teacher/attendance') {
      screen = <SubjectTeacherAttendanceScreen />;
    } else if (path === '/subject-teacher/late-movement') {
      screen = <LateMovementTrackingScreen role="SUBJECT_TEACHER" />;
    } else if (path === '/subject-teacher/log-book') {
      screen = <DigitalLogBookScreen role="SUBJECT_TEACHER" scope="SUBJECT_TEACHER" />;
    } else if (path === '/subject-teacher/students/internal-marks') {
      screen = <InternalMarksScreen />;
    } else if (path === '/subject-teacher/students/university-practical') {
      screen = <UniversityPracticalScreen />;
    } else if (path === '/subject-teacher/students/assignments') {
      screen = <AssignmentsScreen />;
    } else if (path === '/subject-teacher/students/term-results') {
      screen = <TermResultsScreen />;
    } else if (path === '/subject-teacher/students/course-notes') {
      screen = <CourseNotesScreen />;
    } else if (path === '/subject-teacher/timetable') {
      screen = <SubjectTeacherTimetableScreen />;
    } else if (path === '/subject-teacher/notices') {
      screen = <SubjectTeacherNoticesScreen />;
    } else if (path === '/subject-teacher/parent-messages') {
      screen = <FacultyParentMessagesScreen roleLabel="Subject Teacher" />;
    } else if (path === '/subject-teacher/leave-request') {
      screen = <SubjectTeacherLeaveRequestScreen />;
    } else if (path === '/subject-teacher/substitutions') {
      screen = <SubstitutionsScreen scope="SUBJECT_TEACHER" />;
    } else if (path === '/subject-teacher/profile') {
      screen = <SubjectTeacherProfileScreen />;
    }

    return (
      <ProtectedRoute allowedRoles={['TEACHER', 'HOD']}>
        <SubjectTeacherLayout>{screen}</SubjectTeacherLayout>
      </ProtectedRoute>
    );
  }

  // Student Routes
  if (path.startsWith('/student')) {
    let screen = <StudentDashboardScreen />;
    if (path === '/student/attendance') screen = <StudentAttendanceScreen />;
    else if (path === '/student/late-movement') screen = <LateMovementTrackingScreen role="STUDENT" />;
    else if (path === '/student/log-book') screen = <DigitalLogBookScreen role="STUDENT" scope="STUDENT" />;
    else if (path === '/student/marks') screen = <StudentMarksScreen />;
    else if (path === '/student/timetable') screen = <StudentTimetableScreen />;
    else if (path === '/student/course-registration') screen = <StudentCourseRegistrationScreen />;
    else if (path === '/student/notes') screen = <StudentNotesScreen />;
    else if (path === '/student/progress-report') screen = <StudentProgressReportScreen />;
    else if (path === '/student/disciplinary') screen = <StudentDisciplinaryScreen />;
    else if (path === '/student/notices') screen = <StudentNoticesScreen />;
    else if (path === '/student/profile') screen = <StudentProfileScreen />;

    return (
      <ProtectedRoute allowedRoles={['STUDENT']}>
        <StudentLayout>{screen}</StudentLayout>
      </ProtectedRoute>
    );
  }

  // Parent Routes
  if (path.startsWith('/parent')) {
    let screen = <ParentDashboardScreen />;
    if (path === '/parent/student-profile') screen = <ParentStudentProfileScreen />;
    else if (path === '/parent/courses') screen = <ParentCourseSubjectsScreen />;
    else if (path === '/parent/attendance') screen = <ParentAttendanceScreen />;
    else if (path === '/parent/marks-results') screen = <ParentMarksResultsScreen />;
    else if (path === '/parent/timetable') screen = <ParentTimetableScreen />;
    else if (path === '/parent/late-movement') screen = <LateMovementTrackingScreen role="PARENT" />;
    else if (path === '/parent/announcements') screen = <ParentAnnouncementsScreen />;
    else if (path === '/parent/communication') screen = <ParentTeacherCommunicationScreen />;
    else if (path === '/parent/reports') screen = <ParentReportsDownloadsScreen />;
    else if (path === '/parent/profile') screen = <ParentProfileScreen />;

    return (
      <ProtectedRoute allowedRoles={['PARENT']}>
        <ParentsLayout>{screen}</ParentsLayout>
      </ProtectedRoute>
    );
  }

  return <NavigateRedirect to="/login" replace />;
}
