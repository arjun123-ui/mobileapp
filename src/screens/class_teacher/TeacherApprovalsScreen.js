import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { teacherService } from '../../api/teacherService';
import { emitAppEvent } from '../../utils/events';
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
} from '../../components/ui/NativeUI';

export default function TeacherApprovalsScreen() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadApprovals = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await teacherService.getPendingApprovals();
      setData(res);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load pending approvals.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApprovals();
  }, [loadApprovals]);

  const handleAction = async (item, action) => {
    const id = item.id || item.request_id;
    try {
      setBusyId(id);
      setError('');
      await teacherService.actionApprovalRequest(id, { action, type: item.type });
      setNotice(`Request ${action.toLowerCase()}ed.`);
      emitAppEvent('approvalsUpdated');
      await loadApprovals();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Approval action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const items = Array.isArray(data?.results)
    ? data.results
    : Array.isArray(data?.items)
    ? data.items
    : Array.isArray(data)
    ? data
    : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadApprovals} />}
    >
      <SectionHeader eyebrow="CLASS APPROVALS" title="Pending Approvals" subtitle="Verify student registrations & leave notes" />
      {error ? <ErrorBanner message={error} onRetry={loadApprovals} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      {loading ? (
        <LoadingState label="Loading approval requests..." />
      ) : items.length === 0 ? (
        <EmptyState title="No pending class requests" />
      ) : (
        items.map((item, idx) => {
          const id = item.id || item.request_id || idx;
          return (
            <Card key={id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                  {item.student_name || item.full_name || item.title || 'Student Request'}
                </Text>
                <Badge label={item.type || item.category || 'PENDING'} tone="amber" />
              </View>
              <InfoRow label="Admission / Roll" value={item.admission_number || item.roll_number} />
              <InfoRow label="Details" value={item.reason || item.description || item.subtitle} />
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <View style={{ flex: 1 }}>
                  <ActionButton
                    label="Approve"
                    loading={busyId === id}
                    onPress={() => handleAction(item, 'APPROVE')}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <ActionButton
                    label="Reject"
                    variant="danger"
                    disabled={busyId === id}
                    onPress={() => handleAction(item, 'REJECT')}
                  />
                </View>
              </View>
            </Card>
          );
        })
      )}
    </ScrollView>
  );
}
