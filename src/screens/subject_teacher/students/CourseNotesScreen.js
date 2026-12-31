import React, { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, Text, View } from 'react-native';
import { subjectTeacherService } from '../../../api/subjectTeacher';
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
  SelectorField,
} from '../../../components/ui/NativeUI';

export default function CourseNotesScreen() {
  const [subjects, setSubjects] = useState([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    subjectTeacherService
      .getSubjectOptions()
      .then((res) => {
        const subs = Array.isArray(res?.subjects) ? res.subjects : [];
        setSubjects(subs);
        if (subs[0]?.assignment_id) setSelectedAssignmentId(String(subs[0].assignment_id));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const loadNotes = useCallback(async () => {
    if (!selectedAssignmentId) return;
    try {
      setLoading(true);
      setError('');
      const res = await subjectTeacherService.getCourseNotes(selectedAssignmentId);
      setNotes(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load course notes.');
    } finally {
      setLoading(false);
    }
  }, [selectedAssignmentId]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const handleDelete = (note) => {
    Alert.alert('Delete Note', `Remove "${note.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await subjectTeacherService.deleteCourseNote(note.id);
            await loadNotes();
          } catch (err) {
            setError(err?.response?.data?.detail || 'Failed to delete note.');
          }
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadNotes} />}
    >
      <SectionHeader eyebrow="STUDY MATERIALS" title="Course Notes" />
      <SelectorField
        label="Subject"
        value={selectedAssignmentId}
        options={subjects.map((s) => ({
          value: String(s.assignment_id),
          label: `${s.subject_code} · ${s.subject_name}`,
        }))}
        onChange={setSelectedAssignmentId}
      />

      {error ? <ErrorBanner message={error} onRetry={loadNotes} /> : null}

      {loading ? (
        <LoadingState label="Loading course notes..." />
      ) : notes.length === 0 ? (
        <EmptyState title="No notes uploaded for this subject" />
      ) : (
        notes.map((n, idx) => (
          <Card key={n.id || idx}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                {n.title}
              </Text>
              <Badge label={n.unit || n.category || 'FILE'} tone="emerald" />
            </View>
            <InfoRow label="Uploaded" value={n.created_at?.slice(0, 10)} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              {n.file_url || n.file ? (
                <View style={{ flex: 1 }}>
                  <ActionButton
                    label="Open File"
                    variant="secondary"
                    onPress={() => openExternalUrl(n.file_url || n.file, n.title)}
                  />
                </View>
              ) : null}
              <View style={{ flex: 1 }}>
                <ActionButton label="Delete" variant="danger" onPress={() => handleDelete(n)} />
              </View>
            </View>
          </Card>
        ))
      )}
    </ScrollView>
  );
}
