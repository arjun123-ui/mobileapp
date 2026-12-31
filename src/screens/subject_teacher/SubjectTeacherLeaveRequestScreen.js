import React, { useCallback, useEffect, useState } from 'react';
import { Modal, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { subjectTeacherService } from '../../api/subjectTeacher';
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
  SelectorField,
} from '../../components/ui/NativeUI';

export default function SubjectTeacherLeaveRequestScreen() {
  const todayISO = new Date().toISOString().split('T')[0];
  const [balance, setBalance] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    leave_type: 'CASUAL',
    duration_type: 'FULL_DAY',
    from_date: todayISO,
    to_date: todayISO,
    reason: '',
  });

  const loadLeaveData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [bal, hist] = await Promise.all([
        subjectTeacherService.getLeaveBalance(),
        subjectTeacherService.getLeaveHistory(),
      ]);
      setBalance(bal);
      setHistory(Array.isArray(hist) ? hist : []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load leave records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLeaveData();
  }, [loadLeaveData]);

  const handleApply = async () => {
    if (!form.reason.trim()) {
      setError('Leave reason is required.');
      return;
    }
    try {
      setSubmitting(true);
      setError('');
      await subjectTeacherService.submitLeaveRequest({
        leave_type: form.leave_type,
        duration_type: form.duration_type,
        from_date: form.from_date,
        to_date: form.to_date,
        start_date: form.from_date,
        end_date: form.to_date,
        reason: form.reason.trim(),
      });
      setModalOpen(false);
      setForm((f) => ({ ...f, reason: '' }));
      await loadLeaveData();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not submit leave request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadLeaveData} />}
    >
      <SectionHeader
        eyebrow="LEAVE & SUBSTITUTION"
        title="Leave Request"
        rightNode={<ActionButton label="+ Apply Leave" onPress={() => setModalOpen(true)} />}
      />

      {balance ? (
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
          <KpiCard label="Remaining Quota" value={balance.remaining ?? balance.casual_remaining ?? '—'} tone="emerald" />
          <KpiCard label="Used Leaves" value={balance.used ?? balance.total_used ?? '—'} />
        </View>
      ) : null}

      {error ? <ErrorBanner message={error} onRetry={loadLeaveData} /> : null}

      {loading ? (
        <LoadingState label="Loading leave history..." />
      ) : history.length === 0 ? (
        <EmptyState title="No leave requests submitted" />
      ) : (
        history.map((lv, idx) => {
          const st = String(lv.status || 'PENDING').toUpperCase();
          return (
            <Card key={lv.id || idx}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text }}>
                  {lv.leave_type || 'LEAVE'}
                </Text>
                <Badge label={st} tone={st === 'APPROVED' ? 'emerald' : st === 'REJECTED' ? 'rose' : 'amber'} />
              </View>
              <InfoRow label="Dates" value={`${lv.start_date || lv.from_date} → ${lv.end_date || lv.to_date}`} />
              <InfoRow label="Reason" value={lv.reason} />
            </Card>
          );
        })
      )}

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: '800' }}>Apply Faculty Leave</Text>
            <TouchableOpacity onPress={() => setModalOpen(false)}>
              <Text style={{ fontSize: 16, fontWeight: '800' }}>✕</Text>
            </TouchableOpacity>
          </View>
          <SelectorField
            label="Leave Type"
            value={form.leave_type}
            options={[
              { value: 'CASUAL', label: 'Casual Leave' },
              { value: 'MEDICAL', label: 'Medical / Sick Leave' },
              { value: 'DUTY', label: 'Duty Leave' },
            ]}
            onChange={(v) => setForm((f) => ({ ...f, leave_type: v }))}
          />
          <SelectorField
            label="Duration"
            value={form.duration_type}
            options={[
              { value: 'FULL_DAY', label: 'Full Day' },
              { value: 'HALF_DAY', label: 'Half Day' },
            ]}
            onChange={(v) => setForm((f) => ({ ...f, duration_type: v }))}
          />
          <InputField label="From Date (YYYY-MM-DD)" value={form.from_date} onChangeText={(v) => setForm((f) => ({ ...f, from_date: v }))} />
          <InputField label="To Date (YYYY-MM-DD)" value={form.to_date} onChangeText={(v) => setForm((f) => ({ ...f, to_date: v }))} />
          <InputField label="Reason *" value={form.reason} onChangeText={(v) => setForm((f) => ({ ...f, reason: v }))} multiline />
          <ActionButton label="Submit Leave Request" loading={submitting} onPress={handleApply} />
        </ScrollView>
      </Modal>
    </ScrollView>
  );
}
