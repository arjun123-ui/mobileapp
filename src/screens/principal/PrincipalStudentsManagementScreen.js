import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { principalService } from '../../api/principalService';
import { hodService } from '../../api/hodService';
import PrincipalHodScopeProvider from '../../components/principal/dept/PrincipalHodScopeProvider';
import StudentDetailModal from '../../components/principal/StudentDetailModal';
import HodStudentAttendanceScreen from '../hod/students/HodStudentAttendanceScreen';
import HodStudentCourseRegistrationScreen from '../hod/students/HodStudentCourseRegistrationScreen';
import HodStudentProfileScreen from '../hod/students/HodStudentProfileScreen';
import HodStudentResultsScreen from '../hod/students/HodStudentResultsScreen';
import HodStudentInternalsScreen from '../hod/students/HodStudentInternalsScreen';
import HodStudentNotesScreen from '../hod/students/HodStudentNotesScreen';
import TeacherFineScreen from '../class_teacher/TeacherFineScreen';
import HodStudentDisciplinaryScreen from '../hod/students/HodStudentDisciplinaryScreen';
import ProgressReportExplorerScreen from '../common/ProgressReportExplorerScreen';
import InterDepartmentStudentsExplorerScreen from '../common/InterDepartmentStudentsExplorerScreen';
import { isMbaPgContext } from '../../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../../pages/pg/shared/isMcaPgScope';
import MbaProgressReportScreen from '../pg/mba/MbaProgressReportScreen';
import McaProgressReportScreen from '../pg/mca/McaProgressReportScreen';
import { buildClassParams, matchClassByFilterContext } from '../../utils/studentFilterHelpers';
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
} from '../../components/ui/NativeUI';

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
  if (['MCA', 'MBA', 'MSW', 'MCOM', 'MA'].some((p) => code === p || code.startsWith(p))) {
    return 'PG';
  }
  return 'UG';
}

const STUDENT_MODULE_CARDS = [
  { key: 'attendance', title: 'Attendance', sub: 'Daily & subject-wise logs', levels: ['UG', 'PG'] },
  { key: 'profile', title: 'Student Profile', sub: 'Personal, parent & dossier', levels: ['UG', 'PG'] },
  { key: 'results', title: 'Results', sub: 'SGPA & published grades', levels: ['UG', 'PG'] },
  { key: 'course-registration', title: 'Course Reg', sub: 'Opted packages & subjects', levels: ['UG', 'PG'] },
  { key: 'internals', title: 'Internal Marks', sub: 'CA / CCA class performance', levels: ['UG', 'PG'] },
  { key: 'progress-report', title: 'Progress Report', sub: 'Full semester academic report', levels: ['UG', 'PG'] },
  { key: 'notes', title: 'Notes & Materials', sub: 'Department study materials', levels: ['UG', 'PG'] },
  { key: 'fine', title: 'Fine Records', sub: 'Dues & payment status', levels: ['UG', 'PG'] },
  { key: 'disciplinary', title: 'Disciplinary', sub: 'Conduct & action history', levels: ['UG', 'PG'] },
  { key: 'external-inter-dept', title: 'External / Inter-Dept', sub: 'Minor / MDC incoming & outgoing', levels: ['UG'] },
];

