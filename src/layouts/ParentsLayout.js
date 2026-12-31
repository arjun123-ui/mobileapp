import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { parentService } from '../api/parentService';
import { useLocation, useNavigate } from '../navigation/RouterContext';
import {
  ErrorBanner,
  LoadingState,
  PortalOutletProvider,
  PortalShell,
  SelectorField,
} from '../components/ui/NativeUI';

const NAV_ITEMS = [
  { name: 'Dashboard', path: '/parent/dashboard', exact: true },
  { name: 'Student Profile', path: '/parent/student-profile' },
  { name: 'Course & Subjects', path: '/parent/courses' },
  { name: 'Attendance', path: '/parent/attendance' },
  { name: 'Internal Marks & Results', path: '/parent/marks-results' },
  { name: 'Timetable', path: '/parent/timetable' },
  { name: 'Late & Movement', path: '/parent/late-movement' },
  { name: 'Announcements', path: '/parent/announcements' },
  { name: 'Messages', path: '/parent/communication' },
  { name: 'Reports & Downloads', path: '/parent/reports' },
  { name: 'My Profile', path: '/parent/profile' },
];

export default function ParentsLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [parentInfo, setParentInfo] = useState(null);
  const [linkedChildren, setLinkedChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [academicYears, setAcademicYears] = useState([]);
  const [academicYear, setAcademicYear] = useState('');

  const loadLinkedChildren = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const data = await parentService.getLinkedChildren();
      const childrenList = Array.isArray(data?.children) ? data.children : [];
      const yearsList = Array.isArray(data?.academic_years) ? data.academic_years : [];

      setParentInfo(data?.parent || null);
      setLinkedChildren(childrenList);
      setAcademicYears(yearsList);

      setSelectedChildId((prev) => {
        if (prev && childrenList.some((c) => String(c.id) === String(prev))) {
          return prev;
        }
        return childrenList[0]?.id ? String(childrenList[0].id) : '';
      });

      setAcademicYear((prev) => {
        if (prev && yearsList.some((y) => y.name === prev)) return prev;
        return (
          data?.current_academic_year || yearsList[0]?.name || childrenList[0]?.academic_year || ''
        );
      });
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          err?.message ||
          'Unable to load linked student records for this parent account.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLinkedChildren();
  }, [loadLinkedChildren]);

  const activeChild =
    linkedChildren.find((c) => String(c.id) === String(selectedChildId)) ||
    linkedChildren[0] ||
    null;

  const parentName =
    parentInfo?.full_name ||
    (user?.first_name
      ? `${user.first_name} ${user.last_name || ''}`.trim()
      : user?.username || 'Parent / Guardian');

  const currentPageLabel =
    NAV_ITEMS.find((item) => location.pathname.startsWith(item.path))?.name || 'Dashboard';

  const handleLogout = () => {
    if (logout) logout();
    navigate('/login', { replace: true });
  };

  const headerExtra =
    linkedChildren.length > 0 || academicYears.length > 0 ? (
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {linkedChildren.length > 0 ? (
          <View style={{ flex: 1 }}>
            <SelectorField
              value={String(activeChild?.id || '')}
              options={linkedChildren.map((c) => ({
                value: String(c.id),
                label: `${c.name}${c.class_label ? ` (${c.class_label})` : ''}`,
              }))}
              onChange={(val) => setSelectedChildId(String(val))}
              placeholder="Linked Student"
            />
          </View>
        ) : null}
        {academicYears.length > 0 ? (
          <View style={{ width: 120 }}>
            <SelectorField
              value={academicYear}
              options={academicYears.map((yr) => ({ value: yr.name, label: yr.name }))}
              onChange={setAcademicYear}
              placeholder="Year"
            />
          </View>
        ) : null}
      </View>
    ) : null;

  return (
    <PortalShell
      brandSubtitle="Parent Oversight Portal"
      headerTitle={currentPageLabel}
      roleBadge="PARENT"
      userName={parentName}
      navItems={NAV_ITEMS}
      activePath={location.pathname}
      onNavigate={(path) => navigate(path)}
      onLogout={handleLogout}
      headerExtra={headerExtra}
    >
      {loading ? (
        <LoadingState label="Loading linked student records..." />
      ) : error ? (
        <View style={{ padding: 16 }}>
          <ErrorBanner message={error} onRetry={loadLinkedChildren} />
        </View>
      ) : (
        <PortalOutletProvider
          value={{
            activeChild,
            linkedChildren,
            academicYear,
            parentInfo,
            refreshLinkedChildren: loadLinkedChildren,
          }}
        >
          {children}
        </PortalOutletProvider>
      )}
    </PortalShell>
  );
}
