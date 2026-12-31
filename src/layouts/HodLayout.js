import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { HodStreamContext, resolveCourseForStream } from '../context/HodStreamContext';
import { hodService } from '../api/hodService';
import { subjectTeacherService } from '../api/subjectTeacher';
import { isMbaPgContext } from '../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../pages/pg/shared/isMcaPgScope';
import { useLocation, useNavigate, useSearchParams } from '../navigation/RouterContext';
import { authStorage } from '../auth/storage';
import { addAppEventListener, emitAppEvent } from '../utils/events';
import { ChipBar, COLORS, PortalShell, SelectorField } from '../components/ui/NativeUI';

export default function HodLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [pendingCount, setPendingCount] = useState(0);
  const [selectedYear, setSelectedYear] = useState('2026-27');
  const [academicYears, setAcademicYears] = useState([]);
  const [hasUnassignedDept, setHasUnassignedDept] = useState(false);
  const [summaryLoaded, setSummaryLoaded] = useState(false);
  const [hasTeachingSubjects, setHasTeachingSubjects] = useState(false);

  const [managedDepartments, setManagedDepartments] = useState(() =>
    Array.isArray(user?.managed_departments) ? user.managed_departments : []
  );

  const [selectedPgDeptId, setSelectedPgDeptId] = useState(
    () => authStorage.getItemSync('hod_pg_department_id') || ''
  );

  const pgProgrammes = useMemo(() => {
    const rawList =
      managedDepartments.length > 0
        ? managedDepartments
        : Array.isArray(user?.managed_departments)
        ? user.managed_departments
        : [];
    const list = [];
    rawList.forEach((d) => {
      if (isMbaPgContext({ contextData: d })) {
        list.push({ ...d, programmeKey: 'MBA' });
      } else if (isMcaPgContext({ contextData: d })) {
        list.push({ ...d, programmeKey: 'MCA' });
      }
    });
    return list.sort((a, b) => a.programmeKey.localeCompare(b.programmeKey));
  }, [managedDepartments, user]);

  const activePgProg = useMemo(() => {
    if (pgProgrammes.length === 0) return null;
    return pgProgrammes.find((p) => String(p.id) === String(selectedPgDeptId)) || pgProgrammes[0];
  }, [pgProgrammes, selectedPgDeptId]);

  useEffect(() => {
    if (activePgProg?.id) {
      authStorage.setItemSync('hod_pg_department_id', String(activePgProg.id));
      authStorage.setItemSync('hod_pg_programme', activePgProg.programmeKey);
    } else {
      authStorage.removeItemSync('hod_pg_department_id');
      authStorage.removeItemSync('hod_pg_programme');
    }
  }, [activePgProg]);

  const [activeStream, setActiveStreamState] = useState(() => {
    const urlStream = String(searchParams.get('stream') || '').toUpperCase();
    if (urlStream === 'LITERATURE' || urlStream === 'BA_LIT') return 'LITERATURE';
    if (urlStream === 'COMM_ENGLISH' || urlStream === 'BA_CE') return 'COMM_ENGLISH';
    const saved = authStorage.getItemSync('hod_english_stream');
    return saved === 'LITERATURE' ? 'LITERATURE' : 'COMM_ENGLISH';
  });

  const [deptInfo, setDeptInfo] = useState(() => ({
    id: activePgProg?.id || user?.department_id || null,
    name: activePgProg?.name || user?.department_name || '',
    code: activePgProg?.code || user?.department_code || '',
    academicLevel: activePgProg?.academic_level || user?.academic_level || '',
    courses: Array.isArray(user?.courses) ? user.courses : [],
    isLanguageDept: Boolean(user?.is_language_department),
    isEnglishDept: Boolean(user?.is_english_department),
    isSecondLanguageDept: Boolean(user?.is_second_language_department),
    classTeacherDisabled: Boolean(user?.class_teacher_disabled),
  }));

  const handleSwitchPgProgramme = useCallback((prog) => {
    if (!prog?.id) return;
    const nextId = String(prog.id);
    authStorage.setItemSync('hod_pg_department_id', nextId);
    authStorage.setItemSync('hod_pg_programme', prog.programmeKey);
    setSelectedPgDeptId(nextId);
    setDeptInfo((prev) => ({
      ...prev,
      id: prog.id,
      name: prog.name || prev.name,
      code: prog.code || prev.code,
      academicLevel: prog.academic_level || 'PG',
    }));
  }, []);

  const setActiveStream = useCallback(
    (nextStream) => {
      const normalized = nextStream === 'LITERATURE' ? 'LITERATURE' : 'COMM_ENGLISH';
      setActiveStreamState(normalized);
      authStorage.setItemSync('hod_english_stream', normalized);
      emitAppEvent('hod-stream-changed', { stream: normalized });
    },
    []
  );

  useEffect(() => {
    let active = true;

    const loadLayoutData = async () => {
      try {
        const levelParam = activePgProg?.academic_level || user?.academic_level || undefined;
        const [teachers, years, summary, subjectOpts] = await Promise.all([
          hodService.getPendingTeachers({ academic_level: levelParam }).catch(() => []),
          hodService.getAcademicYears().catch(() => []),
          hodService
            .getDashboardSummary({ academic_year: selectedYear, academic_level: levelParam })
            .catch(() => null),
          subjectTeacherService.getSubjectOptions().catch(() => null),
        ]);

        if (!active) return;

        const subs = Array.isArray(subjectOpts?.subjects) ? subjectOpts.subjects : [];
        setHasTeachingSubjects(
          subs.length > 0 ||
            Boolean(user?.is_subject_teacher) ||
            Boolean(user?.has_subject_teacher_access) ||
            Boolean(user?.has_assigned_subjects) ||
            Boolean(user?.is_second_language_department) ||
            Boolean(summary?.department?.is_second_language_department)
        );

        if (summary?.counts?.pending_approvals !== undefined) {
          setPendingCount(Number(summary.counts.pending_approvals) || 0);
        } else {
          const crossReqs = await hodService
            .getCrossDeptFacultyRequests({ academic_level: levelParam })
            .catch(() => []);
          if (!active) return;
          const total =
            (Array.isArray(teachers) ? teachers.length : 0) +
            (Array.isArray(crossReqs) ? crossReqs.length : 0);
          setPendingCount(total);
        }

        if (Array.isArray(years)) {
          setAcademicYears(years);
          const current = years.find((y) => y.is_current);
          if (current && selectedYear === '2026-27') setSelectedYear(current.name);
        }

        if (summary) {
          setHasUnassignedDept(false);
          if (Array.isArray(summary.managed_departments) && summary.managed_departments.length > 0) {
            setManagedDepartments(summary.managed_departments);
          }
          const resolvedName =
            summary.department?.name || summary.department_name || user?.department_name || '';
          const resolvedCode =
            summary.department?.code || summary.department_code || user?.department_code || '';
          const isEng = Boolean(summary.department?.is_english_department);

          if (!isEng) {
            authStorage.removeItemSync('hod_english_stream');
          } else if (!authStorage.getItemSync('hod_english_stream')) {
            authStorage.setItemSync('hod_english_stream', activeStream);
          }

          setDeptInfo({
            id: summary.department?.id ?? user?.department_id ?? null,
            name: resolvedName,
            code: resolvedCode,
            academicLevel:
              summary.department?.academic_level ||
              summary.academic_level ||
              user?.academic_level ||
              '',
            courses: Array.isArray(summary.courses) ? summary.courses : [],
            isLanguageDept: Boolean(summary.department?.is_language_department),
            isEnglishDept: isEng,
            isSecondLanguageDept: Boolean(summary.department?.is_second_language_department),
            classTeacherDisabled: Boolean(summary.department?.class_teacher_disabled),
          });
        } else {
          const noDept = !user?.department_id;
          setHasUnassignedDept(noDept);
          if (noDept) {
            setDeptInfo((prev) => ({
              ...prev,
              id: null,
              name: '',
              code: '',
              courses: [],
              isLanguageDept: false,
              isEnglishDept: false,
              isSecondLanguageDept: false,
              classTeacherDisabled: false,
            }));
          }
        }
      } catch (err) {
        console.error('Layout initialization error:', err);
      } finally {
        if (active) setSummaryLoaded(true);
      }
    };

    loadLayoutData();
    const unsub = addAppEventListener('pending-approvals-changed', loadLayoutData);
    return () => {
      active = false;
      unsub();
    };
  }, [user, selectedYear, activeStream, selectedPgDeptId, activePgProg?.academic_level]);

  const activeCourse = useMemo(
    () => (deptInfo.isEnglishDept ? resolveCourseForStream(deptInfo.courses, activeStream) : null),
    [deptInfo.isEnglishDept, deptInfo.courses, activeStream]
  );

  const hodStreamValue = useMemo(
    () => ({
      departmentId: deptInfo.id,
      departmentCode: deptInfo.code || '',
      departmentName: deptInfo.name || '',
      academicLevel: deptInfo.academicLevel || '',
      activePgProgramme: activePgProg?.programmeKey || '',
      pgProgrammes,
      setActivePgProgramme: handleSwitchPgProgramme,
      academicYear: selectedYear,
      isLanguageDept: Boolean(deptInfo.isLanguageDept),
      isEnglishDept: Boolean(deptInfo.isEnglishDept),
      isSecondLanguageDept: Boolean(deptInfo.isSecondLanguageDept),
      classTeacherDisabled: Boolean(deptInfo.classTeacherDisabled),
      hasAssignedDepartment:
        !hasUnassignedDept &&
        Boolean(deptInfo.id || deptInfo.code || deptInfo.name || user?.department_id),
      deptAssignmentChecked: summaryLoaded,
      isPrincipalScope: false,
      courses: deptInfo.courses || [],
      activeStream,
      setActiveStream,
      activeCourse,
      streamCode: deptInfo.isEnglishDept ? activeStream : '',
      streamLabel: deptInfo.isEnglishDept
        ? activeStream === 'LITERATURE'
          ? 'BA Literature'
          : 'BA Comm. English'
        : '',
    }),
    [
      deptInfo,
      activePgProg?.programmeKey,
      pgProgrammes,
      handleSwitchPgProgramme,
      selectedYear,
      activeStream,
      setActiveStream,
      activeCourse,
      hasUnassignedDept,
      user?.department_id,
      summaryLoaded,
    ]
  );

  useEffect(() => {
    if (
      location.pathname.startsWith('/hod') &&
      !location.pathname.startsWith('/hod/role-chooser')
    ) {
      authStorage.setItemSync('hod_active_mode', 'HOD');
    }
  }, [location.pathname]);

  const handleLogout = () => {
    authStorage.removeItemSync('role_choice_confirmed');
    authStorage.removeItemSync('hod_active_mode');
    authStorage.removeItemSync('teacher_active_mode');
    authStorage.removeItemSync('hod_english_stream');
    authStorage.removeItemSync('hod_pg_department_id');
    authStorage.removeItemSync('hod_pg_programme');
    authStorage.removeItemSync('hod_academic_level');
    if (logout) logout();
    navigate('/login', { replace: true });
  };

  const handleSwitchToFaculty = () => {
    authStorage.setItemSync('role_choice_confirmed', 'true');
    authStorage.setItemSync('hod_active_mode', 'FACULTY');
    navigate('/subject-teacher/dashboard');
  };

  const isMbaPgHod = useMemo(
    () =>
      isMbaPgContext({
        user,
        contextData: {
          academic_level: deptInfo.academicLevel,
          department_code: deptInfo.code,
          department_name: deptInfo.name,
        },
      }),
    [user, deptInfo]
  );

  const isMcaPgHod = useMemo(
    () =>
      isMcaPgContext({
        user,
        contextData: {
          academic_level: deptInfo.academicLevel,
          department_code: deptInfo.code,
          department_name: deptInfo.name,
        },
      }),
    [user, deptInfo]
  );

  const navItems = useMemo(() => {
    const items = [
      { name: 'Dashboard', path: '/hod/dashboard' },
      { name: 'College Basket', path: '/hod/college-basket' },
      { name: 'Department Basket', path: '/hod/course-basket' },
      ...(deptInfo.isSecondLanguageDept
        ? []
        : [
            { name: 'Students', path: '/hod/students', exactMatch: true },
            ...(isMcaPgHod ? [] : [{ name: 'Inter-Dept. Students', path: '/hod/inter-dept-students' }]),
            ...(isMbaPgHod || isMcaPgHod
              ? []
              : [{ name: 'External Course Monitor', path: '/hod/external-students' }]),
            { name: 'Late & Movement', path: '/hod/late-movement' },
          ]),
      { name: 'Faculty', path: '/hod/faculty', exactMatch: true },
      { name: 'Substitutions', path: '/hod/faculty/substitutions' },
      { name: 'Log Book', path: '/hod/faculty/log-book' },
      { name: 'Timetable', path: '/hod/timetable' },
      {
        name: 'Pending Approvals',
        path: '/hod/pending-approvals',
        badge: pendingCount > 0 ? pendingCount : null,
      },
      { name: 'Announcements', path: '/hod/announcements' },
      { name: 'Messages', path: '/hod/parent-messages' },
      { name: 'My Profile', path: '/hod/profile' },
    ];
    return items;
  }, [deptInfo.isSecondLanguageDept, isMbaPgHod, isMcaPgHod, pendingCount]);

  const getHeaderTitle = () => {
    const path = location.pathname.toLowerCase();
    if (path.includes('/hod/inter-dept-students')) return 'Inter-Departmental Students';
    if (path.includes('/hod/external-students')) return 'External Outgoing Students';
    if (path.includes('/hod/late-movement')) return 'Late & Movement Tracking';
    if (path.includes('/hod/profile')) return 'My Profile';
    if (path.includes('/hod/announcements')) return 'Announcements';
    if (path.includes('/hod/parent-messages')) return 'Messages';
    if (path.includes('/hod/faculty/log-book') || path.includes('/hod/log-book')) return 'Digital Log Book';
    if (path.includes('/hod/faculty/substitutions') || path.includes('/hod/substitutions')) return 'Substitutions';
    if (path.includes('/hod/faculty')) return 'Faculty Management';
    if (path.includes('/hod/college-basket')) return 'College Basket';
    if (path.includes('/hod/course-basket')) return 'Department Basket';
    if (path.includes('/hod/students')) return 'Students Hub';
    if (path.includes('/hod/timetable')) return 'Department Timetable';
    if (path.includes('/hod/pending-approvals')) return 'Pending Approvals';
    return 'HOD Dashboard';
  };

  const fullName = user?.first_name
    ? `${user.first_name} ${user.last_name || ''}`.trim()
    : user?.username || 'HOD';

  const headerExtra = (
    <View style={{ gap: 6 }}>
      {pgProgrammes.length > 1 ? (
        <ChipBar
          options={pgProgrammes.map((p) => ({ value: String(p.id), label: `PG ${p.programmeKey}` }))}
          value={String(activePgProg?.id || '')}
          onChange={(val) => {
            const prog = pgProgrammes.find((p) => String(p.id) === String(val));
            if (prog) handleSwitchPgProgramme(prog);
          }}
        />
      ) : null}

      {deptInfo.isEnglishDept ? (
        <ChipBar
          options={[
            { value: 'COMM_ENGLISH', label: 'BA Comm. English' },
            { value: 'LITERATURE', label: 'BA Literature' },
          ]}
          value={activeStream}
          onChange={setActiveStream}
        />
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {academicYears.length > 0 ? (
          <View style={{ flex: 1 }}>
            <SelectorField
              value={selectedYear}
              options={academicYears.map((y) => ({ value: y.name, label: y.name }))}
              onChange={setSelectedYear}
              placeholder="Academic Year"
            />
          </View>
        ) : null}
        {hasTeachingSubjects ? (
          <TouchableOpacity
            onPress={handleSwitchToFaculty}
            style={{
              backgroundColor: COLORS.emeraldBg,
              borderColor: COLORS.emeraldBorder,
              borderWidth: 1,
              borderRadius: 10,
              paddingHorizontal: 10,
              paddingVertical: 9,
            }}
          >
            <Text style={{ color: COLORS.primary, fontSize: 11, fontWeight: '700' }}>
              Switch to Subject Teacher
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );

  return (
    <HodStreamContext.Provider value={hodStreamValue}>
      <PortalShell
        brandSubtitle={deptInfo.name ? `HOD · ${deptInfo.name}` : 'HOD Portal'}
        headerTitle={getHeaderTitle()}
        roleBadge={deptInfo.code ? `HOD ${deptInfo.code}` : 'HOD'}
        userName={fullName}
        navItems={navItems}
        activePath={location.pathname}
        onNavigate={(path) => navigate(path)}
        onLogout={handleLogout}
        headerExtra={headerExtra}
      >
        {children}
      </PortalShell>
    </HodStreamContext.Provider>
  );
}
