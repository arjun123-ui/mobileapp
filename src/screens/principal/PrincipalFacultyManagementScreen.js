import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { principalService } from '../../api/principalService';
import { hodService } from '../../api/hodService';
import { teacherService } from '../../api/teacherService';
import { subjectTeacherService } from '../../api/subjectTeacher';
import { logbookService } from '../../api/logbookService';
import PrincipalHodScopeProvider from '../../components/principal/dept/PrincipalHodScopeProvider';
import FacultyDetailModal from '../../components/principal/FacultyDetailModal';
import TeachersProfilesScreen from '../hod/faculty/TeachersProfilesScreen';
import WorkloadManagementScreen from '../hod/faculty/WorkloadManagementScreen';
import ClassTeacherAssignmentScreen from '../hod/faculty/ClassTeacherAssignmentScreen';
import LeaveManagementScreen from '../hod/LeaveManagementScreen';
import SubstitutionsScreen from '../common/SubstitutionsScreen';
import DigitalLogBookScreen from '../common/DigitalLogBookScreen';
import {
  ActionButton,
  Badge,
  Card,
  ChipBar,
  COLORS,
  EmptyState,
  ErrorBanner,
  LoadingState,
  SearchInput,
  SectionHeader,
  SelectorField,
  useOutletContext,
} from '../../components/ui/NativeUI';

const MODULE_ICONS = {
  PROFILES: require('../../../assets/icons/qa-teachers.png'),
  WORKLOAD: require('../../../assets/icons/qa-reports.png'),
  CLASS_TEACHER: require('../../../assets/icons/qa-students.png'),
  LEAVE: require('../../../assets/icons/qa-leaves.png'),
  SUBSTITUTIONS: require('../../../assets/icons/qa-substitutes.png'),
  HODS: require('../../../assets/icons/tab-approvals.png'),
  LOG_BOOK: require('../../../assets/icons/qa-logbook.png'),
};

const PG_DEPT_CODES = new Set(['MCA', 'MBA', 'MSW', 'MCOM', 'MA']);

function normalizeLevel(val) {
  const s = String(val || '').trim().toUpperCase();
  if (s === 'PG' || s === 'POSTGRADUATE' || s === 'MASTER') return 'PG';
  if (s === 'UG' || s === 'UNDERGRADUATE' || s === 'FYUGP') return 'UG';
  return null;
}

function inferDeptLevel(dept) {
  const explicit = normalizeLevel(dept?.academic_level || dept?.level || dept?.track);
  if (explicit) return explicit;
  const code = String(dept?.code || dept?.department_code || '').trim().toUpperCase();
  if (PG_DEPT_CODES.has(code) || [...PG_DEPT_CODES].some((p) => code.startsWith(p))) {
    return 'PG';
  }
  return 'UG';
}

function ModuleBadgeIcon({ iconSource, tintColor, fallbackEmoji }) {
  const [failed, setFailed] = useState(false);
  if (failed || !iconSource) {
    return <Text style={{ fontSize: 17 }}>{fallbackEmoji}</Text>;
  }
  return (
    <Image
      source={iconSource}
      style={{ width: 20, height: 20, tintColor }}
      resizeMode="contain"
      onError={() => setFailed(true)}
    />
  );
}

