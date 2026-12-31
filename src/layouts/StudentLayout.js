import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import studentService from '../api/studentService';
import { useLocation, useNavigate } from '../navigation/RouterContext';
import { PortalShell } from '../components/ui/NativeUI';

export default function StudentLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [profile, setProfile] = useState(null);
  const [unreadNoticesCount, setUnreadNoticesCount] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      studentService.getProfile().catch(() => null),
      studentService.getNotices({ unread_only: true }).catch(() => []),
    ]).then(([profData, noticesData]) => {
      if (!active) return;
      if (profData) setProfile(profData);
      if (Array.isArray(noticesData)) {
        const unread = noticesData.filter((n) => n && n.is_read === false).length || noticesData.length;
        setUnreadNoticesCount(unread);
      }
    });
    return () => {
      active = false;
    };
  }, [location.pathname]);

  const handleLogout = () => {
    if (logout) logout();
    navigate('/login', { replace: true });
  };

  const navItems = [
    { label: 'Dashboard', to: '/student/dashboard' },
    { label: 'Attendance', to: '/student/attendance' },
    { label: 'Late & Movement', to: '/student/late-movement' },
    { label: 'Class Log Book', to: '/student/log-book' },
    { label: 'Marks & Results', to: '/student/marks' },
    { label: 'Timetable', to: '/student/timetable' },
    { label: 'Course Registration', to: '/student/course-registration' },
    { label: 'Notes & Materials', to: '/student/notes' },
    { label: 'Progress Report', to: '/student/progress-report' },
    { label: 'Disciplinary', to: '/student/disciplinary' },
    {
      label: 'Notices',
      to: '/student/notices',
      badge: unreadNoticesCount > 0 ? unreadNoticesCount : null,
    },
    { label: 'Profile', to: '/student/profile' },
  ];

  const fullName =
    profile?.full_name ||
    profile?.name ||
    [user?.first_name, user?.last_name].filter(Boolean).join(' ').trim() ||
    user?.username ||
    'Student';

  const currentNav = navItems.find((item) => location.pathname.startsWith(item.to));

  return (
    <PortalShell
      brandSubtitle={profile?.batch ? `Student · ${profile.batch}` : 'Student Portal'}
      headerTitle={currentNav?.label || 'Dashboard'}
      roleBadge="STUDENT"
      userName={fullName}
      navItems={navItems}
      activePath={location.pathname}
      onNavigate={(path) => navigate(path)}
      onLogout={handleLogout}
    >
      {children}
    </PortalShell>
  );
}