export default function PrincipalStudentsManagementScreen({ academicYear = '2026-27' }) {
  const [academicLevel, setAcademicLevel] = useState('UG');
  const [allDepartments, setAllDepartments] = useState([]);
  const [years, setYears] = useState([]);
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [selectedYearKey, setSelectedYearKey] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');
  const [activeModule, setActiveModule] = useState(null);

  const [loading, setLoading] = useState(true);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [cohortStudents, setCohortStudents] = useState([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [detailStudent, setDetailStudent] = useState(null);
  const [error, setError] = useState('');
  const reqRef = useRef(0);

  const visibleModuleCards = useMemo(
    () => STUDENT_MODULE_CARDS.filter((card) => card.levels.includes(academicLevel)),
    [academicLevel]
  );

  const departments = useMemo(
    () => allDepartments.filter((d) => inferDeptLevel(d) === academicLevel),
    [allDepartments, academicLevel]
  );

  const applyYearAndSemesterSelection = useCallback((yearsList) => {
    setYears(yearsList);
    if (!Array.isArray(yearsList) || yearsList.length === 0) {
      setSelectedYearKey('');
      setSelectedSemester('');
      return;
    }
    const firstY = yearsList.find((y) => y.is_current) || yearsList[0];
    setSelectedYearKey(String(firstY.key));
    const sems = Array.isArray(firstY.semesters) ? firstY.semesters : [];
    const curSem = sems.find((s) => typeof s === 'object' && s.is_current) || sems[0];
    const semVal = curSem
      ? typeof curSem === 'object'
        ? curSem.semester_number ?? curSem.value ?? curSem.id
        : curSem
      : 1;
    setSelectedSemester(String(semVal));
  }, []);

  const loadForDept = useCallback(
    async (deptId = '', level = academicLevel) => {
      const id = ++reqRef.current;
      try {
        setLoading(true);
        setError('');
        const res = await principalService.getFacultyFilterOptions({
          academic_year: academicYear,
          academic_level: level,
          ...(deptId ? { department_id: deptId } : {}),
        });
        if (id !== reqRef.current) return;
        const depts = Array.isArray(res?.departments) ? res.departments : [];
        if (depts.length > 0) setAllDepartments(depts);
        const scopedDepts = depts.filter((d) => inferDeptLevel(d) === level);
        const chosenDeptId =
          deptId && scopedDepts.some((d) => String(d.id) === String(deptId))
            ? String(deptId)
            : scopedDepts[0]?.id
            ? String(scopedDepts[0].id)
            : '';
        setSelectedDeptId(chosenDeptId);

        const yList = Array.isArray(res?.years) ? res.years : [];
        applyYearAndSemesterSelection(yList);
      } catch (err) {
        if (id === reqRef.current) {
          setError(err?.response?.data?.detail || 'Failed to load student filter options.');
        }
      } finally {
        if (id === reqRef.current) setLoading(false);
      }
    },
    [academicYear, academicLevel, applyYearAndSemesterSelection]
  );

  useEffect(() => {
    setActiveModule(null);
    loadForDept('', academicLevel);
  }, [academicLevel]);

  const activeDept = useMemo(
    () => departments.find((d) => String(d.id) === String(selectedDeptId)) || null,
    [departments, selectedDeptId]
  );

  const activeYearObj = useMemo(
    () => years.find((y) => String(y.key) === String(selectedYearKey)) || null,
    [years, selectedYearKey]
  );

  const availableSemesters = useMemo(() => {
    const raw = Array.isArray(activeYearObj?.semesters) ? activeYearObj.semesters : [];
    return raw.map((s) =>
      typeof s === 'object'
        ? {
            semester_number: String(s.semester_number ?? s.value ?? s.id),
            label: `Sem ${s.semester_number ?? s.value ?? s.id}${s.is_current ? ' · Current' : ''}`,
            is_current: Boolean(s.is_current),
          }
        : { semester_number: String(s), label: `Sem ${s}`, is_current: false }
    );
  }, [activeYearObj]);

  const selectedSemesterObj = useMemo(
    () => availableSemesters.find((s) => String(s.semester_number) === String(selectedSemester)) || null,
    [availableSemesters, selectedSemester]
  );

  const handleYearSelect = (nextKey) => {
    setSelectedYearKey(String(nextKey));
    const yr = years.find((y) => String(y.key) === String(nextKey));
    const sems = Array.isArray(yr?.semesters) ? yr.semesters : [];
    if (sems.length > 0) {
      const curSem = sems.find((s) => typeof s === 'object' && s.is_current) || sems[0];
      const semVal =
        typeof curSem === 'object'
          ? curSem.semester_number ?? curSem.value ?? curSem.id
          : curSem;
      setSelectedSemester(String(semVal));
    } else {
      setSelectedSemester('');
    }
  };

  const studentFilterContext = useMemo(
    () => ({
      academic_level: academicLevel,
      academic_year: academicYear,
      department_id: selectedDeptId || '',
      department_code: activeDept?.code || '',
      department_name: activeDept?.name || '',
      academic_year_id: activeYearObj?.academic_year_id || '',
      academic_year_name: activeYearObj?.academic_year_name || '',
      year_number: activeYearObj?.year_number || '',
      year_label: activeYearObj?.label || '',
      is_current_year: Boolean(activeYearObj?.is_current),
      semester: selectedSemester || '',
      semester_label: selectedSemesterObj?.label || (selectedSemester ? `Sem ${selectedSemester}` : ''),
      is_current_semester: Boolean(selectedSemesterObj?.is_current),
    }),
    [
      academicLevel,
      academicYear,
      selectedDeptId,
      activeDept,
      activeYearObj,
      selectedSemester,
      selectedSemesterObj,
    ]
  );

  // Load quick class roster preview so Principal can tap any student straight into StudentDetailModal
  const loadCohortStudents = useCallback(async () => {
    if (!selectedDeptId) {
      setCohortStudents([]);
      return;
    }
    try {
      setRosterLoading(true);
      const clsList = await hodService
        .getClasses(buildClassParams(academicLevel, studentFilterContext))
        .catch(() => []);
      const matched = matchClassByFilterContext(
        Array.isArray(clsList) ? clsList : [],
        studentFilterContext
      );
      if (!matched?.id) {
        setCohortStudents([]);
        return;
      }
      const studs = await hodService
        .getStudentsByClass(
          matched.id,
          selectedSemester ? { semester: selectedSemester } : {}
        )
        .catch(() => []);
      setCohortStudents(Array.isArray(studs) ? studs : []);
    } catch {
      setCohortStudents([]);
    } finally {
      setRosterLoading(false);
    }
  }, [selectedDeptId, academicLevel, studentFilterContext, selectedSemester]);

  useEffect(() => {
    if (!loading && !activeModule) {
      loadCohortStudents();
    }
  }, [loading, activeModule, loadCohortStudents]);

  const filteredCohortStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return cohortStudents;
    return cohortStudents.filter((s) =>
      `${s.full_name || s.name || ''} ${s.roll_number || ''} ${s.register_number || ''} ${s.admission_number || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [cohortStudents, studentSearch]);

  const isMbaPg = activeDept && isMbaPgContext({ contextData: activeDept });
  const isMcaPg = activeDept && isMcaPgContext({ contextData: activeDept });

  const scopeDept = activeDept || {
    department_id: selectedDeptId,
    academic_level: academicLevel,
  };

  if (activeModule) {
    const commonProps = {
      departmentId: selectedDeptId,
      academicYear,
      yearNumber: activeYearObj?.year_number,
      semester: selectedSemester,
      academicLevel,
      filterContext: studentFilterContext,
      readOnly: true,
      isPrincipalReadOnly: true,
    };

    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
        <View style={styles.drillHeader}>
          <View style={styles.rowBetween}>
            <ActionButton
              title="← All Student Modules"
              variant="secondary"
              onPress={() => setActiveModule(null)}
            />
            <Badge
              label={`${activeDept?.code || academicLevel}${selectedSemester ? ` · Sem ${selectedSemester}` : ''}`}
              tone="emerald"
            />
          </View>
          <View style={{ marginTop: 8 }}>
            <ChipBar
              options={visibleModuleCards.map((c) => ({ value: c.key, label: c.title }))}
              value={activeModule}
              onChange={setActiveModule}
            />
          </View>
        </View>

        <PrincipalHodScopeProvider department={scopeDept} readOnly>
          {activeModule === 'attendance' ? <HodStudentAttendanceScreen {...commonProps} /> : null}
          {activeModule === 'profile' ? <HodStudentProfileScreen {...commonProps} /> : null}
          {activeModule === 'results' ? <HodStudentResultsScreen {...commonProps} /> : null}
          {activeModule === 'course-registration' ? (
            <HodStudentCourseRegistrationScreen {...commonProps} />
          ) : null}
          {activeModule === 'internals' ? <HodStudentInternalsScreen {...commonProps} /> : null}
          {activeModule === 'notes' ? <HodStudentNotesScreen {...commonProps} /> : null}
          {activeModule === 'fine' ? <TeacherFineScreen {...commonProps} /> : null}
          {activeModule === 'disciplinary' ? <HodStudentDisciplinaryScreen {...commonProps} /> : null}
          {activeModule === 'external-inter-dept' ? (
            <InterDepartmentStudentsExplorerScreen
              departmentId={selectedDeptId}
              academicYear={activeYearObj?.academic_year_name || academicYear}
              semester={selectedSemester}
            />
          ) : null}
          {activeModule === 'progress-report' ? (
            isMbaPg ? (
              <MbaProgressReportScreen {...commonProps} />
            ) : isMcaPg ? (
              <McaProgressReportScreen {...commonProps} />
            ) : (
              <ProgressReportExplorerScreen
                role="PRINCIPAL"
                academicLevel={academicLevel}
                externalDepartmentId={selectedDeptId}
                onBack={() => setActiveModule(null)}
              />
            )
          ) : null}
        </PrincipalHodScopeProvider>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={
        <RefreshControl
          refreshing={loading}
          onRefresh={() => loadForDept(selectedDeptId, academicLevel)}
        />
      }
    >
      <SectionHeader
        eyebrow="STUDENTS GOVERNANCE · PRINCIPAL VIEW-ONLY"
        title="Students Management"
        subtitle={[
          activeDept ? `${activeDept.name} (${activeDept.code})` : `${academicLevel} Departments`,
          activeYearObj?.label,
          selectedSemester ? `Sem ${selectedSemester}` : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      />

      <ChipBar
        options={[
          { value: 'UG', label: 'UG (FYUGP)' },
          { value: 'PG', label: 'PG (Postgraduate)' },
        ]}
        value={academicLevel}
        onChange={setAcademicLevel}
      />

      <View style={{ marginTop: 10 }}>
        <SelectorField
          label={`${academicLevel} Department`}
          value={selectedDeptId}
          options={departments.map((d) => ({ value: String(d.id), label: `${d.name} (${d.code})` }))}
          onSelect={(val) => {
            setSelectedDeptId(val);
            loadForDept(val, academicLevel);
          }}
        />
      </View>

      {years.length > 0 ? (
        <View style={styles.chipSection}>
          <Text style={styles.chipLabel}>YEAR / BATCH</Text>
          <ChipBar
            options={years.map((y) => ({
              value: String(y.key),
              label: y.short_label || y.label || `Year ${y.year_number}`,
            }))}
            value={selectedYearKey}
            onChange={handleYearSelect}
          />
        </View>
      ) : null}

      {availableSemesters.length > 0 ? (
        <View style={styles.chipSection}>
          <Text style={styles.chipLabel}>SEMESTER</Text>
          <ChipBar
            options={availableSemesters.map((s) => ({
              value: s.semester_number,
              label: s.label,
            }))}
            value={selectedSemester}
            onChange={setSelectedSemester}
          />
        </View>
      ) : null}

      {error ? (
        <ErrorBanner
          message={error}
          onRetry={() => loadForDept(selectedDeptId, academicLevel)}
        />
      ) : null}

      {loading ? (
        <LoadingState message="Loading student modules..." />
      ) : (
        <>
          <Text style={styles.sectionSubHeader}>Student Modules</Text>
          <View style={styles.grid}>
            {visibleModuleCards.map((card) => (
              <TouchableOpacity
                key={card.key}
                activeOpacity={0.8}
                style={styles.modCard}
                onPress={() => setActiveModule(card.key)}
              >
                <Badge
                  label={`${activeDept?.code || academicLevel} · S${selectedSemester || '—'}`}
                  tone="emerald"
                />
                <Text style={styles.modTitle}>{card.title}</Text>
                <Text style={styles.modSub} numberOfLines={2}>
                  {card.sub}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ marginTop: 18 }}>
            <Text style={styles.sectionSubHeader}>
              Cohort Students ({filteredCohortStudents.length}) · Tap student for full dossier
            </Text>
            <SearchInput
              value={studentSearch}
              onChangeText={setStudentSearch}
              placeholder="Search student name, roll or reg no..."
            />

            <View style={{ marginTop: 10 }}>
              {rosterLoading ? (
                <LoadingState message="Loading class students..." />
              ) : filteredCohortStudents.length === 0 ? (
                <EmptyState
                  title="No students loaded for this filter"
                  subtitle="Select another Year / Semester or open the Student Profile module card above."
                />
              ) : (
                filteredCohortStudents.slice(0, 40).map((stu, idx) => (
                  <TouchableOpacity
                    key={stu.id || stu.student_id || idx}
                    activeOpacity={0.85}
                    onPress={() => setDetailStudent(stu)}
                  >
                    <Card>
                      <View style={styles.rowBetween}>
                        <View style={{ flex: 1, marginRight: 8 }}>
                          <Text style={styles.stuName}>{stu.full_name || stu.name}</Text>
                          <Text style={styles.stuMeta}>
                            {[
                              stu.roll_number ? `Roll ${stu.roll_number}` : null,
                              stu.register_number || stu.admission_number,
                            ]
                              .filter(Boolean)
                              .join(' · ') || '—'}
                          </Text>
                        </View>
                        <Badge label="View Dossier →" tone="sky" />
                      </View>
                    </Card>
                  </TouchableOpacity>
                ))
              )}
            </View>
          </View>
        </>
      )}

      <PrincipalHodScopeProvider department={scopeDept} readOnly>
        <StudentDetailModal
          visible={Boolean(detailStudent)}
          student={detailStudent}
          departmentId={selectedDeptId}
          academicLevel={academicLevel}
          semester={selectedSemester}
          onClose={() => setDetailStudent(null)}
        />
      </PrincipalHodScopeProvider>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chipSection: { marginTop: 8, marginBottom: 4 },
  chipLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textMuted,
    letterSpacing: 0.7,
    marginBottom: 5,
  },
  sectionSubHeader: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 10,
    marginBottom: 8,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  modCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
    minHeight: 112,
    justifyContent: 'space-between',
  },
  modTitle: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginTop: 8 },
  modSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 3 },
  drillHeader: {
    padding: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stuName: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  stuMeta: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
});
