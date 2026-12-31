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
import { hodService } from '../../api/hodService';
import { subjectTeacherService } from '../../api/subjectTeacher';
import { logbookService } from '../../api/logbookService';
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

function getInitials(name) {
  if (!name) return 'TR';
  const clean = String(name).replace(/^(Dr\.|Mr\.|Ms\.|Prof\.|Mrs\.)\s+/i, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function FacultyDetailModal({
  visible = false,
  faculty = null,
  academicLevel = '',
  departmentId = null,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState('OVERVIEW');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const [workload, setWorkload] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [substitutions, setSubstitutions] = useState([]);
  const [logbooks, setLogbooks] = useState([]);

  const teacherId = faculty?.id ?? faculty?.teacher_profile_id ?? null;
  const userId = faculty?.user_id ?? faculty?.user?.id ?? null;
  const displayName =
    detail?.full_name ||
    faculty?.full_name ||
    faculty?.name ||
    `${faculty?.first_name || ''} ${faculty?.last_name || ''}`.trim() ||
    faculty?.username ||
    'Faculty Member';

  const loadDossier = useCallback(async () => {
    if (!visible || !faculty) return;
    setLoading(true);
    setError('');
    try {
      const deptScopeId = departmentId || faculty.department_id || faculty.department || null;
      const lvl = academicLevel || faculty.academic_level || '';
      const filterParams = {
        ...(deptScopeId ? { department_id: deptScopeId } : {}),
        ...(lvl ? { academic_level: lvl } : {}),
      };

      const [detRes, workRes, hodLeaveRes, priLeaveRes, subRes, logRes] = await Promise.allSettled([
        teacherId ? hodService.getFacultyDetail(teacherId) : Promise.resolve(null),
        teacherId ? hodService.getFacultyWorkloadDetail(teacherId, filterParams) : Promise.resolve(null),
        subjectTeacherService.getHodLeaveRequests(filterParams),
        subjectTeacherService.getPrincipalLeaveRequests(filterParams),
        subjectTeacherService.getSubstitutions({
          scope: deptScopeId ? 'HOD' : 'PRINCIPAL',
          ...filterParams,
        }),
        logbookService.getLogBookEntries({
          scope: deptScopeId ? 'HOD' : 'PRINCIPAL',
          ...filterParams,
        }),
      ]);

      if (detRes.status === 'fulfilled' && detRes.value) {
        setDetail(detRes.value);
      } else {
        setDetail(faculty);
      }

      if (workRes.status === 'fulfilled' && workRes.value) {
        setWorkload(workRes.value);
      } else {
        setWorkload(null);
      }

      const nameKey = String(
        (detRes.status === 'fulfilled' && detRes.value?.full_name) ||
          faculty?.full_name ||
          faculty?.name ||
          faculty?.username ||
          ''
      )
        .trim()
        .toLowerCase();

      const matchesTeacher = (row, nameFields = []) => {
        if (!row) return false;
        const rowTids = [row.teacher_id, row.faculty_id, row.teacher, row.applicant_id]
          .filter((v) => v !== undefined && v !== null)
          .map(String);
        const rowUids = [row.user_id, row.faculty_user_id, row.teacher_user_id]
          .filter((v) => v !== undefined && v !== null)
          .map(String);
        if (teacherId && rowTids.includes(String(teacherId))) return true;
        if (userId && (rowUids.includes(String(userId)) || rowTids.includes(String(userId)))) {
          return true;
        }
        if (nameKey) {
          return nameFields.some((f) => String(row[f] || '').trim().toLowerCase() === nameKey);
        }
        return false;
      };

      const rawLeaves =
        hodLeaveRes.status === 'fulfilled' && Array.isArray(hodLeaveRes.value) && hodLeaveRes.value.length > 0
          ? hodLeaveRes.value
          : priLeaveRes.status === 'fulfilled' && Array.isArray(priLeaveRes.value)
          ? priLeaveRes.value
          : [];
      setLeaves(
        rawLeaves.filter((lv) =>
          matchesTeacher(lv, ['teacher_name', 'faculty_name', 'applicant_name', 'full_name'])
        )
      );

      const rawSubs =
        subRes.status === 'fulfilled'
          ? Array.isArray(subRes.value?.items)
            ? subRes.value.items
            : Array.isArray(subRes.value)
            ? subRes.value
            : []
          : [];
      setSubstitutions(
        rawSubs.filter(
          (sb) =>
            matchesTeacher(sb, [
              'original_teacher_name',
              'faculty_on_leave',
              'substitute_teacher_name',
              'substitute_name',
            ]) ||
            (teacherId &&
              [sb.original_teacher_id, sb.substitute_teacher_id]
                .filter(Boolean)
                .map(String)
                .includes(String(teacherId)))
        )
      );

      const rawLogs =
        logRes.status === 'fulfilled'
          ? Array.isArray(logRes.value?.entries)
            ? logRes.value.entries
            : Array.isArray(logRes.value?.results)
            ? logRes.value.results
            : Array.isArray(logRes.value)
            ? logRes.value
            : []
          : [];
      setLogbooks(
        rawLogs.filter((lg) => matchesTeacher(lg, ['faculty_name', 'teacher_name']))
      );
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load full faculty details.');
      setDetail(faculty);
    } finally {
      setLoading(false);
    }
  }, [visible, faculty, teacherId, userId, departmentId, academicLevel]);

  useEffect(() => {
    if (visible && faculty) {
      setActiveTab('OVERVIEW');
      loadDossier();
    } else {
      setDetail(null);
      setWorkload(null);
      setLeaves([]);
      setSubstitutions([]);
      setLogbooks([]);
      setError('');
    }
  }, [visible, faculty, loadDossier]);

  const src = detail || faculty || {};

  const uniqueSubjects = useMemo(() => {
    const raw = Array.isArray(src.assigned_subjects)
      ? src.assigned_subjects
      : Array.isArray(workload?.assigned_subjects)
      ? workload.assigned_subjects
      : [];
    const seen = new Set();
    return raw.filter((s) => {
      const k = `${s.assignment_id || ''}-${s.code || s.subject_code || ''}-${s.class_name || ''}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [src.assigned_subjects, workload?.assigned_subjects]);

  const uniqueClasses = useMemo(() => {
    const raw = Array.isArray(src.assigned_classes) ? src.assigned_classes : [];
    const seen = new Set();
    return raw.filter((c) => {
      const k = c.class_id || c.class_name || c.name;
      if (!k || seen.has(String(k))) return false;
      seen.add(String(k));
      return true;
    });
  }, [src.assigned_classes]);

  const workingHours = workload?.working_hours || workload || {};
  const scheduleItems = Array.isArray(workload?.timetable_schedule)
    ? workload.timetable_schedule
    : [];
  const classTeacherClasses = Array.isArray(src.class_teacher_classes)
    ? src.class_teacher_classes
    : [];
  const documentsList = Array.isArray(src.documents) ? src.documents : [];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getInitials(displayName)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>FACULTY PROFILE DOSSIER</Text>
            <Text style={styles.title} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              {[
                src.designation || (src.role === 'HOD' ? 'HOD' : 'Faculty'),
                src.department_code || src.department_name,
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
              { value: 'OVERVIEW', label: 'Overview' },
              { value: 'ASSIGNMENTS', label: `Subjects (${uniqueSubjects.length})` },
              { value: 'WORKLOAD', label: 'Workload & Schedule' },
              { value: 'LEAVES', label: `Leaves (${leaves.length})` },
              { value: 'SUBS_LOGS', label: `Subs & Logs (${substitutions.length + logbooks.length})` },
            ]}
            value={activeTab}
            onChange={setActiveTab}
          />
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 14, paddingBottom: 36 }}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={loadDossier} />}
        >
          {error ? <ErrorBanner message={error} onRetry={loadDossier} /> : null}

          {loading && !detail ? (
            <LoadingState message="Loading faculty dossier..." />
          ) : null}

          {activeTab === 'OVERVIEW' ? (
            <>
              <Card>
                <View style={styles.badgesRow}>
                  <Badge
                    label={src.is_active === false ? 'Inactive' : 'Active'}
                    tone={src.is_active === false ? 'amber' : 'emerald'}
                  />
                  <Badge
                    label={src.role === 'HOD' ? 'Head of Department' : 'Faculty'}
                    tone="slate"
                  />
                  {src.employee_id ? (
                    <Badge label={`ID ${src.employee_id}`} tone="sky" />
                  ) : null}
                </View>
                <InfoRow label="Email" value={src.email} />
                <InfoRow label="Phone" value={src.phone_number} />
                <InfoRow label="Department" value={src.department_name || src.department_code} />
                <InfoRow label="Date of Joining" value={src.joining_date} />
              </Card>

              <Card>
                <Text style={styles.sectionTitle}>Academic Background</Text>
                <InfoRow label="Qualification" value={src.qualification} />
                <InfoRow label="Specialization" value={src.specialization} />
                <InfoRow label="Date of Birth" value={src.date_of_birth} />
                <InfoRow label="Blood Group" value={src.blood_group} />
                {src.certificates ? (
                  <View style={{ marginTop: 8 }}>
                    <Text style={styles.metaLabel}>Certificates</Text>
                    <Text style={styles.metaBody}>{String(src.certificates)}</Text>
                  </View>
                ) : null}
              </Card>

              {classTeacherClasses.length > 0 ? (
                <Card>
                  <Text style={styles.sectionTitle}>Class Teacher Responsibilities</Text>
                  <View style={styles.badgesRow}>
                    {classTeacherClasses.map((ct, idx) => (
                      <Badge key={ct.id || idx} label={ct.name || 'Class'} tone="emerald" />
                    ))}
                  </View>
                </Card>
              ) : null}

              <Card>
                <Text style={styles.sectionTitle}>Official Documents ({documentsList.length})</Text>
                {documentsList.length === 0 ? (
                  <Text style={styles.mutedNote}>No additional documents uploaded.</Text>
                ) : (
                  documentsList.map((doc, i) => (
                    <InfoRow
                      key={i}
                      label={doc.title || `Document ${i + 1}`}
                      value={[doc.status, doc.date].filter(Boolean).join(' · ') || 'Uploaded'}
                    />
                  ))
                )}
              </Card>
            </>
          ) : null}

          {activeTab === 'ASSIGNMENTS' ? (
            <>
              <Card>
                <Text style={styles.sectionTitle}>Assigned Classes ({uniqueClasses.length})</Text>
                {uniqueClasses.length === 0 ? (
                  <Text style={styles.mutedNote}>No classes assigned yet.</Text>
                ) : (
                  <View style={styles.badgesRow}>
                    {uniqueClasses.map((c, i) => (
                      <Badge
                        key={c.class_id || i}
                        label={c.class_name || c.name || 'Class'}
                        tone="slate"
                      />
                    ))}
                  </View>
                )}
              </Card>

              <Text style={[styles.sectionTitle, { marginLeft: 2, marginBottom: 8 }]}>
                Allocated Subjects ({uniqueSubjects.length})
              </Text>
              {uniqueSubjects.length === 0 ? (
                <EmptyState title="No subjects allocated" />
              ) : (
                uniqueSubjects.map((sub, idx) => {
                  const pCount =
                    workload?.periods_by_assignment?.[String(sub.assignment_id)] ??
                    sub.weekly_periods ??
                    null;
                  return (
                    <Card key={sub.assignment_id || idx}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.itemTitle}>
                          {sub.code || sub.subject_code || 'SUB'} · {sub.name || sub.subject_name || 'Subject'}
                        </Text>
                        <Badge label={sub.paper_type || 'CORE'} tone="emerald" />
                      </View>
                      <InfoRow label="Class / Cohort" value={sub.class_name} />
                      <InfoRow label="Credits" value={sub.credits} />
                      {pCount !== null ? (
                        <InfoRow label="Weekly Periods" value={pCount} />
                      ) : null}
                    </Card>
                  );
                })
              )}
            </>
          ) : null}

          {activeTab === 'WORKLOAD' ? (
            <>
              <View style={styles.kpiRow}>
                <KpiCard
                  label="Weekly Hours"
                  value={
                    workingHours.weekly_hours ??
                    workingHours.total_weekly_hours ??
                    src.weekly_hours ??
                    '—'
                  }
                  tone="emerald"
                />
                <KpiCard
                  label="Weekly Periods"
                  value={workingHours.periods_per_week ?? workingHours.total_periods ?? '—'}
                />
                <KpiCard
                  label="Courses"
                  value={uniqueSubjects.length}
                  tone="emerald"
                />
                <KpiCard
                  label="Schedule Slots"
                  value={scheduleItems.length}
                />
              </View>

              <Text style={[styles.sectionTitle, { marginLeft: 2, marginBottom: 8 }]}>
                Timetable Schedule ({scheduleItems.length})
              </Text>
              {scheduleItems.length === 0 ? (
                <EmptyState
                  title="No timetable slots returned"
                  subtitle="Timetable periods for this faculty member will appear here once assigned."
                />
              ) : (
                scheduleItems.map((slot, idx) => (
                  <Card key={slot.id || idx}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.itemTitle}>
                        {slot.subject_name || slot.subject_code || 'Teaching Slot'}
                      </Text>
                      <Badge
                        label={`${slot.day_of_week || slot.day || 'DAY'} · P${slot.period_number || '—'}`}
                        tone="emerald"
                      />
                    </View>
                    <InfoRow label="Class" value={slot.class_name || slot.cohort_name} />
                    <InfoRow label="Time" value={slot.time_range || slot.period_time} />
                    <InfoRow label="Room" value={slot.room_name || slot.classroom} />
                  </Card>
                ))
              )}
            </>
          ) : null}

          {activeTab === 'LEAVES' ? (
            leaves.length === 0 ? (
              <EmptyState title="No leave requests recorded for this faculty member" />
            ) : (
              leaves.map((lv, idx) => {
                const st = String(lv.status || 'PENDING').toUpperCase();
                const tone = st === 'APPROVED' ? 'emerald' : st === 'REJECTED' ? 'rose' : 'amber';
                return (
                  <Card key={lv.id || idx}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.itemTitle}>
                        {lv.leave_type || lv.duration_type || 'Leave Request'}
                      </Text>
                      <Badge label={st} tone={tone} />
                    </View>
                    <InfoRow
                      label="Dates"
                      value={`${lv.from_date || '—'} to ${lv.to_date || lv.from_date || '—'}`}
                    />
                    <InfoRow label="Reason" value={lv.reason} />
                    <InfoRow label="HOD Status" value={lv.hod_status} />
                  </Card>
                );
              })
            )
          ) : null}

          {activeTab === 'SUBS_LOGS' ? (
            <>
              <Text style={[styles.sectionTitle, { marginLeft: 2, marginBottom: 8 }]}>
                Substitutions ({substitutions.length})
              </Text>
              {substitutions.length === 0 ? (
                <EmptyState title="No substitution records found" />
              ) : (
                substitutions.map((sb, idx) => (
                  <Card key={sb.id || idx}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.itemTitle}>
                        {sb.subject_name || sb.subject_code || 'Period Substitution'}
                      </Text>
                      <Badge label={sb.status || `P${sb.period_number || '—'}`} tone="amber" />
                    </View>
                    <InfoRow label="Date" value={sb.date || sb.substitution_date} />
                    <InfoRow
                      label="Original Faculty"
                      value={sb.original_teacher_name || sb.faculty_on_leave}
                    />
                    <InfoRow
                      label="Substitute Teacher"
                      value={sb.substitute_teacher_name || sb.substitute_name}
                    />
                    <InfoRow label="Class" value={sb.class_name} />
                  </Card>
                ))
              )}

              <Text style={[styles.sectionTitle, { marginLeft: 2, marginTop: 10, marginBottom: 8 }]}>
                Digital Log Book Entries ({logbooks.length})
              </Text>
              {logbooks.length === 0 ? (
                <EmptyState title="No log book entries found" />
              ) : (
                logbooks.map((lg, idx) => (
                  <Card key={lg.id || idx}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.itemTitle}>
                        {lg.subject_name || lg.subject_code || 'Lecture'}
                      </Text>
                      <Badge label={`P${lg.period_number || '—'}`} tone="emerald" />
                    </View>
                    <InfoRow label="Date" value={lg.date || lg.session_date} />
                    <InfoRow label="Class" value={lg.class_name} />
                    <InfoRow
                      label="Topic Covered"
                      value={lg.topic_covered || lg.topics_covered || 'Pending entry'}
                    />
                  </Card>
                ))
              )}
            </>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <ActionButton title="Back to Faculty List" variant="secondary" onPress={onClose} />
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
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.primary,
    letterSpacing: 0.8,
  },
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
  metaLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  metaBody: { fontSize: 12, color: COLORS.text, marginTop: 2 },
  mutedNote: { fontSize: 12, color: COLORS.textMuted, fontStyle: 'italic' },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  footer: {
    padding: 12,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
});
