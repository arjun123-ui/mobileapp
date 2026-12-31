import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import apiClient from '../../api/client';
import {
  ActionButton,
  Badge,
  Card,
  ChipBar,
  COLORS,
  EmptyState,
  ErrorBanner,
  InputField,
  LoadingState,
  SearchInput,
  SectionHeader,
  SelectorField,
} from '../../components/ui/NativeUI';

const normalizeList = (data) => (Array.isArray(data) ? data : data?.results || []);

export default function PrincipalNoticesScreen() {
  const [academicLevel, setAcademicLevel] = useState('UG');
  const [activeTab, setActiveTab] = useState('sent');
  const [sentNotices, setSentNotices] = useState([]);
  const [inboxNotices, setInboxNotices] = useState([]);
  const [targetingOptions, setTargetingOptions] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [composerOpen, setComposerOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState(null);
  const [form, setForm] = useState({
    title: '',
    message: '',
    priority: 'NORMAL',
    recipient_group: 'COLLEGE_ALL',
    department_id: '',
  });

  const loadNotices = useCallback(
    async (isPull = false) => {
      try {
        if (isPull) setRefreshing(true);
        else setLoading(true);
        setError('');
        const paramsBase = { academic_level: academicLevel };
        const [sentRes, inboxRes, optRes] = await Promise.all([
          apiClient.get('/notifications/', { params: { scope: 'manage', ...paramsBase } }),
          apiClient.get('/notifications/', { params: { scope: 'inbox', ...paramsBase } }),
          apiClient
            .get('/notifications/targeting-options/', { params: paramsBase })
            .catch(() => ({ data: null })),
        ]);
        setSentNotices(normalizeList(sentRes.data));
        setInboxNotices(normalizeList(inboxRes.data));
        setTargetingOptions(optRes.data);
      } catch (err) {
        setError(err?.response?.data?.detail || 'Failed to load announcements.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [academicLevel]
  );

  useEffect(() => {
    loadNotices();
  }, [loadNotices]);

  const handleSave = async () => {
    if (!form.title.trim() || !form.message.trim()) {
      setToast('Title and message are required.');
      return;
    }
    try {
      setSubmitting(true);
      setToast('');
      if (editingNotice) {
        await apiClient.patch(`/notifications/${editingNotice.id}/`, {
          title: form.title.trim(),
          message: form.message.trim(),
          priority: form.priority,
        });
      } else {
        await apiClient.post('/notifications/create-notice/', {
          title: form.title.trim(),
          message: form.message.trim(),
          priority: form.priority,
          academic_level: academicLevel,
          department_id: form.department_id ? Number(form.department_id) : null,
          recipient_groups: [form.recipient_group],
          status: 'PUBLISHED',
        });
      }
      setComposerOpen(false);
      await loadNotices(true);
    } catch (err) {
      setToast(err?.response?.data?.detail || 'Failed to save announcement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (notice) => {
    Alert.alert('Delete Announcement', `Delete "${notice.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/notifications/${notice.id}/`);
            await loadNotices(true);
          } catch (err) {
            setError(err?.response?.data?.detail || 'Could not delete notice.');
          }
        },
      },
    ]);
  };

  const list = (activeTab === 'sent' ? sentNotices : inboxNotices).filter((n) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return `${n.title || ''} ${n.message || ''}`.toLowerCase().includes(q);
  });

  const departments = Array.isArray(targetingOptions?.departments) ? targetingOptions.departments : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadNotices(true)} />}
    >
      <SectionHeader
        eyebrow="COMMUNICATION"
        title="Announcements & Notices"
        rightNode={
          <ActionButton
            label="+ New Notice"
            onPress={() => {
              setEditingNotice(null);
              setToast('');
              setForm({
                title: '',
                message: '',
                priority: 'NORMAL',
                recipient_group: 'COLLEGE_ALL',
                department_id: '',
              });
              setComposerOpen(true);
            }}
          />
        }
      />

      <ChipBar
        options={[
          { value: 'UG', label: 'UG Notices' },
          { value: 'PG', label: 'PG Notices' },
        ]}
        value={academicLevel}
        onChange={setAcademicLevel}
      />

      <View style={{ marginVertical: 8 }}>
        <ChipBar
          options={[
            { value: 'sent', label: `Published (${sentNotices.length})` },
            { value: 'inbox', label: `Inbox (${inboxNotices.length})` },
          ]}
          value={activeTab}
          onChange={setActiveTab}
        />
      </View>

      <View style={{ marginBottom: 10 }}>
        <SearchInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search announcements..." />
      </View>

      {error ? <ErrorBanner message={error} onRetry={() => loadNotices(true)} /> : null}

      {loading ? (
        <LoadingState label="Loading notices..." />
      ) : list.length === 0 ? (
        <EmptyState title="No announcements" message="Create a new announcement to notify students or faculty." />
      ) : (
        list.map((n) => (
          <Card key={n.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                {n.title}
              </Text>
              <Badge
                label={n.priority || 'NORMAL'}
                tone={n.priority === 'URGENT' ? 'rose' : n.priority === 'EVENT' ? 'amber' : 'slate'}
              />
            </View>
            <Text style={{ fontSize: 12, color: COLORS.textMuted, lineHeight: 18 }}>{n.message}</Text>
            {activeTab === 'sent' ? (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <View style={{ flex: 1 }}>
                  <ActionButton
                    label="Edit"
                    variant="secondary"
                    onPress={() => {
                      setEditingNotice(n);
                      setToast('');
                      setForm({
                        title: n.title || '',
                        message: n.message || '',
                        priority: n.priority || 'NORMAL',
                        recipient_group: 'COLLEGE_ALL',
                        department_id: '',
                      });
                      setComposerOpen(true);
                    }}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <ActionButton label="Delete" variant="danger" onPress={() => handleDelete(n)} />
                </View>
              </View>
            ) : null}
          </Card>
        ))
      )}

      <Modal visible={composerOpen} animationType="slide" onRequestClose={() => setComposerOpen(false)}>
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 }}>
            <Text style={{ fontSize: 18, fontWeight: '800' }}>
              {editingNotice ? 'Edit Announcement' : 'Publish Announcement'}
            </Text>
            <TouchableOpacity onPress={() => setComposerOpen(false)}>
              <Text style={{ fontSize: 16, fontWeight: '800' }}>✕</Text>
            </TouchableOpacity>
          </View>
          {toast ? <ErrorBanner message={toast} /> : null}
          <InputField
            label="Title *"
            value={form.title}
            onChangeText={(v) => setForm((f) => ({ ...f, title: v }))}
          />
          <InputField
            label="Message *"
            value={form.message}
            onChangeText={(v) => setForm((f) => ({ ...f, message: v }))}
            multiline
          />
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
          {!editingNotice ? (
            <>
              <SelectorField
                label="Audience"
                value={form.recipient_group}
                options={[
                  { value: 'COLLEGE_ALL', label: 'College-Wide (All Users)' },
                  { value: 'ALL_FACULTY', label: 'All Faculty' },
                  { value: 'ALL_HODS', label: 'All HODs' },
                  { value: 'FULL_DEPARTMENT', label: 'Full Department' },
                  { value: 'DEPT_FACULTY', label: 'Department Faculty' },
                  { value: 'DEPT_STUDENTS', label: 'Department Students' },
                ]}
                onChange={(v) => setForm((f) => ({ ...f, recipient_group: v }))}
              />
              {['FULL_DEPARTMENT', 'DEPT_FACULTY', 'DEPT_STUDENTS'].includes(form.recipient_group) ? (
                <SelectorField
                  label="Target Department"
                  value={form.department_id}
                  options={departments.map((d) => ({ value: String(d.id), label: `${d.name} (${d.code})` }))}
                  onChange={(v) => setForm((f) => ({ ...f, department_id: v }))}
                />
              ) : null}
            </>
          ) : null}
          <ActionButton label="Save & Publish" loading={submitting} onPress={handleSave} />
        </ScrollView>
      </Modal>
    </ScrollView>
  );
}
