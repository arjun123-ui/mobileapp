import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { hodService } from '../../api/hodService';
import {
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  LoadingState,
  SearchInput,
  SectionHeader,
} from '../../components/ui/NativeUI';

export default function ExternalOutgoingStudentsScreen({ role = 'HOD' }) {
  const [rows, setRows] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await hodService.getExternalOutgoingStudents({ scope: role });
      const list = Array.isArray(res?.students) ? res.students : Array.isArray(res?.results) ? res.results : Array.isArray(res) ? res : [];
      setRows(list);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load external outgoing students.');
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = rows.filter((r) => !searchQuery || JSON.stringify(r).toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
    >
      <SectionHeader eyebrow="EXTERNAL MONITORING" title="External Outgoing Students" />
      <SearchInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search student or host dept..." />
      {error ? <ErrorBanner message={error} onRetry={loadData} /> : null}
      <View style={{ marginTop: 10 }}>
        {loading ? (
          <LoadingState label="Loading external students..." />
        ) : filtered.length === 0 ? (
          <EmptyState title="No external outgoing course registrations found" />
        ) : (
          filtered.map((s, idx) => (
            <Card key={s.id || idx}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                  {s.student_name || s.full_name}
                </Text>
                <Badge label={s.paper_type || s.category || 'EXTERNAL'} tone="sky" />
              </View>
              <InfoRow label="Course" value={`${s.subject_code || ''} ${s.subject_name || ''}`} />
              <InfoRow label="Host Dept" value={s.offering_department_name || s.target_department_name} />
              <InfoRow label="Attendance" value={s.attendance_percentage != null ? `${s.attendance_percentage}%` : '—'} />
            </Card>
          ))
        )}
      </View>
    </ScrollView>
  );
}
