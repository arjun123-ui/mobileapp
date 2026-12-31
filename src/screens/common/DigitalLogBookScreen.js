import React, { useCallback, useEffect, useState } from 'react';
import { Modal, RefreshControl, ScrollView, Text, View } from 'react-native';
import { logbookService } from '../../api/logbookService';
import { useResolvedReadOnly } from '../../context/HodStreamContext';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  InputField,
  LoadingState,
  SearchInput,
  SectionHeader,
} from '../../components/ui/NativeUI';

export default function DigitalLogBookScreen({
  role = 'SUBJECT_TEACHER',
  scope = null,
  readOnly = false,
  departmentId = null,
  academicLevel = '',
}) {
  const isReadOnlyMode = useResolvedReadOnly({ readOnly });
  const effScope = scope || role;
  const allowEdit = !isReadOnlyMode && String(effScope).toUpperCase() === 'SUBJECT_TEACHER';

  const [entries, setEntries] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [topicText, setTopicText] = useState('');
  const [saving, setSaving] = useState(false);

  const loadLogBook = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = {
        scope: effScope,
        ...(departmentId ? { department_id: departmentId } : {}),
        ...(academicLevel ? { academic_level: academicLevel } : {}),
      };
      const res = await logbookService.getLogBookEntries(params);
      const list = Array.isArray(res?.entries) ? res.entries : Array.isArray(res?.results) ? res.results : Array.isArray(res) ? res : [];
      setEntries(list);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load Digital Log Book.');
    } finally {
      setLoading(false);
    }
  }, [effScope, departmentId, academicLevel]);

  useEffect(() => {
    loadLogBook();
  }, [loadLogBook]);

  const handleSaveTopic = async () => {
    if (!editing?.id) return;
    try {
      setSaving(true);
      await logbookService.updateLogBookEntry(
        editing.id,
        { topic_covered: topicText.trim(), topics_covered: topicText.trim() },
        { scope: effScope }
      );
      setEditing(null);
      await loadLogBook();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not update logbook topic.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = entries.filter((e) => !searchQuery || JSON.stringify(e).toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadLogBook} />}
    >
      <SectionHeader eyebrow="TEACHING LOG BOOK" title="Digital Log Book" subtitle={`Scope: ${effScope}`} />
      <SearchInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search subject, faculty, or topic..." />
      {error ? <ErrorBanner message={error} onRetry={loadLogBook} /> : null}

      <View style={{ marginTop: 10 }}>
        {loading ? (
          <LoadingState label="Loading log book..." />
        ) : filtered.length === 0 ? (
          <EmptyState title="No logbook entries recorded" />
        ) : (
          filtered.map((item, idx) => (
            <Card key={item.id || idx}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                  {item.subject_name || item.subject_code}
                </Text>
                <Badge label={`P${item.period_number || '—'}`} tone="emerald" />
              </View>
              <InfoRow label="Date" value={item.date || item.session_date} />
              <InfoRow label="Faculty" value={item.faculty_name || item.teacher_name} />
              <InfoRow label="Topic Covered" value={item.topic_covered || item.topics_covered || 'Pending entry'} />
              {allowEdit ? (
                <View style={{ marginTop: 8 }}>
                  <ActionButton
                    label="Edit Topic Covered"
                    variant="secondary"
                    onPress={() => {
                      setEditing(item);
                      setTopicText(item.topic_covered || item.topics_covered || '');
                    }}
                  />
                </View>
              ) : null}
            </Card>
          ))
        )}
      </View>

      <Modal visible={Boolean(editing)} transparent animationType="fade" onRequestClose={() => setEditing(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'center', padding: 18 }}>
          <Card>
            <Text style={{ fontSize: 16, fontWeight: '800', marginBottom: 8 }}>Edit Topic Covered</Text>
            <InputField label="Topics / Notes" value={topicText} onChangeText={setTopicText} multiline />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}><ActionButton label="Cancel" variant="secondary" onPress={() => setEditing(null)} /></View>
              <View style={{ flex: 1 }}><ActionButton label="Save" loading={saving} onPress={handleSaveTopic} /></View>
            </View>
          </Card>
        </View>
      </Modal>
    </ScrollView>
  );
}
