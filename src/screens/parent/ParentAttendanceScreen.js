import React, { useCallback, useEffect, useState } from 'react';
import { Modal, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { parentService } from '../../api/parentService';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  InputField,
  KpiCard,
  LoadingState,
  SectionHeader,
  useOutletContext,
} from '../../components/ui/NativeUI';

export default function ParentAttendanceScreen() {
  const { activeChild } = useOutletContext() || {};
  const todayISO = new Date().toISOString().split('T')[0];

  const [data, setData] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [leaveForm, setLeaveForm] = useState({ from_date: todayISO, to_date: todayISO, reason: '' });

  const loadData = useCallback(async () => {
    if (!activeChild?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      const [att, lvs] = await Promise.all([
        parentService.getAttendance({ student_id: activeChild.id }),
        parentService.getLeaveRequests({ student_id: activeChild.id }).catch(() => []),
      ]);
      setData(att);
      setLeaves(Array.isArray(lvs) ? lvs : []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load attendance.');
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmitLeave = async () => {
    if (!activeChild?.id || !leaveForm.reason.trim()) return;
    try {
      setSaving(true);
      await parentService.submitLeaveRequest({
        student_id: activeChild.id,
        from_date: leaveForm.from_date,
        to_date: leaveForm.to_date,
        reason: leaveForm.reason.trim(),
      });
      setModalOpen(false);
      setLeaveForm((f) => ({ ...f, reason: '' }));
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not submit leave note.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading ward attendance..." />;

  const subjects = Array.isArray(data?.subjects) ? data.subjects : [];
  const overall = data?.overall_percentage ?? data?.attendance_percentage;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}
    >
      <SectionHeader
        eyebrow="ATTENDANCE & LEAVES"
        title="Ward Attendance"
        rightNode={<ActionButton label="+ Leave Note" onPress={() => setModalOpen(true)} />}
      />
      {error ? <ErrorBanner message={error} onRetry={loadData} /> : null}

      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
        <KpiCard
          label="Overall"
          value={overall != null ? `${Number(overall).toFixed(1)}%` : '—'}
          tone={Number(overall || 100) < 75 ? 'rose' : 'emerald'}
        />
        <KpiCard label="Leave Notes" value={leaves.length} />
      </View>

      {subjects.length === 0 ? (
        <EmptyState title="No subject attendance recorded yet" />
      ) : (
        subjects.map((s, i) => (
          <Card key={i}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                {s.subject_name}
              </Text>
              <Badge label={`${Number(s.percentage ?? 0).toFixed(1)}%`} tone={Number(s.percentage ?? 100) < 75 ? 'rose' : 'emerald'} />
            </View>
            <InfoRow label="Present / Total" value={`${s.attended ?? '—'} / ${s.total ?? '—'}`} />
          </Card>
        ))
      )}

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: '800' }}>Submit Parent Leave Note</Text>
            <TouchableOpacity onPress={() => setModalOpen(false)}><Text style={{ fontSize: 16, fontWeight: '800' }}>✕</Text></TouchableOpacity>
          </View>
          <InputField label="From Date" value={leaveForm.from_date} onChangeText={(v) => setLeaveForm((f) => ({ ...f, from_date: v }))} />
          <InputField label="To Date" value={leaveForm.to_date} onChangeText={(v) => setLeaveForm((f) => ({ ...f, to_date: v }))} />
          <InputField label="Reason *" value={leaveForm.reason} onChangeText={(v) => setLeaveForm((f) => ({ ...f, reason: v }))} multiline />
          <ActionButton label="Send Leave Request" loading={saving} onPress={handleSubmitLeave} />
        </ScrollView>
      </Modal>
    </ScrollView>
  );
}
