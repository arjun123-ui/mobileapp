import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { hodService } from '../../../api/hodService';
import { useHodStream, useResolvedReadOnly } from '../../../context/HodStreamContext';
import { buildClassParams, matchClassByFilterContext } from '../../../utils/studentFilterHelpers';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  LoadingState,
  SectionHeader,
  SelectorField,
} from '../../../components/ui/NativeUI';

export default function HodStudentAttendanceScreen({
  academicLevel: propLevel,
  readOnly = false,
  isPrincipalReadOnly = false,
  canEdit = true,
  filterContext = null,
}) {
  const isReadOnlyMode = useResolvedReadOnly({ readOnly, isPrincipalReadOnly, canEdit });
  const { academicLevel: streamLevel } = useHodStream();
  const level = filterContext?.academic_level || propLevel || streamLevel || '';

  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [sessions, setSessions] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadClasses = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const cls = await hodService.getClasses(buildClassParams(level, filterContext));
      const list = Array.isArray(cls) ? cls : [];
      setClasses(list);
      const matched = matchClassByFilterContext(list, filterContext);
      if (matched?.id) {
        setSelectedClassId(String(matched.id));
      }
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load department classes.');
    } finally {
      setLoading(false);
    }
  }, [
    level,
    filterContext?.department_id,
    filterContext?.academic_year_id,
    filterContext?.year_number,
    filterContext?.semester,
  ]);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  const loadAttendance = useCallback(async () => {
    if (!selectedClassId) return;
    try {
      setLoading(true);
      const [sessRes, anaRes] = await Promise.all([
        hodService
          .getDepartmentAttendanceSessions({
            academic_class: selectedClassId,
            ...(filterContext?.semester ? { semester: filterContext.semester } : {}),
          })
          .catch(() => []),
        hodService.getClassAttendanceAnalytics(selectedClassId).catch(() => null),
      ]);
      setSessions(Array.isArray(sessRes) ? sessRes : []);
      setAnalytics(anaRes);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load attendance sessions.');
    } finally {
      setLoading(false);
    }
  }, [selectedClassId, filterContext?.semester]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const handleToggleLock = async (session) => {
    try {
      if (session.is_locked) await hodService.unlockAttendanceSession(session.id);
      else await hodService.lockAttendanceSession(session.id);
      await loadAttendance();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not update session lock.');
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAttendance} />}
    >
      <SectionHeader eyebrow="ATTENDANCE MONITORING" title="Student Attendance" />

      <SelectorField
        label="Class Cohort"
        value={selectedClassId}
        options={classes.map((c) => ({ value: String(c.id), label: c.name || `${c.course_code || ''} ${c.academic_year_name || ''}` }))}
        onChange={setSelectedClassId}
      />

      {error ? <ErrorBanner message={error} onRetry={loadAttendance} /> : null}

      {analytics ? (
        <Card>
          <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.primary, marginBottom: 4 }}>
            Cohort Summary
          </Text>
          <InfoRow label="Average Attendance" value={analytics.average_percentage ? `${Number(analytics.average_percentage).toFixed(1)}%` : '—'} />
          <InfoRow label="Total Sessions" value={analytics.total_sessions ?? sessions.length} />
        </Card>
      ) : null}

      {loading ? (
        <LoadingState label="Loading attendance sessions..." />
      ) : sessions.length === 0 ? (
        <EmptyState title="No attendance sessions recorded for this class" />
      ) : (
        sessions.slice(0, 30).map((s) => (
          <Card key={s.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                {s.subject_name || s.subject_code || 'Daily Session'}
              </Text>
              <Badge label={s.is_locked ? 'LOCKED' : 'OPEN'} tone={s.is_locked ? 'slate' : 'emerald'} />
            </View>
            <InfoRow label="Date" value={s.date || s.session_date} />
            <InfoRow label="Faculty" value={s.faculty_name || s.teacher_name} />
            <InfoRow label="Present / Total" value={`${s.present_count ?? '—'} / ${s.total_count ?? '—'}`} />
            {!isReadOnlyMode ? (
              <View style={{ marginTop: 8 }}>
                <ActionButton
                  label={s.is_locked ? 'Unlock Session' : 'Lock Session'}
                  variant="secondary"
                  onPress={() => handleToggleLock(s)}
                />
              </View>
            ) : null}
          </Card>
        ))
      )}
    </ScrollView>
  );
}
