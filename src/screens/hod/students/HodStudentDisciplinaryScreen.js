import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { hodService } from '../../../api/hodService';
import {
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  LoadingState,
  SectionHeader,
} from '../../../components/ui/NativeUI';

export default function HodStudentDisciplinaryScreen({
  academicLevel: propLevel,
  departmentId = null,
  filterContext = null,
}) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const effLevel = filterContext?.academic_level || propLevel || '';
  const effDept = filterContext?.department_id || departmentId || '';

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = {
        ...(effLevel ? { academic_level: effLevel } : {}),
        ...(effDept ? { department_id: effDept } : {}),
        ...(filterContext?.semester ? { semester: filterContext.semester } : {}),
      };
      const data = await hodService.getDisciplinaryRecords(params);
      setRecords(Array.isArray(data) ? data : data?.results || []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load disciplinary records.');
    } finally {
      setLoading(false);
    }
  }, [effLevel, effDept, filterContext?.semester]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadRecords} />}
    >
      <SectionHeader eyebrow="CONDUCT TRACKING" title="Disciplinary Records" />
      {error ? <ErrorBanner message={error} onRetry={loadRecords} /> : null}
      {loading ? (
        <LoadingState label="Loading disciplinary records..." />
      ) : records.length === 0 ? (
        <EmptyState title="No disciplinary incidents logged" />
      ) : (
        records.map((r, idx) => (
          <Card key={r.id || idx}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                {r.student_name || 'Student'}
              </Text>
              <Badge
                label={r.severity || 'RECORD'}
                tone={String(r.severity).toUpperCase() === 'HIGH' ? 'rose' : 'amber'}
              />
            </View>
            <InfoRow label="Date" value={r.incident_date || r.created_at?.slice(0, 10)} />
            <InfoRow label="Reason / Summary" value={r.description || r.reason} />
            <InfoRow label="Status" value={r.status} />
          </Card>
        ))
      )}
    </ScrollView>
  );
}
