import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { subjectTeacherService } from '../../api/subjectTeacher';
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

export default function SubstitutionsScreen({
  scope = 'SUBJECT_TEACHER',
  role = null,
  academicLevel = null,
  departmentId = null,
}) {
  const effScope = scope || role || 'SUBJECT_TEACHER';
  const [items, setItems] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSubs = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = { scope: effScope };
      if (academicLevel) params.academic_level = academicLevel;
      if (departmentId) params.department_id = departmentId;
      const res = await subjectTeacherService.getSubstitutions(params);
      setItems(Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load substitution records.');
    } finally {
      setLoading(false);
    }
  }, [effScope, academicLevel, departmentId]);

  useEffect(() => {
    loadSubs();
  }, [loadSubs]);

  const filtered = items.filter((it) => !searchQuery || JSON.stringify(it).toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadSubs} />}
    >
      <SectionHeader eyebrow="SCHEDULE COVERAGE" title="Substitutions" />
      <SearchInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search faculty or subject..." />
      {error ? <ErrorBanner message={error} onRetry={loadSubs} /> : null}
      <View style={{ marginTop: 10 }}>
        {loading ? (
          <LoadingState label="Loading substitutions..." />
        ) : filtered.length === 0 ? (
          <EmptyState title="No substitution arrangements found" />
        ) : (
          filtered.map((s, idx) => (
            <Card key={s.id || idx}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                  {s.subject_name || s.subject_code || 'Period Substitution'}
                </Text>
                <Badge label={s.status || `P${s.period_number || '—'}`} tone="amber" />
              </View>
              <InfoRow label="Date" value={s.date || s.substitution_date} />
              <InfoRow label="Original Faculty" value={s.original_teacher_name || s.faculty_on_leave} />
              <InfoRow label="Substitute Teacher" value={s.substitute_teacher_name || s.substitute_name} />
              <InfoRow label="Class" value={s.class_name} />
            </Card>
          ))
        )}
      </View>
    </ScrollView>
  );
}