export default function PrincipalFacultyManagementScreen({
  academicYear: propAcademicYear,
  onAcademicYearChange: propOnAcademicYearChange,
  levelFilter: propLevelFilter,
  onLevelFilterChange: propOnLevelFilterChange,
}) {
  const outlet = useOutletContext() || {};
  const layoutLevelFilter = propLevelFilter ?? outlet.levelFilter ?? 'ALL';
  const onLayoutLevelChange = propOnLevelFilterChange ?? outlet.onLevelFilterChange;
  const layoutAcademicYear = propAcademicYear ?? outlet.academicYear ?? '2026-27';
  const onLayoutAcademicYearChange = propOnAcademicYearChange ?? outlet.onAcademicYearChange;
  const outletYearsKey = Array.isArray(outlet.academicYearOptions)
    ? outlet.academicYearOptions.join('|')
    : '';
  const outletYearOptions = useMemo(
    () => (outletYearsKey ? outletYearsKey.split('|').filter(Boolean) : []),
    [outletYearsKey]
  );

  const [academicLevel, setAcademicLevel] = useState(() =>
    layoutLevelFilter === 'PG' ? 'PG' : 'UG'
  );
  const [localAcademicYear, setLocalAcademicYear] = useState(layoutAcademicYear);
  const [academicYearOptions, setAcademicYearOptions] = useState(() =>
    Array.from(
      new Set([layoutAcademicYear, ...outletYearOptions, '2026-27', '2025-26', '2024-25'].filter(Boolean))
    )
  );

  const effectiveAcademicYear =
    typeof onLayoutAcademicYearChange === 'function' ? layoutAcademicYear : localAcademicYear;

  const [allDepartments, setAllDepartments] = useState([]);
  const [selectedDeptId, setSelectedDeptId] = useState('ALL');
  const [activeSection, setActiveSection] = useState(null);
  const [loadingFilters, setLoadingFilters] = useState(true);
  const [loadingCounts, setLoadingCounts] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const metricsCacheRef = useRef(new Map());

  const [counts, setCounts] = useState({
    faculty: 0,
    workloadCourses: 0,
    classTeachers: 0,
    leaves: 0,
    substitutions: 0,
    logs: 0,
    hods: 0,
  });
  const [hodDirectory, setHodDirectory] = useState([]);
  const [deptHodsMap, setDeptHodsMap] = useState({});
  const [hodSearch, setHodSearch] = useState('');
  const [detailFaculty, setDetailFaculty] = useState(null);

  const periodsPerDay = academicLevel === 'PG' ? 6 : 5;
  const levelLabel = academicLevel === 'PG' ? 'PG' : 'UG';

  // Keep in-screen level synchronized when PrincipalLayout top pill switches between UG and PG
  useEffect(() => {
    if (layoutLevelFilter === 'UG' || layoutLevelFilter === 'PG') {
      setAcademicLevel((prev) => (prev === layoutLevelFilter ? prev : layoutLevelFilter));
    }
  }, [layoutLevelFilter]);

  useEffect(() => {
    setLocalAcademicYear(layoutAcademicYear);
  }, [layoutAcademicYear]);

  const handleSelectAcademicLevel = (nextLvl) => {
    setAcademicLevel(nextLvl);
    if (typeof onLayoutLevelChange === 'function') {
      onLayoutLevelChange(nextLvl);
    }
  };

  const handleSelectAcademicYear = (nextYr) => {
    const clean = String(nextYr || '').trim();
    if (!clean) return;
    setLocalAcademicYear(clean);
    if (typeof onLayoutAcademicYearChange === 'function') {
      onLayoutAcademicYearChange(clean);
    }
  };

  const loadDepartments = useCallback(async () => {
    try {
      setLoadingFilters(true);
      setError('');
      const [filterRes, yearsRes] = await Promise.allSettled([
        principalService
          .getFacultyFilterOptions({ academic_year: effectiveAcademicYear })
          .catch(() => principalService.getFacultyFilterOptions()),
        hodService.getAcademicYears().catch(() => []),
      ]);

      if (filterRes.status === 'fulfilled' && filterRes.value) {
        setAllDepartments(
          Array.isArray(filterRes.value?.departments) ? filterRes.value.departments : []
        );
      }

      if (yearsRes.status === 'fulfilled' && Array.isArray(yearsRes.value)) {
        const names = yearsRes.value
          .filter((y) => y && !y.is_archived)
          .map((y) => String(y.name || y.academic_year_name || '').trim())
          .filter(Boolean);
        if (names.length > 0) {
          setAcademicYearOptions(
            Array.from(new Set([effectiveAcademicYear, ...names, ...outletYearOptions].filter(Boolean)))
          );
        }
      }
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load departments.');
    } finally {
      setLoadingFilters(false);
    }
  }, [effectiveAcademicYear, outletYearOptions]);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  const deptLevelMap = useMemo(() => {
    const map = new Map();
    allDepartments.forEach((d) => {
      map.set(String(d.id), inferDeptLevel(d));
    });
    return map;
  }, [allDepartments]);

  const departments = useMemo(
    () => allDepartments.filter((d) => inferDeptLevel(d) === academicLevel),
    [allDepartments, academicLevel]
  );

  useEffect(() => {
    setSelectedDeptId('ALL');
    setActiveSection(null);
  }, [academicLevel, effectiveAcademicYear]);

  const selectedDepartmentObj = useMemo(() => {
    if (!selectedDeptId || selectedDeptId === 'ALL') return null;
    return departments.find((d) => String(d.id) === String(selectedDeptId)) || null;
  }, [departments, selectedDeptId]);

  const ctDisabled = Boolean(
    selectedDepartmentObj?.class_teacher_disabled ||
      selectedDepartmentObj?.is_second_language_department
  );

  useEffect(() => {
    if (ctDisabled && activeSection === 'CLASS_TEACHER') {
      setActiveSection(null);
    }
  }, [ctDisabled, activeSection]);

  const loadHubCounts = useCallback(
    async (force = false) => {
      if (loadingFilters) return;
      const cacheKey = `${effectiveAcademicYear}:${academicLevel}:${selectedDepartmentObj?.id || 'ALL'}`;
      if (!force && metricsCacheRef.current.has(cacheKey)) {
        const cached = metricsCacheRef.current.get(cacheKey);
        setCounts(cached.counts);
        setHodDirectory(cached.hodDirectory);
        setDeptHodsMap(cached.deptHodsMap);
        return;
      }

      try {
        setLoadingCounts(true);
        const deptParam = {
          academic_level: academicLevel,
          academic_year: effectiveAcademicYear,
          ...(selectedDepartmentObj?.id ? { department: selectedDepartmentObj.id } : {}),
        };
        const leaveDeptParam = {
          academic_level: academicLevel,
          academic_year: effectiveAcademicYear,
          ...(selectedDepartmentObj?.id ? { department_id: selectedDepartmentObj.id } : {}),
        };
        const subScope = selectedDepartmentObj?.id ? 'HOD' : 'PRINCIPAL';

        const [facRes, ctRes, leaveRes, subRes, logRes, hodRes] = await Promise.allSettled([
          hodService.getFacultyProfiles(deptParam),
          ctDisabled
            ? Promise.resolve([])
            : teacherService.getClassTeacherAssignments({
                view: 'batches',
                archived: 'false',
                ...deptParam,
              }),
          subjectTeacherService.getHodLeaveRequests(leaveDeptParam),
          subjectTeacherService.getSubstitutions({ scope: subScope, ...leaveDeptParam }),
          logbookService.getLogBookEntries({ scope: subScope, ...leaveDeptParam }),
          principalService.getHODs({
            academic_level: academicLevel,
            academic_year: effectiveAcademicYear,
          }),
        ]);

        const rawFacArr =
          facRes.status === 'fulfilled'
            ? Array.isArray(facRes.value)
              ? facRes.value
              : facRes.value?.results || []
            : [];
        const facArr = rawFacArr.filter((f) => {
          const fLevel =
            normalizeLevel(f?.academic_level || f?.level || f?.track) ||
            (f?.department_id ? deptLevelMap.get(String(f.department_id)) : null);
          return !fLevel || fLevel === academicLevel;
        });

        const ctArr =
          ctRes.status === 'fulfilled'
            ? Array.isArray(ctRes.value)
              ? ctRes.value
              : ctRes.value?.results || []
            : [];
        const assignedCt = ctArr.filter((b) =>
          Boolean(b.class_teacher_id || b.faculty_name || b.class_teacher)
        ).length;

        const leavesArr =
          leaveRes.status === 'fulfilled' && Array.isArray(leaveRes.value) ? leaveRes.value : [];

        const subVal = subRes.status === 'fulfilled' ? subRes.value : [];
        const subItems = Array.isArray(subVal?.items)
          ? subVal.items
          : Array.isArray(subVal)
          ? subVal
          : [];

        const logVal = logRes.status === 'fulfilled' ? logRes.value : [];
        const logItems = Array.isArray(logVal?.entries)
          ? logVal.entries
          : Array.isArray(logVal?.results)
          ? logVal.results
          : Array.isArray(logVal)
          ? logVal
          : [];

        const totalCoursesCount = facArr.reduce(
          (acc, f) =>
            acc + Number(f.assigned_subjects_count ?? (f.assigned_subjects?.length || 0)),
          0
        );

        const hodVal = hodRes.status === 'fulfilled' ? hodRes.value : {};
        const hodDepts = Array.isArray(hodVal?.departments) ? hodVal.departments : [];
        const mapByDept = {};
        hodDepts.forEach((hd) => {
          if (hd?.department_id !== undefined && hd?.department_id !== null) {
            if (inferDeptLevel(hd) === academicLevel) {
              mapByDept[String(hd.department_id)] = hd.hod || null;
            }
          }
        });

        const rawDirList = Array.isArray(hodVal?.hod_directory)
          ? hodVal.hod_directory
          : hodDepts
              .filter((d) => d.hod && inferDeptLevel(d) === academicLevel)
              .map((d) => ({
                ...d.hod,
                academic_level: academicLevel,
                department_id: d.department_id,
                department_name: d.department_name,
                department_code: d.department_code,
              }));

        const dirList = rawDirList.filter((h) => {
          const hLevel =
            normalizeLevel(h?.academic_level || h?.level || h?.track) ||
            (h?.department_id ? deptLevelMap.get(String(h.department_id)) : null);
          return !hLevel || hLevel === academicLevel;
        });

        const scopedHodCount = selectedDepartmentObj?.id
          ? dirList.filter(
              (h) =>
                String(h.department_id) === String(selectedDepartmentObj.id) ||
                (Array.isArray(h.assigned_departments) &&
                  h.assigned_departments.some(
                    (ad) => String(ad.department_id) === String(selectedDepartmentObj.id)
                  ))
            ).length
          : dirList.length;

        const nextCounts = {
          faculty: facArr.length,
          workloadCourses: totalCoursesCount,
          classTeachers: assignedCt,
          leaves: leavesArr.length,
          substitutions: subItems.length,
          logs: logItems.length,
          hods: scopedHodCount,
        };

        metricsCacheRef.current.set(cacheKey, {
          counts: nextCounts,
          hodDirectory: dirList,
          deptHodsMap: mapByDept,
        });
        setCounts(nextCounts);
        setHodDirectory(dirList);
        setDeptHodsMap(mapByDept);
      } finally {
        setLoadingCounts(false);
      }
    },
    [loadingFilters, effectiveAcademicYear, academicLevel, selectedDepartmentObj, ctDisabled, deptLevelMap]
  );

  useEffect(() => {
    loadHubCounts(false);
  }, [loadHubCounts]);

  const handleDeleteHod = (hod) => {
    Alert.alert(
      'Delete HOD Account',
      `Remove HOD '${hod.full_name || hod.username}'${
        hod.department_name ? ` from ${hod.department_name}` : ''
      }?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete HOD',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await principalService.deleteHOD(hod.id, hod.department_id);
              metricsCacheRef.current.clear();
              setToast(res?.message || 'HOD removed cleanly.');
              await loadHubCounts(true);
            } catch (err) {
              setError(err?.response?.data?.detail || 'Failed to delete HOD.');
            }
          },
        },
      ]
    );
  };

  const selectedDeptAssignedHod = selectedDepartmentObj
    ? deptHodsMap[String(selectedDepartmentObj.id)] || null
    : null;

  const filteredHodRows = useMemo(() => {
    const q = hodSearch.trim().toLowerCase();
    return hodDirectory.filter((h) => {
      if (selectedDeptId !== 'ALL') {
        const matchesPrimary = String(h.department_id || '') === String(selectedDeptId);
        const matchesAny =
          Array.isArray(h.assigned_departments) &&
          h.assigned_departments.some(
            (ad) => String(ad.department_id) === String(selectedDeptId)
          );
        if (!matchesPrimary && !matchesAny) return false;
      }
      if (!q) return true;
      return `${h.full_name || ''} ${h.username || ''} ${h.email || ''} ${h.phone_number || ''} ${h.department_name || ''} ${h.department_code || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [hodDirectory, selectedDeptId, hodSearch]);

  const filterContext = useMemo(
    () => ({
      academic_level: academicLevel,
      academic_year: effectiveAcademicYear,
      ...(selectedDepartmentObj?.id ? { department_id: selectedDepartmentObj.id } : {}),
    }),
    [academicLevel, effectiveAcademicYear, selectedDepartmentObj?.id]
  );

  const scopeDept = selectedDepartmentObj
    ? { ...selectedDepartmentObj, academic_level: academicLevel }
    : {
        department_id: null,
        department_name: `All ${levelLabel} Departments`,
        department_code: levelLabel,
        academic_level: academicLevel,
      };

  const sectionTabs = useMemo(
    () => [
      { value: 'PROFILES', label: 'Faculty Profile' },
      { value: 'WORKLOAD', label: 'Workload' },
      ...(!ctDisabled ? [{ value: 'CLASS_TEACHER', label: 'Class Teachers' }] : []),
      { value: 'LEAVE', label: 'Leaves' },
      { value: 'SUBSTITUTIONS', label: 'Substitutions' },
      { value: 'HODS', label: `${levelLabel} HODs` },
      { value: 'LOG_BOOK', label: 'Log Book' },
    ],
    [ctDisabled, levelLabel]
  );

  const moduleCards = useMemo(
    () => [
      {
        key: 'PROFILES',
        title: 'Faculty Profile',
        subtitle: `Qualifications, specialization & contacts across ${departments.length} ${levelLabel} depts.`,
        badge: loadingCounts ? '...' : `${counts.faculty} ${levelLabel} Faculty`,
        fallbackEmoji: '👥',
        iconBg: '#ECFDF5',
        iconBorder: '#A7F3D0',
        iconTint: '#085447',
        badgeTone: 'emerald',
        disabled: false,
      },
      {
        key: 'WORKLOAD',
        title: 'Workload & Hours',
        subtitle: `Weekly ${periodsPerDay}-period allocation, teaching hours & paper load.`,
        badge: loadingCounts ? '...' : `${counts.workloadCourses} Weekly Papers`,
        fallbackEmoji: '📊',
        iconBg: '#F0F9FF',
        iconBorder: '#BAE6FD',
        iconTint: '#0369A1',
        badgeTone: 'sky',
        disabled: false,
      },
      {
        key: 'CLASS_TEACHER',
        title: 'Class Teachers',
        subtitle: ctDisabled
          ? 'Not applicable for Second Language departments.'
          : `Batch Class Teacher advisors across active ${levelLabel} cohorts.`,
        badge: ctDisabled
          ? 'N/A'
          : loadingCounts
          ? '...'
          : `${counts.classTeachers} Class Teachers`,
        fallbackEmoji: '🎓',
        iconBg: '#EEF2FF',
        iconBorder: '#C7D2FE',
        iconTint: '#4338CA',
        badgeTone: ctDisabled ? 'slate' : 'sky',
        disabled: ctDisabled,
      },
      {
        key: 'LEAVE',
        title: 'Leave Management',
        subtitle: 'Track faculty leave requests, approvals & upcoming absences.',
        badge: loadingCounts ? '...' : `${counts.leaves} Leave Records`,
        fallbackEmoji: '📅',
        iconBg: '#FFFBEB',
        iconBorder: '#FDE68A',
        iconTint: '#B45309',
        badgeTone: 'amber',
        disabled: false,
      },
      {
        key: 'SUBSTITUTIONS',
        title: 'Substitutions',
        subtitle: 'Period-wise faculty substitution duty arrangements & status.',
        badge: loadingCounts ? '...' : `${counts.substitutions} Coverages`,
        fallbackEmoji: '🔄',
        iconBg: '#F5F3FF',
        iconBorder: '#DDD6FE',
        iconTint: '#6D28D9',
        badgeTone: 'slate',
        disabled: false,
      },
      {
        key: 'HODS',
        title: 'HODs Management',
        subtitle: `Monitor approved ${levelLabel} department heads, assignments & status.`,
        badge: loadingCounts ? '...' : `${counts.hods} ${levelLabel} HODs`,
        fallbackEmoji: '🛡️',
        iconBg: '#ECFDF5',
        iconBorder: '#A7F3D0',
        iconTint: '#065F46',
        badgeTone: 'emerald',
        disabled: false,
      },
      {
        key: 'LOG_BOOK',
        title: 'Digital Log Book',
        subtitle: 'Syllabus coverage, daily lecture topics & session logs.',
        badge: loadingCounts ? '...' : `${counts.logs} Log Entries`,
        fallbackEmoji: '📖',
        iconBg: '#ECFEFF',
        iconBorder: '#A5F3FC',
        iconTint: '#0E7490',
        badgeTone: 'sky',
        disabled: false,
      },
    ],
    [counts, loadingCounts, ctDisabled, departments.length, levelLabel, periodsPerDay]
  );

  if (activeSection) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
        <View style={styles.drillHeader}>
          <View style={styles.rowBetween}>
            <ActionButton
              title="← Back to Faculty Cards"
              variant="secondary"
              onPress={() => setActiveSection(null)}
            />
            <Badge
              label={`${selectedDepartmentObj ? selectedDepartmentObj.code : `All ${levelLabel}`} · ${effectiveAcademicYear}`}
              tone="emerald"
            />
          </View>
          <View style={{ marginTop: 8 }}>
            <ChipBar options={sectionTabs} value={activeSection} onChange={setActiveSection} />
          </View>
        </View>

        <PrincipalHodScopeProvider department={scopeDept} readOnly>
          {activeSection === 'PROFILES' ? (
            <TeachersProfilesScreen
              academicLevel={academicLevel}
              departmentId={selectedDepartmentObj?.id}
              filterContext={filterContext}
              readOnly
              isPrincipalView
            />
          ) : null}

          {activeSection === 'WORKLOAD' ? (
            <WorkloadManagementScreen
              academicLevel={academicLevel}
              departmentId={selectedDepartmentObj?.id}
              readOnly
            />
          ) : null}

          {activeSection === 'CLASS_TEACHER' && !ctDisabled ? (
            <ClassTeacherAssignmentScreen
              academicLevel={academicLevel}
              departmentId={selectedDepartmentObj?.id}
              readOnly
            />
          ) : null}

          {activeSection === 'LEAVE' ? (
            <LeaveManagementScreen
              academicLevel={academicLevel}
              departmentId={selectedDepartmentObj?.id}
              readOnly
              isPrincipalView
            />
          ) : null}

          {activeSection === 'SUBSTITUTIONS' ? (
            <SubstitutionsScreen
              scope={selectedDepartmentObj?.id ? 'HOD' : 'PRINCIPAL'}
              academicLevel={academicLevel}
              departmentId={selectedDepartmentObj?.id}
            />
          ) : null}

          {activeSection === 'LOG_BOOK' ? (
            <DigitalLogBookScreen
              role={selectedDepartmentObj?.id ? 'HOD' : 'PRINCIPAL'}
              scope={selectedDepartmentObj?.id ? 'HOD' : 'PRINCIPAL'}
              departmentId={selectedDepartmentObj?.id}
              academicLevel={academicLevel}
              readOnly
            />
          ) : null}

          {activeSection === 'HODS' ? (
            <ScrollView
              style={{ flex: 1, backgroundColor: COLORS.bg }}
              contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
              refreshControl={
                <RefreshControl refreshing={loadingCounts} onRefresh={() => loadHubCounts(true)} />
              }
            >
              <SectionHeader
                eyebrow={`${levelLabel} HOD DIRECTORY`}
                title={`${levelLabel} HODs Management (${filteredHodRows.length})`}
                subtitle="Tap any HOD card to open full dossier or manage assignment"
              />
              <SearchInput
                value={hodSearch}
                onChangeText={setHodSearch}
                placeholder={`Search ${levelLabel} HOD name, email, dept...`}
              />
              <View style={{ marginTop: 10 }}>
                {filteredHodRows.length === 0 ? (
                  <EmptyState title={`No Approved ${levelLabel} HODs Found`} />
                ) : (
                  filteredHodRows.map((h) => (
                    <TouchableOpacity
                      key={`${h.id}-${h.department_id}`}
                      activeOpacity={0.85}
                      onPress={() => setDetailFaculty(h)}
                    >
                      <Card>
                        <View style={styles.rowBetween}>
                          <View style={{ flex: 1, marginRight: 8 }}>
                            <Text style={styles.hodName}>{h.full_name || h.username}</Text>
                            <Text style={styles.hodSub}>
                              {h.department_code ? `${h.department_code} · ` : ''}
                              {h.department_name || 'Department Unassigned'}
                            </Text>
                            <Text style={styles.hodSub}>
                              {[h.email, h.phone_number].filter(Boolean).join(' · ') || '—'}
                            </Text>
                            <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                              <Badge label={h.account_status || 'ACTIVE'} tone="emerald" />
                              <Badge label="Tap for Dossier →" tone="sky" />
                            </View>
                          </View>
                          <ActionButton
                            title="Delete HOD"
                            variant="danger"
                            onPress={() => handleDeleteHod(h)}
                          />
                        </View>
                      </Card>
                    </TouchableOpacity>
                  ))
                )}
              </View>
            </ScrollView>
          ) : null}
        </PrincipalHodScopeProvider>

        <FacultyDetailModal
          visible={Boolean(detailFaculty)}
          faculty={detailFaculty}
          academicLevel={academicLevel}
          departmentId={selectedDepartmentObj?.id || detailFaculty?.department_id}
          onClose={() => setDetailFaculty(null)}
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={
        <RefreshControl refreshing={loadingCounts} onRefresh={() => loadHubCounts(true)} />
      }
    >
      {/* Top CHMM Connect Faculty Management Card */}
      <Card style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <Text style={styles.heroEyebrow}>INSTITUTIONAL ADMINISTRATION</Text>
          <Badge label="PRINCIPAL VIEW-ONLY" tone="slate" />
        </View>
        <Text style={styles.heroTitle}>Faculty Management</Text>

        {/* UG (FYUGP) / PG (Postgraduate) Segmented Pills */}
        <View style={styles.segmentedWrap}>
          {[
            { id: 'UG', label: 'UG (FYUGP)' },
            { id: 'PG', label: 'PG (Postgraduate)' },
          ].map((tab) => {
            const active = academicLevel === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                activeOpacity={0.8}
                onPress={() => handleSelectAcademicLevel(tab.id)}
                style={[styles.segmentedPill, active && styles.segmentedPillActive]}
              >
                <Text
                  style={[styles.segmentedText, active && styles.segmentedTextActive]}
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Academic Year Selector & Refresh Row */}
        <View style={styles.controlsRow}>
          <View style={{ flex: 1 }}>
            <SelectorField
              label="Academic Year"
              value={effectiveAcademicYear}
              options={academicYearOptions.map((y) => ({
                value: String(y),
                label: `Academic Year ${y}`,
              }))}
              onSelect={handleSelectAcademicYear}
              style={{ marginBottom: 0 }}
            />
          </View>
          <View style={{ paddingTop: 18 }}>
            <ActionButton
              title="Refresh"
              variant="outline"
              loading={loadingFilters || loadingCounts}
              onPress={() => {
                metricsCacheRef.current.clear();
                loadDepartments();
                loadHubCounts(true);
              }}
            />
          </View>
        </View>

        {/* Dynamic Level Summary Strip */}
        <View style={styles.levelStrip}>
          <Text style={styles.levelStripText}>
            {academicLevel === 'PG'
              ? `Postgraduate Faculty Management · 6 Periods/Day · ${counts.faculty} Active PG Faculty across ${departments.length} PG departments`
              : `Undergraduate Faculty Management · 5 Periods/Day · ${counts.faculty} Active UG Faculty across ${departments.length} UG departments`}
          </Text>
        </View>
      </Card>

      {/* Department Selector + Summary Pill Strip */}
      <Card style={styles.filterCard}>
        <SelectorField
          label={`${levelLabel} Department Scope`}
          value={selectedDeptId}
          disabled={loadingFilters}
          options={[
            { value: 'ALL', label: `All ${levelLabel} Departments (${departments.length})` },
            ...departments.map((d) => ({ value: String(d.id), label: `${d.name} (${d.code})` })),
          ]}
          onSelect={setSelectedDeptId}
        />

        <View style={styles.pillStrip}>
          <View style={styles.summaryPill}>
            <Text style={styles.summaryPillText} numberOfLines={1}>
              {selectedDepartmentObj
                ? `${selectedDepartmentObj.name} (${selectedDepartmentObj.code})`
                : `All ${levelLabel} Departments (${departments.length})`}
            </Text>
          </View>
          <View style={[styles.summaryPill, styles.summaryPillTeal]}>
            <Text style={[styles.summaryPillText, styles.summaryPillTealText]} numberOfLines={1}>
              {loadingCounts ? '—' : counts.faculty} Active Faculty
            </Text>
          </View>
          <View style={[styles.summaryPill, styles.summaryPillTeal]}>
            <Text style={[styles.summaryPillText, styles.summaryPillTealText]} numberOfLines={1}>
              {loadingCounts ? '—' : counts.hods} {levelLabel} HODs
            </Text>
          </View>
        </View>
      </Card>

      {/* Scoped Department Assigned HOD Banner */}
      {selectedDepartmentObj ? (
        <Card style={{ borderColor: COLORS.emeraldBorder }}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.hodEyebrow}>
                ASSIGNED {levelLabel} HOD · {selectedDepartmentObj.code}
              </Text>
              {selectedDeptAssignedHod ? (
                <>
                  <Text style={styles.hodName}>
                    {selectedDeptAssignedHod.full_name || selectedDeptAssignedHod.username}
                  </Text>
                  {selectedDeptAssignedHod.email ? (
                    <Text style={styles.hodSub}>{selectedDeptAssignedHod.email}</Text>
                  ) : null}
                </>
              ) : (
                <Text style={styles.hodUnassigned}>HOD Not Assigned</Text>
              )}
            </View>
            {selectedDeptAssignedHod ? (
              <ActionButton
                title="Delete HOD"
                variant="danger"
                onPress={() =>
                  handleDeleteHod({
                    ...selectedDeptAssignedHod,
                    department_id: selectedDepartmentObj.id,
                    department_name: selectedDepartmentObj.name,
                  })
                }
              />
            ) : null}
          </View>
        </Card>
      ) : null}

      {toast ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{toast}</Text>
        </Card>
      ) : null}
      {error ? <ErrorBanner message={error} onRetry={loadDepartments} /> : null}

      {/* 2-Column Faculty Module Cards */}
      {loadingFilters ? (
        <LoadingState message={`Loading ${levelLabel} faculty modules...`} />
      ) : (
        <View style={styles.modulesGrid}>
          {moduleCards.map((card) => (
            <TouchableOpacity
              key={card.key}
              activeOpacity={card.disabled ? 1 : 0.82}
              disabled={card.disabled}
              style={[styles.moduleCard, card.disabled && styles.moduleCardDisabled]}
              onPress={() => !card.disabled && setActiveSection(card.key)}
            >
              <View style={styles.moduleTopRow}>
                <View
                  style={[
                    styles.moduleIconBox,
                    { backgroundColor: card.iconBg, borderColor: card.iconBorder },
                  ]}
                >
                  <ModuleBadgeIcon
                    iconSource={MODULE_ICONS[card.key]}
                    tintColor={card.iconTint}
                    fallbackEmoji={card.fallbackEmoji}
                  />
                </View>
                <Badge label={card.badge} tone={card.badgeTone} style={{ maxWidth: '68%' }} />
              </View>

              <View style={styles.moduleBody}>
                <Text style={styles.moduleTitle} numberOfLines={2}>
                  {card.title}
                </Text>
                <Text style={styles.moduleSub} numberOfLines={3}>
                  {card.subtitle}
                </Text>
              </View>

              <View style={styles.moduleFooter}>
                <Text style={styles.moduleScope}>
                  {`${levelLabel} · ${periodsPerDay} Periods ↗`}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderColor: COLORS.emeraldBorder,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.primary,
    letterSpacing: 0.9,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.text,
    marginTop: 4,
  },
  segmentedWrap: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    gap: 4,
    marginTop: 12,
  },
  segmentedPill: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedPillActive: {
    backgroundColor: COLORS.primary,
  },
  segmentedText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  segmentedTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 12,
  },
  levelStrip: {
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.emeraldBg,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
  },
  levelStripText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.emeraldText,
    lineHeight: 16,
  },
  filterCard: {
    paddingBottom: 12,
  },
  pillStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  summaryPill: {
    backgroundColor: COLORS.slateBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  summaryPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.text,
  },
  summaryPillTeal: {
    backgroundColor: COLORS.emeraldBg,
    borderColor: COLORS.emeraldBorder,
  },
  summaryPillTealText: {
    color: COLORS.primary,
  },
  modulesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  moduleCard: {
    width: '48.2%',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
    minHeight: 166,
    justifyContent: 'space-between',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  moduleCardDisabled: {
    backgroundColor: '#f8fafc',
    opacity: 0.65,
  },
  moduleTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  moduleIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moduleBody: {
    marginTop: 10,
    flex: 1,
  },
  moduleTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.text,
  },
  moduleSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 4,
    lineHeight: 15,
  },
  moduleFooter: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    alignItems: 'flex-end',
  },
  moduleScope: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.primary,
  },
  drillHeader: {
    padding: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hodEyebrow: { fontSize: 10, fontWeight: '800', color: COLORS.primary },
  hodName: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginTop: 2 },
  hodSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  hodUnassigned: { fontSize: 12, fontWeight: '700', color: COLORS.amberText, marginTop: 2 },
});
