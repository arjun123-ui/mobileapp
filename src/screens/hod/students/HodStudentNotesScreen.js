import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { hodService } from '../../../api/hodService';
import { openExternalUrl } from '../../../utils/fileActions';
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
} from '../../../components/ui/NativeUI';

export default function HodStudentNotesScreen({
  academicLevel: propLevel,
  departmentId = null,
  filterContext = null,
}) {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const effLevel = filterContext?.academic_level || propLevel || '';
  const effDept = filterContext?.department_id || departmentId || '';

  const loadNotes = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = {
        ...(effLevel ? { academic_level: effLevel } : {}),
        ...(effDept ? { department_id: effDept } : {}),
        ...(filterContext?.semester ? { semester: filterContext.semester } : {}),
      };
      const data = await hodService.getSubjectNotes(params);
      setNotes(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load course notes.');
    } finally {
      setLoading(false);
    }
  }, [effLevel, effDept, filterContext?.semester]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadNotes} />}
    >
      <SectionHeader eyebrow="COURSE MATERIALS" title="Study Notes & Resources" />
      {error ? <ErrorBanner message={error} onRetry={loadNotes} /> : null}
      {loading ? (
        <LoadingState label="Loading notes..." />
      ) : notes.length === 0 ? (
        <EmptyState title="No notes uploaded yet" />
      ) : (
        notes.map((n, idx) => (
          <Card key={n.id || idx}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                {n.title}
              </Text>
              <Badge label={n.subject_code || 'NOTE'} tone="emerald" />
            </View>
            <InfoRow label="Subject" value={n.subject_name} />
            <InfoRow label="Faculty" value={n.uploaded_by_name || n.teacher_name} />
            {n.file_url || n.file ? (
              <View style={{ marginTop: 8 }}>
                <ActionButton
                  label="Open Attachment"
                  variant="secondary"
                  onPress={() => openExternalUrl(n.file_url || n.file, n.title)}
                />
              </View>
            ) : null}
          </Card>
        ))
      )}
    </ScrollView>
  );
}
