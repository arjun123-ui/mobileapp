import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import studentService from '../../api/studentService';
import {
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  LoadingState,
  SectionHeader,
} from '../../components/ui/NativeUI';

export default function StudentDisciplinaryScreen() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await studentService.getDisciplinaryRecords();
      setRecords(Array.isArray(res) ? res : res?.results || []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load disciplinary history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
    >
      <SectionHeader eyebrow="CONDUCT" title="Disciplinary Records" />
      {error ? <ErrorBanner message={error} onRetry={loadData} /> : null}
      {loading ? (
        <LoadingState label="Loading disciplinary history..." />
      ) : records.length === 0 ? (
        <EmptyState title="Clean conduct record" message="No disciplinary records logged." />
      ) : (
        records.map((r, i) => (
          <Card key={r.id || i}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                {r.title || r.category || 'Disciplinary Note'}
              </Text>
              <Badge label={r.severity || 'LOG'} tone={r.severity === 'HIGH' ? 'rose' : 'amber'} />
            </View>
            <InfoRow label="Date" value={r.incident_date || r.created_at?.slice(0, 10)} />
            <InfoRow label="Description" value={r.description || r.reason} />
            <InfoRow label="Status" value={r.status} />
          </Card>
        ))
      )}
    </ScrollView>
  );
}
