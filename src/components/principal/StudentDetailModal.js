import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import apiClient from '../../api/client';
import { hodService } from '../../api/hodService';
import { teacherService } from '../../api/teacherService';
import {
  ActionButton,
  Badge,
  Card,
  ChipBar,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  KpiCard,
  LoadingState,
} from '../ui/NativeUI';

function getStudentInitials(name) {
  if (!name) return 'ST';
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function StudentDetailModal({
  visible = false,
  student = null,
  departmentId = null,
  academicLevel = '',
  semester = '',
  onClose,
}) {
  const [activeTab, setActiveTab] = useState('PROFILE');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [modules, setModules] = useState(null);
  const [dossier, setDossier] = useState(null);
  const [markSheet, setMarkSheet] = useState(null);
  const [semResult, setSemResult] = useState(null);
  const [fines, setFines] = useState([]);
  const [disciplinary, setDisciplinary] = useState([]);
  const [regCourses, setRegCourses] = useState([]);

  const studentMasterId =
    student?.student_id ||
    student?.uuid ||
    student?.studentMasterId ||
    (!student?.enrollment_id && student?.id ? student.id : null);
  const enrollmentId =
    student?.enrollment_id ||
    (student?.student_id && student?.id && String(student.id) !== String(student.student_id)
      ? student.id
      : null);
  const targetId =
    studentMasterId ||
    student?.id ||
    enrollmentId ||
    student?.register_number ||
    student?.admission_number ||
    student?.roll_number ||
    null;

  const displayName =
    modules?.profile?.full_name ||
    dossier?.student?.full_name ||
    student?.full_name ||
    student?.name ||
    student?.username ||
    'Student';

  const loadStudentDossier = useCallback(async () => {
    if (!visible || !student || !targetId) return;
    setLoading(true);
    setError('');
    try {
      const semNum = semester || student?.semester || 1;
      const scopeParams = {
        ...(academicLevel ? { academic_level: academicLevel } : {}),
        ...(departmentId ? { department_id: departmentId } : {}),
      };

      const [modRes, dosRes, sheetRes, resRes, fineRes, discRes, regRes] = await Promise.allSettled([
        hodService.getStudentModules(targetId),
        teacherService.getStudentDossier(targetId),
        enrollmentId
          ? apiClient.get('/grading/marks/student-sheet/', {
              params: { enrollment_id: enrollmentId },
            })
          : Promise.resolve(null),
        hodService.getStudentSemesterResults(targetId, semNum),
        apiClient.get('/faculty/fines/', { params: scopeParams }),
        hodService.getDisciplinaryRecords(scopeParams),
        hodService.getRegistrationConfig({
          student_id: targetId,
          ...(enrollmentId ? { enrollment_id: enrollmentId } : {}),
          ...(semNum ? { semester: semNum } : {}),
        }),
      ]);

      const modVal = modRes.status === 'fulfilled' ? modRes.value : null;
      setModules(modVal);

      const dosVal = dosRes.status === 'fulfilled' ? dosRes.value : null;
      setDossier(dosVal);

      const sheetVal = sheetRes.status === 'fulfilled' ? sheetRes.value?.data || null : null;
      setMarkSheet(sheetVal);

      const resultVal = resRes.status === 'fulfilled' ? resRes.value : null;
      setSemResult(resultVal);

      const stuNameKey = String(
        modVal?.profile?.full_name || student?.full_name || student?.name || ''
      )
        .trim()
        .toLowerCase();

      const matchesStudent = (row) => {
        if (!row) return false;
        if (
          enrollmentId &&
          row.enrollment !== undefined &&
          row.enrollment !== null &&
          String(row.enrollment) === String(enrollmentId)
        ) {
          return true;
        }
        if (
          enrollmentId &&
          row.enrollment_id !== undefined &&
          row.enrollment_id !== null &&
          String(row.enrollment_id) === String(enrollmentId)
        ) {
          return true;
        }
        if (
          studentMasterId &&
          row.student_id !== undefined &&
          row.student_id !== null &&
          String(row.student_id) === String(studentMasterId)
        ) {
          return true;
        }
        if (
          targetId &&
          row.student !== undefined &&
          row.student !== null &&
          String(row.student) === String(targetId)
        ) {
          return true;
        }
        if (stuNameKey && String(row.student_name || '').trim().toLowerCase() === stuNameKey) {
          return true;
        }
        return false;
      };

      const rawFines =
        fineRes.status === 'fulfilled'
          ? Array.isArray(fineRes.value?.data?.fines)
            ? fineRes.value.data.fines
            : Array.isArray(fineRes.value?.data)
            ? fineRes.value.data
            : []
          : [];
      const matchedFines = rawFines.filter(matchesStudent);
      const moduleFines = Array.isArray(modVal?.disciplinary)
        ? modVal.disciplinary.filter((d) => d.amount !== undefined)
        : [];
      setFines(matchedFines.length > 0 ? matchedFines : moduleFines);

      const rawDisc =
        discRes.status === 'fulfilled'
          ? Array.isArray(discRes.value?.results)
            ? discRes.value.results
            : Array.isArray(discRes.value)
            ? discRes.value
            : []
          : [];
      const matchedDisc = rawDisc.filter(matchesStudent);
      setDisciplinary(matchedDisc);

      const modReg = Array.isArray(modVal?.course_registration)
        ? modVal.course_registration
        : Array.isArray(modVal?.courses)
        ? modVal.courses
        : [];
      const cfgReg =
        regRes.status === 'fulfilled'
          ? Array.isArray(regRes.value?.registered_subjects)
            ? regRes.value.registered_subjects
            : Array.isArray(regRes.value?.saved_subjects)
            ? regRes.value.saved_subjects
            : []
          : [];
      setRegCourses(modReg.length > 0 ? modReg : cfgReg);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load student details.');
    } finally {
      setLoading(false);
    }
  }, [visible, student, targetId, studentMasterId, enrollmentId, semester, academicLevel, departmentId]);

  useEffect(() => {
    if (visible && student) {
      setActiveTab('PROFILE');
      loadStudentDossier();
    } else {
      setModules(null);
      setDossier(null);
      setMarkSheet(null);
      setSemResult(null);
      setFines([]);
      setDisciplinary([]);
      setRegCourses([]);
      setError('');
    }
  }, [visible, student, loadStudentDossier]);

  const prof = modules?.profile || {};
  const dosStu = dossier?.student || {};
  const mergedProfile = {
    email: prof.email || dosStu.email || student?.email,
    phone: prof.phone || prof.emergency_contact || student?.phone || student?.emergency_contact,
    roll_number: prof.roll_number || student?.roll_number || student?.studentId,
    register_number: prof.register_number || dosStu.register_number || student?.register_number,
    admission_number: prof.admission_number || dosStu.admission_number || student?.admission_number,
    dob: prof.date_of_birth || student?.date_of_birth || student?.dob,
    gender: prof.gender || student?.gender,
    apaar_id: prof.apaar_id || student?.apaar_id,
    address: prof.home_city || prof.address || student?.home_city || student?.address,
    department: prof.department || student?.department_name,
    course: prof.course || student?.course_name || student?.className,
    semester: prof.semester || semester || student?.semester,
    status: prof.academic_status || student?.academic_status || student?.status || 'Active',
    guardian_name:
      prof.guardian_name ||
      prof.father_name ||
      student?.guardian_name ||
      student?.father_name,
    guardian_mobile:
      prof.guardian_mobile ||
      prof.guardian_phone ||
      student?.guardian_mobile ||
      student?.guardian_phone,
    guardian_email: prof.guardian_email || student?.guardian_email,
    guardian_relationship:
      prof.guardian_relationship || student?.relationship || 'Guardian',
  };

  const att = modules?.attendance || {};
  const lecAtt = modules?.lecture_attendance || att.lecture_attendance || {};
  const dailyAtt = modules?.daily_attendance || att.daily_attendance || {};
  const subjectBreakdown = Array.isArray(modules?.subject_attendance)
    ? modules.subject_attendance
    : Array.isArray(att.subject_breakdown)
    ? att.subject_breakdown
    : [];
  const overallAttPct =
    att.overall_percentage ??
    att.percentage ??
    student?.attendance_percentage ??
    null;

  const internals = useMemo(() => {
    const modList = Array.isArray(modules?.internals) ? modules.internals : [];
    const sheetList = Array.isArray(markSheet?.marks)
      ? markSheet.marks
      : Array.isArray(markSheet?.subjects)
      ? markSheet.subjects
      : [];
    return modList.length > 0 ? modList : sheetList;
  }, [modules?.internals, markSheet]);

  const resultSubjects = useMemo(() => {
    if (Array.isArray(semResult?.subjects)) return semResult.subjects;
    if (Array.isArray(semResult?.marks)) return semResult.marks;
    return [];
  }, [semResult]);

  const progressionList = Array.isArray(dossier?.progression) ? dossier.progression : [];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getStudentInitials(displayName)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>STUDENT DOSSIER</Text>
            <Text style={styles.title} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              {[
                mergedProfile.roll_number ? `Roll ${mergedProfile.roll_number}` : null,
                mergedProfile.register_number ? `Reg ${mergedProfile.register_number}` : null,
                mergedProfile.department,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeText}>Close</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.tabsWrap}>
          <ChipBar
            options={[
              { value: 'PROFILE', label: 'Profile' },
              { value: 'ATTENDANCE', label: 'Attendance' },
              { value: 'MARKS', label: `Marks (${internals.length})` },
              { value: 'RESULTS', label: 'Results' },
              { value: 'FINES', label: `Fines (${fines.length})` },
              { value: 'DISCIPLINARY', label: `Conduct (${disciplinary.length})` },
              { value: 'COURSES', label: `Courses (${regCourses.length})` },
            ]}
            value={activeTab}
            onChange={setActiveTab}
          />
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 14, paddingBottom: 36 }}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={loadStudentDossier} />}
        >
          {error ? <ErrorBanner message={error} onRetry={loadStudentDossier} /> : null}
          {loading && !modules && !dossier ? (
            <LoadingState message="Loading student dossier..." />
          ) : null}

          {activeTab === 'PROFILE' ? (
            <>
              <Card>
                <View style={styles.badgesRow}>
                  <Badge label={mergedProfile.status} tone="emerald" />
                  {mergedProfile.semester ? (
                    <Badge label={`Semester ${mergedProfile.semester}`} tone="slate" />
                  ) : null}
                  {academicLevel ? <Badge label={academicLevel} tone="sky" /> : null}
                </View>
                <InfoRow label="Roll No" value={mergedProfile.roll_number} />
                <InfoRow label="Register No" value={mergedProfile.register_number} />
                <InfoRow label="Admission No" value={mergedProfile.admission_number} />
                <InfoRow label="Department" value={mergedProfile.department} />
                <InfoRow label="Course / Class" value={mergedProfile.course} />
              </Card>

              <Card>
                <Text style={styles.sectionTitle}>Personal &amp; Contact Information</Text>
                <InfoRow label="Email" value={mergedProfile.email} />
                <InfoRow label="Phone" value={mergedProfile.phone} />
                <InfoRow label="Date of Birth" value={mergedProfile.dob} />
                <InfoRow label="Gender" value={mergedProfile.gender} />
                <InfoRow label="APAAR ID" value={mergedProfile.apaar_id} />
                <InfoRow label="Address / City" value={mergedProfile.address} />
              </Card>

              <Card>
                <Text style={styles.sectionTitle}>Guardian &amp; Family Contact</Text>
                <InfoRow label="Guardian Name" value={mergedProfile.guardian_name} />
                <InfoRow label="Relationship" value={mergedProfile.guardian_relationship} />
                <InfoRow label="Mobile" value={mergedProfile.guardian_mobile} />
                <InfoRow label="Email" value={mergedProfile.guardian_email} />
              </Card>
            </>
          ) : null}

          {activeTab === 'ATTENDANCE' ? (
            <>
              <View style={styles.kpiRow}>
                <KpiCard
                  label="Overall %"
                  value={
                    overallAttPct !== null && !Number.isNaN(Number(overallAttPct))
                      ? `${Number(overallAttPct).toFixed(1)}%`
                      : '—'
                  }
                  tone={Number(overallAttPct) >= 75 ? 'emerald' : 'rose'}
                />
                <KpiCard
                  label="Lectures"
                  value={`${lecAtt.attended_lectures ?? att.attended_sessions ?? 0}/${lecAtt.total_lectures ?? att.total_sessions ?? 0}`}
                />
                <KpiCard
                  label="Daily Att."
                  value={
                    dailyAtt.total_days
                      ? `${dailyAtt.attended_days ?? 0}/${dailyAtt.total_days}`
                      : '—'
                  }
                  tone="emerald"
                />
              </View>

              <Text style={[styles.sectionTitle, { marginLeft: 2, marginBottom: 8 }]}>
                Subject Attendance Breakdown ({subjectBreakdown.length})
              </Text>
              {subjectBreakdown.length === 0 ? (
                <EmptyState title="No subject attendance breakdown available" />
              ) : (
                subjectBreakdown.map((sb, idx) => (
                  <Card key={idx}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.itemTitle}>
                        {sb.subject_code ? `${sb.subject_code} · ` : ''}
                        {sb.subject_name || sb.subject || 'Subject'}
                      </Text>
                      <Badge
                        label={`${sb.percentage ?? 0}%`}
                        tone={Number(sb.percentage) >= 75 ? 'emerald' : 'rose'}
                      />
                    </View>
                    <InfoRow
                      label="Attended / Total"
                      value={`${sb.attended ?? sb.present ?? 0} / ${sb.total ?? 0}`}
                    />
                  </Card>
                ))
              )}

              {progressionList.length > 0 ? (
                <>
                  <Text style={[styles.sectionTitle, { marginLeft: 2, marginTop: 10, marginBottom: 8 }]}>
                    Semester Progression Attendance
                  </Text>
                  {progressionList.map((pr, idx) => (
                    <Card key={idx}>
                      <InfoRow
                        label={pr.class_name || pr.semester_label || `Term ${idx + 1}`}
                        value={
                          pr.attendance_percentage !== undefined
                            ? `${pr.attendance_percentage}%`
                            : '—'
                        }
                      />
                    </Card>
                  ))}
                </>
              ) : null}
            </>
          ) : null}

          {activeTab === 'MARKS' ? (
            internals.length === 0 ? (
              <EmptyState title="No internal marks recorded yet" />
            ) : (
              internals.map((mk, idx) => {
                const obt = mk.obtained ?? mk.marks_obtained ?? '—';
                const max = mk.maximum ?? mk.max_marks ?? '—';
                const pct = mk.percentage ?? null;
                return (
                  <Card key={mk.id || idx}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.itemTitle}>
                        {mk.subject_code ? `${mk.subject_code} · ` : ''}
                        {mk.subject || mk.subject_name || 'Subject'}
                      </Text>
                      <Badge label={mk.grade || mk.assessment_type || 'MARK'} tone="emerald" />
                    </View>
                    <InfoRow label="Assessment" value={mk.assessment_name || mk.assessment_title} />
                    <InfoRow label="Score" value={`${obt} / ${max}${pct !== null ? ` (${pct}%)` : ''}`} />
                    <InfoRow label="Remarks" value={mk.remarks} />
                  </Card>
                );
              })
            )
          ) : null}

          {activeTab === 'RESULTS' ? (
            <>
              <Card>
                <Text style={styles.sectionTitle}>Semester Result Summary</Text>
                <InfoRow label="SGPA / GPA" value={semResult?.sgpa ?? semResult?.gpa ?? modules?.results?.gpa} />
                <InfoRow label="Result Status" value={semResult?.overall_status || semResult?.result_status || modules?.results?.status} />
                <InfoRow label="Total Marks" value={semResult?.total_marks} />
              </Card>

              {resultSubjects.length === 0 ? (
                <EmptyState title="No published semester results found" />
              ) : (
                resultSubjects.map((sub, idx) => (
                  <Card key={idx}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.itemTitle}>
                        {sub.subject_code ? `${sub.subject_code} · ` : ''}
                        {sub.subject_name || sub.course_name || 'Subject'}
                      </Text>
                      <Badge label={sub.grade || sub.status || '—'} tone="emerald" />
                    </View>
                    <InfoRow label="Internal / CA / CCA" value={sub.internal_marks ?? sub.ca_marks} />
                    <InfoRow label="External / ESE" value={sub.external_marks ?? sub.esa_marks} />
                    <InfoRow label="Total" value={sub.total_marks} />
                  </Card>
                ))
              )}
            </>
          ) : null}

          {activeTab === 'FINES' ? (
            fines.length === 0 ? (
              <EmptyState title="No student fine records found" />
            ) : (
              fines.map((fn, idx) => {
                const isPaid = String(fn.status || '').toUpperCase() === 'PAID';
                return (
                  <Card key={fn.id || idx}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.itemTitle}>{fn.fine_type || fn.type || 'Fine'}</Text>
                      <Badge label={fn.status || 'UNPAID'} tone={isPaid ? 'emerald' : 'rose'} />
                    </View>
                    <InfoRow label="Amount" value={`₹${fn.amount ?? 0}`} />
                    <InfoRow label="Date" value={fn.date || fn.created_at?.slice(0, 10)} />
                    <InfoRow label="Reason" value={fn.reason} />
                  </Card>
                );
              })
            )
          ) : null}

          {activeTab === 'DISCIPLINARY' ? (
            disciplinary.length === 0 ? (
              <EmptyState title="No disciplinary actions recorded" />
            ) : (
              disciplinary.map((d, idx) => (
                <Card key={d.id || idx}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.itemTitle}>{d.category || d.severity || 'Conduct Record'}</Text>
                    <Badge
                      label={d.severity || d.status || 'RECORD'}
                      tone={String(d.severity).toUpperCase() === 'HIGH' ? 'rose' : 'amber'}
                    />
                  </View>
                  <InfoRow label="Date" value={d.incident_date || d.date} />
                  <InfoRow label="Summary" value={d.description || d.reason} />
                  <InfoRow label="Action Taken" value={d.action_taken || d.status} />
                </Card>
              ))
            )
          ) : null}

          {activeTab === 'COURSES' ? (
            regCourses.length === 0 ? (
              <EmptyState title="No registered courses found for this semester" />
            ) : (
              regCourses.map((c, idx) => (
                <Card key={idx}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.itemTitle}>
                      {c.code || c.subject_code ? `${c.code || c.subject_code} · ` : ''}
                      {c.name || c.subject_name || 'Course'}
                    </Text>
                    <Badge label={c.paper_type || c.category || 'COURSE'} tone="emerald" />
                  </View>
                  <InfoRow label="Credits" value={c.credits} />
                  <InfoRow label="Status" value={c.status || 'REGISTERED'} />
                </Card>
              ))
            )
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <ActionButton title="Close Student Dossier" variant="secondary" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.emeraldBg,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '900', color: COLORS.primary },
  eyebrow: { fontSize: 10, fontWeight: '800', color: COLORS.primary, letterSpacing: 0.8 },
  title: { fontSize: 16, fontWeight: '900', color: COLORS.text },
  sub: { fontSize: 11, color: COLORS.textMuted, marginTop: 1 },
  closeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
  },
  closeText: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  tabsWrap: {
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: COLORS.text, marginBottom: 8 },
  itemTitle: { fontSize: 13, fontWeight: '800', color: COLORS.text, flex: 1, marginRight: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  footer: {
    padding: 12,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
});
