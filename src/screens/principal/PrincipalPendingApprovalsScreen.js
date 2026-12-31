import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import principalService from '../../api/principalService';
import { subjectTeacherService } from '../../api/subjectTeacher';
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
  SearchInput,
  SectionHeader,
} from '../../components/ui/NativeUI';

export default function PrincipalPendingApprovalsScreen() {
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [activeTab, setActiveTab] = useState('actionable');
  const [queueItems, setQueueItems] = useState([]);
  const [leaveRecords, setLeaveRecords] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);
  const reqRef = useRef(0);

  const loadData = useCallback(
    async (isPull = false) => {
      const id = ++reqRef.current;
      try {
        if (isPull) setRefreshing(true);
        else setLoading(true);
        setError('');
        const query = levelFilter !== 'ALL' ? { academic_level: levelFilter } : {};
        const [pendingRes, leaveRes] = await Promise.all([
          principalService.getPendingApprovals(query),
          subjectTeacherService.getPrincipalLeaveRequests(query).catch(() => []),
        ]);
        if (id !== reqRef.current) return;
        const arr = Array.isArray(pendingRes) ? pendingRes : pendingRes?.results || [];
        setQueueItems(arr);
        setLeaveRecords(Array.isArray(leaveRes) ? leaveRes : []);
      } catch (err) {
        if (id !== reqRef.current) return;
        setError(err?.response?.data?.detail || 'Failed to load approval queues.');
      } finally {
        if (id === reqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [levelFilter]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDecision = async (item, decision) => {
    try {
      setActionLoadingId(item.id);
      setFeedback(null);
      await principalService.reviewApproval(item.id, decision);
      setQueueItems((prev) => prev.filter((x) => x.id !== item.id));
      emitAppEvent('pending-approvals-changed');
      emitAppEvent('approvalsUpdated');
      setFeedback({ type: 'success', text: `Request ${decision}ed successfully.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err?.response?.data?.detail || `Failed to ${decision}.` });
    } finally {
      setActionLoadingId(null);
    }
  };

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list =
      activeTab === 'leave_history'
        ? leaveRecords
        : activeTab === 'hod_queue'
        ? queueItems.filter((x) => String(x.category || x.type || '').toUpperCase().includes('HOD'))
        : queueItems;
    if (!q) return list;
    return list.filter((x) => JSON.stringify(x).toLowerCase().includes(q));
  }, [activeTab, queueItems, leaveRecords, searchQuery]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadData(true)} />}
    >
      <SectionHeader
        eyebrow="APPROVAL GOVERNANCE"
        title="Pending Approvals"
        subtitle="Review HOD onboarding, faculty leave, and substitution approvals"
      />

      <ChipBar
        options={[
          { value: 'ALL', label: 'All Levels' },
          { value: 'UG', label: 'UG' },
          { value: 'PG', label: 'PG' },
        ]}
        value={levelFilter}
        onChange={setLevelFilter}
      />

      <View style={{ marginVertical: 8 }}>
        <ChipBar
          options={[
            { value: 'actionable', label: `Actionable (${queueItems.length})` },
            { value: 'hod_queue', label: 'HOD Requests' },
            { value: 'leave_history', label: `Leave History (${leaveRecords.length})` },
          ]}
          value={activeTab}
          onChange={setActiveTab}
        />
      </View>

      <View style={{ marginBottom: 10 }}>
        <SearchInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search approvals..." />
      </View>

      {feedback ? (
        <Card
          style={{
            backgroundColor: feedback.type === 'error' ? COLORS.roseBg : COLORS.emeraldBg,
            borderColor: feedback.type === 'error' ? COLORS.roseBorder : COLORS.emeraldBorder,
          }}
        >
          <Text
            style={{
              fontSize: 12,
              fontWeight: '700',
              color: feedback.type === 'error' ? COLORS.roseText : COLORS.emeraldText,
            }}
          >
            {feedback.text}
          </Text>
        </Card>
      ) : null}

      {error ? <ErrorBanner message={error} onRetry={() => loadData(true)} /> : null}

      {loading ? (
        <LoadingState label="Loading queue..." />
      ) : filteredRows.length === 0 ? (
        <EmptyState title="No records found" message="Nothing awaiting action under this filter." />
      ) : (
        filteredRows.map((row) => {
          const status = String(row.status || 'PENDING').toUpperCase();
          return (
            <Card key={row.id || JSON.stringify(row)}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                  {row.title || row.faculty_name || row.full_name || row.applicant_name || 'Request'}
                </Text>
                <Badge
                  label={status}
                  tone={status === 'APPROVED' ? 'emerald' : status === 'REJECTED' ? 'rose' : 'amber'}
                />
              </View>
              <InfoRow label="Department" value={row.department_name || row.department_code || '—'} />
              <InfoRow label="Level" value={row.academic_level || 'UG'} />
              <InfoRow label="Details" value={row.subtitle || row.reason || row.leave_type || '—'} />
              {activeTab !== 'leave_history' ? (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                  <View style={{ flex: 1 }}>
                    <ActionButton
                      label="Approve"
                      loading={actionLoadingId === row.id}
                      onPress={() => handleDecision(row, 'approve')}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <ActionButton
                      label="Reject"
                      variant="danger"
                      disabled={actionLoadingId === row.id}
                      onPress={() => handleDecision(row, 'reject')}
                    />
                  </View>
                </View>
              ) : null}
            </Card>
          );
        })
      )}
    </ScrollView>
  );
}
