import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { parentService } from '../../api/parentService';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InputField,
  LoadingState,
  SectionHeader,
  SelectorField,
  useOutletContext,
} from '../../components/ui/NativeUI';

export default function ParentTeacherCommunicationScreen() {
  const { activeChild, academicYear } = useOutletContext() || {};
  const [semester, setSemester] = useState(String(activeChild?.semester || 1));
  const [teachers, setTeachers] = useState([]);
  const [activeTeacherId, setActiveTeacherId] = useState('');
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const loadTeachers = useCallback(async () => {
    if (!activeChild?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      const res = await parentService.getCommunicationTeachers({
        student_id: activeChild.id,
        semester: Number(semester),
        ...(academicYear ? { academic_year: academicYear } : {}),
      });
      const list = Array.isArray(res?.teachers) ? res.teachers : Array.isArray(res) ? res : [];
      setTeachers(list);
      if (list[0]?.id && !list.some((t) => String(t.id) === String(activeTeacherId))) {
        setActiveTeacherId(String(list[0].id));
      } else if (list.length === 0) {
        setActiveTeacherId('');
        setMessages([]);
      }
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load assigned teachers.');
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id, semester, academicYear, activeTeacherId]);

  useEffect(() => {
    loadTeachers();
  }, [loadTeachers]);

  const loadThread = useCallback(async () => {
    if (!activeChild?.id || !activeTeacherId) return;
    try {
      const res = await parentService.getConversationMessages(activeTeacherId, {
        student_id: activeChild.id,
        semester: Number(semester),
      });
      setMessages(Array.isArray(res?.messages) ? res.messages : Array.isArray(res) ? res : []);
    } catch {
      setMessages([]);
    }
  }, [activeChild?.id, activeTeacherId, semester]);

  useEffect(() => {
    loadThread();
  }, [loadThread]);

  const handleSend = async () => {
    if (!activeChild?.id || !activeTeacherId || !draft.trim()) return;
    try {
      setSending(true);
      setError('');
      await parentService.sendTeacherMessage({
        teacher_id: Number(activeTeacherId),
        student_id: activeChild.id,
        academic_year: academicYear || undefined,
        semester: Number(semester),
        message: draft.trim(),
      });
      setDraft('');
      await loadThread();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadTeachers} />}
    >
      <SectionHeader eyebrow="FACULTY COMMUNICATION" title="Messages" />
      <SelectorField
        label="Semester"
        value={semester}
        options={[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({ value: String(s), label: `Semester ${s}` }))}
        onChange={setSemester}
      />

      {error ? <ErrorBanner message={error} onRetry={loadTeachers} /> : null}

      <Card>
        <Text style={styles.h}>Assigned Teachers / HOD ({teachers.length})</Text>
        {loading ? (
          <LoadingState label="Loading teachers..." />
        ) : teachers.length === 0 ? (
          <EmptyState title="No faculty found for this semester" />
        ) : (
          teachers.map((t) => {
            const selected = String(t.id) === String(activeTeacherId);
            return (
              <TouchableOpacity
                key={t.id}
                onPress={() => setActiveTeacherId(String(t.id))}
                style={[styles.row, selected && styles.rowActive]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{t.full_name || t.name}</Text>
                  <Text style={styles.sub}>{t.role_label || t.subject_name || t.designation || 'Faculty'}</Text>
                </View>
                {t.unread_count > 0 ? <Badge label={`${t.unread_count}`} tone="amber" /> : null}
              </TouchableOpacity>
            );
          })
        )}
      </Card>

      {activeTeacherId ? (
        <Card>
          <Text style={styles.h}>Conversation Thread</Text>
          {messages.length === 0 ? (
            <EmptyState title="No messages yet" />
          ) : (
            messages.map((m, i) => (
              <View key={m.id || i} style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: COLORS.border }}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: COLORS.primary }}>
                  {m.sender_name || (m.is_from_parent ? 'You' : 'Faculty')}
                </Text>
                <Text style={{ fontSize: 13, color: COLORS.text, marginTop: 2 }}>{m.message || m.text}</Text>
              </View>
            ))
          )}
          <InputField label="Message" value={draft} onChangeText={setDraft} placeholder="Write message to teacher..." multiline />
          <ActionButton label="Send Message" loading={sending} onPress={handleSend} />
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  h: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginBottom: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 6,
  },
  rowActive: { backgroundColor: COLORS.emeraldBg, borderColor: COLORS.primary },
  name: { fontSize: 13, fontWeight: '800', color: COLORS.text },
  sub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
});
