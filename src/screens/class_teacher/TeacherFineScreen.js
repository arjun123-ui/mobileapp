import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Modal, RefreshControl, ScrollView, Text, View } from 'react-native';
import apiClient from '../../api/client';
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
  KpiCard,
  LoadingState,
  SectionHeader,
  SelectorField,
} from '../../components/ui/NativeUI';

export default function TeacherFineScreen({
  readOnly = false,
  isPrincipalReadOnly = false,
  canEdit = true,
  departmentId = null,
  academicLevel = '',
  filterContext = null,
}) {
  const isReadOnlyMode = useResolvedReadOnly({ readOnly, isPrincipalReadOnly, canEdit });

  const [fines, setFines] = useState([]);
  const [students, setStudents] = useState([]);
  const [metrics, setMetrics] = useState({ total_issued: 0, outstanding: 0, collected: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    enrollment: '',
    fine_type: 'Late submission',
    reason: '',
    amount: '500',
  });

  const effDeptId = filterContext?.department_id || departmentId || '';
  const effLevel = filterContext?.academic_level || academicLevel || '';

  const loadFines = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = {
        ...(effDeptId ? { department_id: effDeptId } : {}),
        ...(effLevel ? { academic_level: effLevel } : {}),
        ...(filterContext?.semester ? { semester: filterContext.semester } : {}),
      };
      const res = await apiClient.get('/faculty/fines/', { params });
      const list = Array.isArray(res.data?.fines) ? res.data.fines : Array.isArray(res.data) ? res.data : [];
      setFines(list);
      setStudents(Array.isArray(res.data?.students) ? res.data.students : []);
      if (res.data?.metrics) setMetrics(res.data.metrics);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load student fines.');
    } finally {
      setLoading(false);
    }
  }, [effDeptId, effLevel, filterContext?.semester]);

  useEffect(() => {
    loadFines();
  }, [loadFines]);

  const handleIssueFine = async () => {
    if (!form.enrollment || !form.amount) return;
    try {
      setSubmitting(true);
      await apiClient.post('/faculty/fines/', {
        enrollment: Number(form.enrollment),
        fine_type: form.fine_type,
        reason: form.reason,
        amount: Number(form.amount),
      });
      setModalOpen(false);
      await loadFines();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not issue fine.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkPaid = async (id) => {
    try {
      await apiClient.post(`/faculty/fines/${id}/mark-paid/`);
      await loadFines();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to mark paid.');
    }
  };

  const handleDelete = (id) => {
    Alert.alert('Delete Fine', 'Remove this fine record?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/faculty/fines/${id}/`);
            await loadFines();
          } catch (err) {
            setError(err?.response?.data?.detail || 'Could not delete fine.');
          }
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadFines} />}
    >
      <SectionHeader
        eyebrow="DUES & FINES"
        title="Student Fines"
        rightNode={!isReadOnlyMode ? <ActionButton label="+ Issue Fine" onPress={() => setModalOpen(true)} /> : null}
      />
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
        <KpiCard label="Collected" value={`₹${metrics.collected ?? 0}`} tone="emerald" />
        <KpiCard label="Outstanding" value={`₹${metrics.outstanding ?? 0}`} tone="rose" />
      </View>

      {error ? <ErrorBanner message={error} onRetry={loadFines} /> : null}

      {loading ? (
        <LoadingState label="Loading fine records..." />
      ) : fines.length === 0 ? (
        <EmptyState title="No fine records found" />
      ) : (
        fines.map((f) => {
          const isPaid = String(f.status || '').toUpperCase() === 'PAID';
          return (
            <Card key={f.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                  {f.student_name || 'Student'}
                </Text>
                <Badge label={isPaid ? 'PAID' : 'UNPAID'} tone={isPaid ? 'emerald' : 'rose'} />
              </View>
              <InfoRow label="Amount" value={`₹${f.amount}`} />
              <InfoRow label="Type" value={f.fine_type} />
              <InfoRow label="Reason" value={f.reason} />
              {!isReadOnlyMode && !isPaid ? (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                  <View style={{ flex: 1 }}><ActionButton label="Mark Paid" onPress={() => handleMarkPaid(f.id)} /></View>
                  <View style={{ flex: 1 }}><ActionButton label="Delete" variant="danger" onPress={() => handleDelete(f.id)} /></View>
                </View>
              ) : null}
            </Card>
          );
        })
      )}

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', marginBottom: 12 }}>Issue Student Fine</Text>
          <SelectorField
            label="Student"
            value={form.enrollment}
            options={students.map((s) => ({
              value: String(s.enrollment_id || s.id),
              label: `${s.full_name || s.name} (${s.roll_number || '—'})`,
            }))}
            onChange={(v) => setForm((f) => ({ ...f, enrollment: v }))}
          />
          <InputField label="Fine Type" value={form.fine_type} onChangeText={(v) => setForm((f) => ({ ...f, fine_type: v }))} />
          <InputField label="Amount (INR)" value={form.amount} keyboardType="numeric" onChangeText={(v) => setForm((f) => ({ ...f, amount: v }))} />
          <InputField label="Reason" value={form.reason} onChangeText={(v) => setForm((f) => ({ ...f, reason: v }))} multiline />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><ActionButton label="Cancel" variant="secondary" onPress={() => setModalOpen(false)} /></View>
            <View style={{ flex: 1 }}><ActionButton label="Issue Fine" loading={submitting} onPress={handleIssueFine} /></View>
          </View>
        </ScrollView>
      </Modal>
    </ScrollView>
  );
}
