import React, { useCallback, useEffect, useState } from 'react';
import { Modal, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import apiClient from '../../api/client';
import {
  ActionButton,
  Badge,
  Card,
  ChipBar,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  InputField,
  LoadingState,
  SectionHeader,
} from '../../components/ui/NativeUI';

export default function LateMovementTrackingScreen({ role = 'HOD' }) {
  const isStaffApprover = ['HOD', 'CLASS_TEACHER', 'TEACHER', 'SUBJECT_TEACHER', 'PRINCIPAL'].includes(
    String(role).toUpperCase()
  );
  const canCreate = ['STUDENT', 'PARENT', 'CLASS_TEACHER', 'TEACHER', 'HOD'].includes(
    String(role).toUpperCase()
  );

  const [tab, setTab] = useState('movement'); // movement | late
  const [movementList, setMovementList] = useState([]);
  const [lateList, setLateList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    movement_date: new Date().toISOString().split('T')[0],
    exit_time: '11:30',
    reason: '',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [mvRes, lateRes] = await Promise.all([
        apiClient.get('/attendance/movement-requests/').catch(() => ({ data: [] })),
        apiClient.get('/attendance/late-records/').catch(() => ({ data: [] })),
      ]);
      const mvRows = mvRes?.data?.results || mvRes?.data?.requests || (Array.isArray(mvRes?.data) ? mvRes.data : []);
      const ltRows = lateRes?.data?.results || lateRes?.data?.records || (Array.isArray(lateRes?.data) ? lateRes.data : []);
      setMovementList(Array.isArray(mvRows) ? mvRows : []);
      setLateList(Array.isArray(ltRows) ? ltRows : []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load late & movement records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAction = async (id, action) => {
    try {
      await apiClient.post(`/attendance/movement-requests/${id}/${action}/`);
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.detail || `Could not ${action} request.`);
    }
  };

  const handleCreate = async () => {
    if (!form.reason.trim()) return;
    try {
      setSaving(true);
      await apiClient.post('/attendance/movement-requests/', form);
      setModalOpen(false);
      setForm((f) => ({ ...f, reason: '' }));
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not submit movement request.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
    >
      <SectionHeader
        eyebrow="CAMPUS GATE LOGS"
        title="Late & Movement Tracking"
        rightNode={canCreate ? <ActionButton label="+ New Request" onPress={() => setModalOpen(true)} /> : null}
      />

      <ChipBar
        options={[
          { value: 'movement', label: `Movement (${movementList.length})` },
          { value: 'late', label: `Late Arrivals (${lateList.length})` },
        ]}
        value={tab}
        onChange={setTab}
      />

      {error ? <ErrorBanner message={error} onRetry={loadData} /> : null}

      <View style={{ marginTop: 10 }}>
        {loading ? (
          <LoadingState label="Loading records..." />
        ) : tab === 'movement' ? (
          movementList.length === 0 ? (
            <EmptyState title="No movement requests" />
          ) : (
            movementList.map((m) => {
              const st = String(m.status || 'PENDING').toUpperCase();
              return (
                <Card key={m.id}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                      {m.student_name || 'Student'}
                    </Text>
                    <Badge label={st} tone={st === 'APPROVED' ? 'emerald' : st === 'REJECTED' ? 'rose' : 'amber'} />
                  </View>
                  <InfoRow label="Date & Exit" value={`${m.movement_date || ''} · ${m.exit_time || ''}`} />
                  <InfoRow label="Reason" value={m.reason} />
                  {isStaffApprover && st === 'PENDING' && String(role).toUpperCase() !== 'PRINCIPAL' ? (
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                      <View style={{ flex: 1 }}><ActionButton label="Approve" onPress={() => handleAction(m.id, 'approve')} /></View>
                      <View style={{ flex: 1 }}><ActionButton label="Reject" variant="danger" onPress={() => handleAction(m.id, 'reject')} /></View>
                    </View>
                  ) : null}
                </Card>
              );
            })
          )
        ) : lateList.length === 0 ? (
          <EmptyState title="No late arrival records" />
        ) : (
          lateList.map((l, i) => (
            <Card key={l.id || i}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text }}>
                {l.student_name || 'Student'}
              </Text>
              <InfoRow label="Date" value={l.late_date || l.date} />
              <InfoRow label="Arrival Time" value={l.arrival_time} />
              <InfoRow label="Remarks" value={l.remarks || l.reason} />
            </Card>
          ))
        )}
      </View>

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: '800' }}>Submit Movement Request</Text>
            <TouchableOpacity onPress={() => setModalOpen(false)}><Text style={{ fontSize: 16, fontWeight: '800' }}>✕</Text></TouchableOpacity>
          </View>
          <InputField label="Date (YYYY-MM-DD)" value={form.movement_date} onChangeText={(v) => setForm((f) => ({ ...f, movement_date: v }))} />
          <InputField label="Exit Time (HH:MM)" value={form.exit_time} onChangeText={(v) => setForm((f) => ({ ...f, exit_time: v }))} />
          <InputField label="Reason *" value={form.reason} onChangeText={(v) => setForm((f) => ({ ...f, reason: v }))} multiline />
          <ActionButton label="Submit Request" loading={saving} onPress={handleCreate} />
        </ScrollView>
      </Modal>
    </ScrollView>
  );
}
