import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { subjectTeacherService } from '../../api/subjectTeacher';
import { useAuth } from '../../context/AuthContext';
import { isMbaPgContext } from '../../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../../pages/pg/shared/isMcaPgScope';
import PgTimetableScreen from '../pg/PgTimetableScreen';
import {
  Badge,
  Card,
  ChipBar,
  COLORS,
  EmptyState,
  ErrorBanner,
  LoadingState,
  SectionHeader,
} from '../../components/ui/NativeUI';

const DAYS = [
  { code: 'MON', label: 'Mon' },
  { code: 'TUE', label: 'Tue' },
  { code: 'WED', label: 'Wed' },
  { code: 'THU', label: 'Thu' },
  { code: 'FRI', label: 'Fri' },
];

export default function SubjectTeacherTimetableScreen() {
  const { user } = useAuth();
  const [selectedDay, setSelectedDay] = useState('MON');
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await subjectTeacherService.getMyTimetable();
      setSlots(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load teaching timetable.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (isMbaPgContext({ user })) {
    return <PgTimetableScreen programme="MBA" role="SUBJECT_TEACHER" readOnly />;
  }
  if (isMcaPgContext({ user })) {
    return <PgTimetableScreen programme="MCA" role="SUBJECT_TEACHER" readOnly />;
  }

  const daySlots = slots
    .filter((s) => {
      const d = s.period_detail?.day_of_week || s.day_of_week || '';
      return String(d).toUpperCase().slice(0, 3) === selectedDay;
    })
    .sort((a, b) => (a.period_detail?.period_number || 0) - (b.period_detail?.period_number || 0));

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
    >
      <SectionHeader eyebrow="TEACHING TIMETABLE" title="My Periods" />
      <View style={{ marginBottom: 10 }}>
        <ChipBar options={DAYS.map((d) => ({ value: d.code, label: d.label }))} value={selectedDay} onChange={setSelectedDay} />
      </View>
      {error ? <ErrorBanner message={error} onRetry={loadData} /> : null}
      {loading ? (
        <LoadingState label="Loading my schedule..." />
      ) : daySlots.length === 0 ? (
        <EmptyState title={`No teaching periods on ${selectedDay}`} />
      ) : (
        daySlots.map((sl, idx) => (
          <Card key={sl.id || idx}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.primary }}>
                Period {sl.period_detail?.period_number || sl.period_number || idx + 1}
              </Text>
              <Badge label={sl.class_name || sl.course_code || 'CLASS'} tone="emerald" />
            </View>
            <Text style={{ fontSize: 15, fontWeight: '800', color: COLORS.text }}>
              {sl.subject_name || sl.subject_code}
            </Text>
            <Text style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 2 }}>
              {sl.period_detail?.start_time?.slice(0, 5) || ''} – {sl.period_detail?.end_time?.slice(0, 5) || ''}
              {sl.room ? ` · Room ${sl.room}` : ''}
            </Text>
          </Card>
        ))
      )}
    </ScrollView>
  );
}
