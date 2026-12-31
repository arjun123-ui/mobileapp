import React, { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { subjectTeacherService } from '../api/subjectTeacher';
import { useLocation, useNavigate } from '../navigation/RouterContext';
import { authStorage } from '../auth/storage';
import { addAppEventListener } from '../utils/events';
import { COLORS, PortalShell } from '../components/ui/NativeUI';

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/subject-teacher/dashboard' },
  { label: 'Students', to: '/subject-teacher/students' },
  { label: 'My Classes', to: '/subject-teacher/classes' },
  { label: 'Attendance', to: '/subject-teacher/attendance' },
  { label: 'Late & Movement', to: '/subject-teacher/late-movement' },
  { label: 'Log Book', to: '/subject-teacher/log-book' },
  { label: 'Marks', to: '/subject-teacher/students/internal-marks' },
  { label: 'Timetable', to: '/subject-teacher/timetable' },
  { label: 'Notices', to: '/subject-teacher/notices' },
  { label: 'Messages', to: '/subject-teacher/parent-messages' },
  { label: 'Leave Request', to: '/subject-teacher/leave-request' },
  { label: 'Substitutions', to: '/subject-teacher/substitutions' },
  { label: 'Profile', to: '/subject-teacher/profile' },
];

export default function SubjectTeacherLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    let active = true;
    const loadProfile = () => {
      subjectTeacherService
        .getMyProfile()
        .then((data) => {
          if (active) setProfile(data);
        })
        .catch(() => {});
    };
    loadProfile();

    const unsub = addAppEventListener('faculty-profile-updated', (detail) => {
      if (!active) return;
      if (detail) {
        setProfile((prev) => ({ ...(prev || {}), ...detail }));
      } else {
        loadProfile();
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const isHodUser = user?.role === 'HOD' || profile?.role === 'HOD';
  const hasClassTeacherAccess =
    Boolean(user?.is_class_teacher) || Boolean(profile?.is_class_teacher);

  useEffect(() => {
    if (isHodUser && location.pathname.startsWith('/subject-teacher')) {
      authStorage.setItemSync('hod_active_mode', 'FACULTY');
    } else if (user?.role === 'TEACHER' && location.pathname.startsWith('/subject-teacher')) {
      authStorage.setItemSync('teacher_active_mode', 'SUBJECT_TEACHER');
    }
  }, [isHodUser, user?.role, location.pathname]);

  const fullName =
    profile?.full_name ||
    `${profile?.first_name || ''} ${profile?.last_name || ''}`.trim() ||
    profile?.email ||
    user?.full_name ||
    user?.username ||
    'Subject Teacher';

  const deptText = profile?.department_name || profile?.department_code || '';

  const handleSwitchToClassTeacher = () => {
    authStorage.setItemSync('role_choice_confirmed', 'true');
    authStorage.setItemSync('teacher_active_mode', 'CLASS_TEACHER');
    navigate('/teacher/dashboard');
  };

  const handleSwitchToHod = () => {
    authStorage.setItemSync('role_choice_confirmed', 'true');
    authStorage.setItemSync('hod_active_mode', 'HOD');
    navigate('/hod/dashboard');
  };

  const handleLogout = () => {
    authStorage.removeItemSync('role_choice_confirmed');
    authStorage.removeItemSync('teacher_active_mode');
    authStorage.removeItemSync('hod_active_mode');
    if (logout) logout();
    navigate('/login', { replace: true });
  };

  const currentNav = NAV_ITEMS.find((n) => location.pathname.startsWith(n.to));

  const headerExtra =
    isHodUser || hasClassTeacherAccess ? (
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {isHodUser ? (
          <TouchableOpacity
            onPress={handleSwitchToHod}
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
              Switch to HOD Console
            </Text>
          </TouchableOpacity>
        ) : null}
        {hasClassTeacherAccess ? (
          <TouchableOpacity
            onPress={handleSwitchToClassTeacher}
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
              Switch to Class Teacher
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    ) : null;

  return (
    <PortalShell
      brandSubtitle={deptText ? `Faculty · ${deptText}` : 'Subject Teacher'}
      headerTitle={currentNav?.label || 'Subject Teacher Dashboard'}
      roleBadge={isHodUser ? 'HOD FACULTY' : 'SUBJECT TEACHER'}
      userName={fullName}
      navItems={NAV_ITEMS}
      activePath={location.pathname}
      onNavigate={(path) => navigate(path)}
      onLogout={handleLogout}
      headerExtra={headerExtra}
    >
      {children}
    </PortalShell>
  );
}
