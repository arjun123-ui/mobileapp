import React, { useCallback, useEffect, useState } from 'react';
import { Modal, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { hodService } from '../../api/hodService';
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
} from '../../components/ui/NativeUI';

export default function HodAnnouncementsScreen() {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ title: '', message: '', priority: 'NORMAL' });

  const loadNotices = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const data = await hodService.getAnnouncements({ scope: 'hod' });
      setNotices(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load department announcements.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotices();
  }, [loadNotices]);

  const handlePublish = async () => {
    if (!form.title.trim() || !form.message.trim()) return;
    try {
      setSubmitting(true);
      await hodService.createAnnouncement({
        title: form.title.trim(),
        message: form.message.trim(),
        priority: form.priority,
        status: 'PUBLISHED',
      });
      setModalOpen(false);
      setForm({ title: '', message: '', priority: 'NORMAL' });
      await loadNotices();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to publish notice.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadNotices} />}
    >
      <SectionHeader
        eyebrow="DEPARTMENT NOTICES"
        title="HOD Announcements"
        rightNode={<ActionButton label="+ New Notice" onPress={() => setModalOpen(true)} />}
      />

      {error ? <ErrorBanner message={error} onRetry={loadNotices} /> : null}

      {loading ? (
        <LoadingState label="Loading notices..." />
      ) : notices.length === 0 ? (
        <EmptyState title="No announcements" />
      ) : (
        notices.map((n, idx) => (
          <Card key={n.id || idx}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                {n.title}
              </Text>
              <Badge label={n.priority || 'NORMAL'} tone={n.priority === 'URGENT' ? 'rose' : 'slate'} />
            </View>
            <Text style={{ fontSize: 12, color: COLORS.textMuted }}>{n.message}</Text>
          </Card>
        ))
      )}

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: '800' }}>Publish Department Notice</Text>
            <TouchableOpacity onPress={() => setModalOpen(false)}>
              <Text style={{ fontSize: 16, fontWeight: '800' }}>✕</Text>
            </TouchableOpacity>
          </View>
          <InputField label="Title *" value={form.title} onChangeText={(v) => setForm((f) => ({ ...f, title: v }))} />
          <InputField label="Message *" value={form.message} onChangeText={(v) => setForm((f) => ({ ...f, message: v }))} multiline />
          <SelectorField
            label="Priority"
            value={form.priority}
            options={[
              { value: 'NORMAL', label: 'Normal' },
              { value: 'EVENT', label: 'Event' },
              { value: 'URGENT', label: 'Urgent' },
            ]}
            onChange={(v) => setForm((f) => ({ ...f, priority: v }))}
          />
          <ActionButton label="Publish Notice" loading={submitting} onPress={handlePublish} />
        </ScrollView>
      </Modal>
    </ScrollView>
  );
}
