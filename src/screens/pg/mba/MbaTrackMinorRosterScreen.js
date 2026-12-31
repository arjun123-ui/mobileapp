import React, { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import mbaBasketService from '../../../api/pg/mbaBasketService';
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
} from '../../../components/ui/NativeUI';

export default function MbaTrackMinorRosterScreen({ batch = '', semester = 3 }) {
  const [viewTab, setViewTab] = useState('MAJOR');
  const [searchQuery, setSearchQuery] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadRoster = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await mbaBasketService.getTrackRoster({
        ...(batch ? { batch } : {}),
        ...(semester ? { semester } : {}),
      });
      setData(res);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Unable to load MBA track & minor roster.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoster();
  }, [batch, semester]);

  const rows = viewTab === 'MAJOR' ? data?.major_roster || [] : data?.minor_roster || [];
  const filtered = rows.filter((r) => !searchQuery || JSON.stringify(r).toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadRoster} />}
    >
      <SectionHeader eyebrow="PG MBA SPECIALIZATION" title="Track & Cross-Track Minor Roster" />
      <ChipBar
        options={[
          { value: 'MAJOR', label: 'Major Track' },
          { value: 'MINOR', label: 'Minor Electives' },
        ]}
        value={viewTab}
        onChange={setViewTab}
      />
      <View style={{ marginVertical: 10 }}>
        <SearchInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search student or track..." />
      </View>
      {error ? <ErrorBanner message={error} onRetry={loadRoster} /> : null}
      {loading ? (
        <LoadingState label="Loading MBA track roster..." />
      ) : filtered.length === 0 ? (
        <EmptyState title="No registered students in this view yet" />
      ) : (
        filtered.map((r, idx) => (
          <Card key={r.student_id || idx}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                {r.student_name || r.full_name}
              </Text>
              <Badge label={r.major_track_code || r.track_code || 'TRACK'} tone="emerald" />
            </View>
            <InfoRow label="Admission / Roll" value={`${r.admission_number || '—'} · ${r.roll_number || '—'}`} />
            <InfoRow label="Selected Minors" value={Array.isArray(r.minor_subjects) ? r.minor_subjects.map((m) => m.code || m.name).join(', ') : r.minor_subject_name || '—'} />
          </Card>
        ))
      )}
    </ScrollView>
  );
}
