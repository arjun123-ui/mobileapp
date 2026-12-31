import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { subjectTeacherService } from '../../api/subjectTeacher';
import { useHodStream, useResolvedReadOnly } from '../../context/HodStreamContext';
import { emitAppEvent } from '../../utils/events';
import {
  ActionButton,
  Badge,
  Card,
  ChipBar,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  LoadingState,
  SectionHeader,
} from '../../components/ui/NativeUI';

export default function LeaveManagementScreen({
  academicLevel: propLevel,
  departmentId: propDeptId,
  readOnly = false,
  isPrincipalView = false,
  isPrincipalLeaveConsole = false,
}) {
  const { isPrincipalScope } = useHodStream();
  const effectivePrincipalScope = Boolean(isPrincipalScope || isPrincipalView || isPrincipalLeaveConsole);
  const isReadOnlyMode = useResolvedReadOnly({
    readOnly,
    isPrincipalView: effectivePrincipalScope,
  });

  const [statusFilter, setStatusFilter] = useState('');
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  const loadLeaves = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = {
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(propLevel ? { academic_level: propLevel } : {}),
        ...(propDeptId ? { department_id: propDeptId } : {}),
      };
      const data = effectivePrincipalScope
        ? await subjectTeacherService.getPrincipalLeaveRequests(params)
        : await subjectTeacherService.getHodLeaveRequests(params);
      setRequests(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load leave requests.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, propLevel, propDeptId, effectivePrincipalScope]);

  useEffect(() => {
    loadLeaves();
  }, [loadLeaves]);

  const handleReview = async (id, decision) => {
    if (isReadOnlyMode) return;
    try {
      setBusyId(id);
      await subjectTeacherService.hodReviewLeave(id, decision);
      emitAppEvent('pending-approvals-changed');
      await loadLeaves();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to review leave.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadLeaves} />}
    >
      <SectionHeader eyebrow="LEAVE OVERSIGHT" title="Faculty Leave Management" />

      <ChipBar
        options={[
          { value: '', label: 'All' },
          { value: 'PENDING', label: 'Pending' },
          { value: 'APPROVED', label: 'Approved' },
          { value: 'REJECTED', label: 'Rejected' },
        ]}
        value={statusFilter}
        onChange={setStatusFilter}
      />

      {error ? <ErrorBanner message={error} onRetry={loadLeaves} /> : null}

      <View style={{ marginTop: 10 }}>
        {loading ? (
          <LoadingState label="Loading leave requests..." />
        ) : requests.length === 0 ? (
          <EmptyState title="No leave requests found" />
        ) : (
          requests.map((lv) => {
            const st = String(lv.status || 'PENDING').toUpperCase();
            return (
              <Card key={lv.id}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                    {lv.faculty_name || lv.teacher_name || 'Faculty'}
                  </Text>
                  <Badge
                    label={st}
                    tone={st === 'APPROVED' ? 'emerald' : st === 'REJECTED' ? 'rose' : 'amber'}
                  />
                </View>
                <InfoRow label="Dates" value={`${lv.start_date} → ${lv.end_date}`} />
                <InfoRow label="Type" value={lv.leave_type} />
                <InfoRow label="Reason" value={lv.reason} />
                {!isReadOnlyMode && st === 'PENDING' ? (
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    <View style={{ flex: 1 }}>
                      <ActionButton
                        label="Approve"
                        loading={busyId === lv.id}
                        onPress={() => handleReview(lv.id, 'APPROVED')}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <ActionButton
                        label="Reject"
                        variant="danger"
                        disabled={busyId === lv.id}
                        onPress={() => handleReview(lv.id, 'REJECTED')}
                      />
                    </View>
                  </View>
                ) : null}
              </Card>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}
