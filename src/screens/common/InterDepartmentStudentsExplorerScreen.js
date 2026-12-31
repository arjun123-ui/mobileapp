import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { hodService } from '../../api/hodService';
import {
  Badge,
  Card,
  ChipBar,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  LoadingState,
  SearchInput,
  SectionHeader,
} from '../../components/ui/NativeUI';

export default function InterDepartmentStudentsExplorerScreen({
  departmentId = null,
  academicYear = '',
  semester = '',
  defaultTab = 'INCOMING',
}) {
  const [tab, setTab] = useState(defaultTab);
  const [rows, setRows] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = {};
      if (departmentId) params.department_id = departmentId;
      if (academicYear) params.academic_year = academicYear;
      if (semester) params.semester = semester;

      const res =
        tab === 'INCOMING'
          ? await hodService.getInterDepartmentalStudents(params)
          : await hodService.getExternalOutgoingStudents(params);
      const list = Array.isArray(res?.students) ? res.students : Array.isArray(res?.results) ? res.results : Array.isArray(res) ? res : [];
      setRows(list);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load inter-departmental students.');
    } finally {
      setLoading(false);
    }
  }, [tab, departmentId, academicYear, semester]);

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
      <SectionHeader eyebrow="MINOR / MDC EXCHANGE" title="Inter-Departmental Students" />
      <ChipBar
        options={[
          { value: 'INCOMING', label: 'Incoming Students' },
          { value: 'OUTGOING', label: 'Outgoing Students' },
        ]}
        value={tab}
        onChange={setTab}
      />
      <View style={{ marginVertical: 10 }}>
        <SearchInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search student or subject..." />
      </View>

      {error ? <ErrorBanner message={error} onRetry={loadData} /> : null}

      {loading ? (
        <LoadingState label="Loading inter-departmental records..." />
      ) : filtered.length === 0 ? (
        <EmptyState title={`No ${tab.toLowerCase()} Minor/MDC registrations found`} />
      ) : (
        filtered.map((s, idx) => (
          <Card key={s.id || idx}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                {s.student_name || s.full_name}
              </Text>
              <Badge label={s.paper_type || s.category || 'MINOR/MDC'} tone="emerald" />
            </View>
            <InfoRow label="Home Dept" value={s.home_department_name || s.department_name} />
            <InfoRow label="Offering Dept" value={s.offering_department_name || s.target_department_name} />
            <InfoRow label="Course" value={`${s.subject_code || ''} ${s.subject_name || ''}`} />
          </Card>
        ))
      )}
    </ScrollView>
  );
}
