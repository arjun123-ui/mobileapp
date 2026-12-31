import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { parentService } from '../../api/parentService';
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
  SelectorField,
  useOutletContext,
} from '../../components/ui/NativeUI';

const DAYS = [
  { code: 'MON', label: 'Mon' },
  { code: 'TUE', label: 'Tue' },
  { code: 'WED', label: 'Wed' },
  { code: 'THU', label: 'Thu' },
  { code: 'FRI', label: 'Fri' },
];

export default function ParentTimetableScreen() {
  const { activeChild } = useOutletContext() || {};
  const [semester, setSemester] = useState(String(activeChild?.semester || 1));
  const [selectedDay, setSelectedDay] = useState('MON');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTimetable = useCallback(async () => {
    if (!activeChild?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      const res = await parentService.getTimetable({
        student_id: activeChild.id,
        semester: Number(semester),
      });
      setData(res);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load timetable.');
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id, semester]);

  useEffect(() => {
    loadTimetable();
  }, [loadTimetable]);

  if (isMbaPgContext({ contextData: activeChild || data })) {
    return <PgTimetableScreen programme="MBA" role="PARENT" studentId={activeChild?.id} readOnly />;
  }
  if (isMcaPgContext({ contextData: activeChild || data })) {
    return <PgTimetableScreen programme="MCA" role="PARENT" studentId={activeChild?.id} readOnly />;
  }

  const periods = Array.isArray(data?.periods) ? data.periods : [];
  const slots = Array.isArray(data?.slots) ? data.slots : [];
  const daySlots = slots
    .filter((s) => String(s.day_of_week || s.day || '').toUpperCase().slice(0, 3) === selectedDay)
    .sort((a, b) => (a.period_number || 0) - (b.period_number || 0));

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadTimetable} />}
    >
      <SectionHeader eyebrow="WARD TIMETABLE" title="Weekly Class Schedule" />
      <SelectorField
        label="Semester"
        value={semester}
        options={[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({ value: String(s), label: `Semester ${s}` }))}
        onChange={setSemester}
      />
      <View style={{ marginBottom: 10 }}>
        <ChipBar options={DAYS.map((d) => ({ value: d.code, label: d.label }))} value={selectedDay} onChange={setSelectedDay} />
      </View>

      {error ? <ErrorBanner message={error} onRetry={loadTimetable} /> : null}

      {loading ? (
        <LoadingState label="Loading ward timetable..." />
      ) : daySlots.length === 0 && periods.length === 0 ? (
        <EmptyState title="No timetable slots published for this semester" />
      ) : daySlots.length > 0 ? (
        daySlots.map((sl, idx) => (
          <Card key={sl.id || idx}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.primary }}>
                Period {sl.period_number || idx + 1}
              </Text>
              <Badge label={sl.paper_type || sl.category || 'CLASS'} tone="emerald" />
            </View>
            <Text style={{ fontSize: 15, fontWeight: '800', color: COLORS.text }}>
              {sl.subject_name || sl.course_name || 'Assigned Period'}
            </Text>
            <Text style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 2 }}>
              Faculty: {sl.faculty_name || sl.teacher_name || 'TBA'}{sl.room ? ` · Room ${sl.room}` : ''}
            </Text>
          </Card>
        ))
      ) : (
        <EmptyState title={`No scheduled classes on ${selectedDay}`} />
      )}
    </ScrollView>
  );
}
