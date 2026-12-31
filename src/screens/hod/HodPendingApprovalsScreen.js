import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { hodService } from '../../api/hodService';
import { subjectTeacherService } from '../../api/subjectTeacher';
import { useResolvedReadOnly } from '../../context/HodStreamContext';
import { emitAppEvent } from '../../utils/events';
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
  SectionHeader,
} from '../../components/ui/NativeUI';

export default function HodPendingApprovalsScreen({ readOnly = false, isPrincipalReadOnly = false, isPrincipalView = false, canEdit = true }) {
  const isReadOnlyMode = useResolvedReadOnly({ readOnly, isPrincipalReadOnly, isPrincipalView, canEdit });
  const [approvals, setApprovals] = useState([]);
  const [crossDeptRequests, setCrossDeptRequests] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [selectedTab, setSelectedTab] = useState('REGISTRATION');
  const [deptCode, setDeptCode] = useState('');
  const [editingCode, setEditingCode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [leavesRes, pendRes, crossRes, codeRes] = await Promise.all([
        (isReadOnlyMode
          ? subjectTeacherService.getPrincipalLeaveRequests('PENDING')
          : subjectTeacherService.getHodLeaveRequests('PENDING')
        ).catch(() => []),
        hodService.getPendingTeachers().catch(() => []),
        hodService.getCrossDeptFacultyRequests().catch(() => []),
        hodService.getDepartmentCode().catch(() => ({})),
      ]);
      setLeaveRequests(Array.isArray(leavesRes) ? leavesRes : []);
      setApprovals(Array.isArray(pendRes) ? pendRes : []);
      setCrossDeptRequests(Array.isArray(crossRes) ? crossRes : []);
      if (codeRes?.department_code || codeRes?.code) {
        setDeptCode(codeRes.department_code || codeRes.code);
      }
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load HOD pending approvals.');
    } finally {
      setLoading(false);
    }
  }, [isReadOnlyMode]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveDeptCode = async () => {
    if (isReadOnlyMode || !deptCode.trim()) return;
    try {
      await hodService.updateDepartmentCode(deptCode.trim());
      setEditingCode(false);
      setFeedback('Department Join Code updated.');
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to update department code.');
    }
  };

  const handleTeacherAction = async (id, approve) => {
    try {
      setActionId(id);
      if (approve) await hodService.approveTeacher(id);
      else await hodService.rejectTeacher(id, 'Rejected by HOD');
      emitAppEvent('pending-approvals-changed');
      await loadAll();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not update faculty approval.');
    } finally {
      setActionId(null);
    }
  };

  const handleCrossAction = async (req, approve) => {
    try {
      setActionId(req.assignment_id || req.id);
      await hodService.actionCrossDeptFacultyRequest(
        req.assignment_id || req.id,
        approve ? 'APPROVE' : 'REJECT',
        req.type_key
      );
      emitAppEvent('pending-approvals-changed');
      await loadAll();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not process cross-dept request.');
    } finally {
      setActionId(null);
    }
  };

  const handleLeaveAction = async (lv, decision) => {
    try {
      setActionId(lv.id);
      await subjectTeacherService.hodReviewLeave(lv.id, decision);
      emitAppEvent('pending-approvals-changed');
      await loadAll();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not review leave request.');
    } finally {
      setActionId(null);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAll} />}
    >
      <SectionHeader
        eyebrow="APPROVAL QUEUES"
        title="HOD Pending Approvals"
        subtitle="Manage department join code, faculty registrations, and cross-dept shares"
      />

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Text style={{ fontSize: 11, color: COLORS.textMuted, fontWeight: '700' }}>DEPARTMENT JOIN CODE</Text>
            <Text style={{ fontSize: 18, fontWeight: '900', color: COLORS.primary, marginTop: 2 }}>
              {deptCode || '—'}
            </Text>
          </View>
          {!isReadOnlyMode ? (
            <ActionButton
              label={editingCode ? 'Cancel' : 'Edit Code'}
              variant="secondary"
              onPress={() => setEditingCode((v) => !v)}
            />
          ) : null}
        </View>
        {editingCode ? (
          <View style={{ marginTop: 10 }}>
            <InputField label="New Join Code" value={deptCode} onChangeText={setDeptCode} autoCapitalize="characters" />
            <ActionButton label="Save Join Code" onPress={handleSaveDeptCode} />
          </View>
        ) : null}
      </Card>

      <ChipBar
        options={[
          { value: 'REGISTRATION', label: `Teachers (${approvals.length})` },
          { value: 'CROSS_DEPT', label: `Cross-Dept (${crossDeptRequests.length})` },
          { value: 'LEAVES', label: `Leaves (${leaveRequests.length})` },
        ]}
        value={selectedTab}
        onChange={setSelectedTab}
      />

      {error ? <ErrorBanner message={error} onRetry={loadAll} /> : null}
      {feedback ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder, marginTop: 8 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{feedback}</Text>
        </Card>
      ) : null}

      <View style={{ marginTop: 10 }}>
        {loading ? (
          <LoadingState label="Loading approval queues..." />
        ) : selectedTab === 'REGISTRATION' ? (
          approvals.length === 0 ? (
            <EmptyState title="No pending teacher registrations" />
          ) : (
            approvals.map((a) => (
              <Card key={a.id}>
                <Text style={styles.title}>{a.full_name || a.name || a.username}</Text>
                <Text style={styles.sub}>{a.email} · {a.employee_id || ''}</Text>
                {!isReadOnlyMode ? (
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    <View style={{ flex: 1 }}><ActionButton label="Approve" loading={actionId === a.id} onPress={() => handleTeacherAction(a.id, true)} /></View>
                    <View style={{ flex: 1 }}><ActionButton label="Reject" variant="danger" onPress={() => handleTeacherAction(a.id, false)} /></View>
                  </View>
                ) : null}
              </Card>
            ))
          )
        ) : selectedTab === 'CROSS_DEPT' ? (
          crossDeptRequests.length === 0 ? (
            <EmptyState title="No cross-department sharing requests" />
          ) : (
            crossDeptRequests.map((r) => {
              const id = r.assignment_id || r.id;
              return (
                <Card key={id}>
                  <Text style={styles.title}>{r.subject_name || r.subject_code}</Text>
                  <Text style={styles.sub}>Faculty: {r.teacher_name || 'TBA'} · {r.target_department_name || ''}</Text>
                  {!isReadOnlyMode ? (
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                      <View style={{ flex: 1 }}><ActionButton label="Approve" loading={actionId === id} onPress={() => handleCrossAction(r, true)} /></View>
                      <View style={{ flex: 1 }}><ActionButton label="Reject" variant="danger" onPress={() => handleCrossAction(r, false)} /></View>
                    </View>
                  ) : null}
                </Card>
              );
            })
          )
        ) : leaveRequests.length === 0 ? (
          <EmptyState title="No pending leave requests" />
        ) : (
          leaveRequests.map((lv) => (
            <Card key={lv.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={styles.title}>{lv.faculty_name || 'Faculty'}</Text>
                <Badge label={lv.leave_type || 'LEAVE'} tone="amber" />
              </View>
              <Text style={styles.sub}>{lv.start_date} to {lv.end_date} · {lv.reason}</Text>
              {!isReadOnlyMode ? (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                  <View style={{ flex: 1 }}><ActionButton label="Approve" loading={actionId === lv.id} onPress={() => handleLeaveAction(lv, 'APPROVED')} /></View>
                  <View style={{ flex: 1 }}><ActionButton label="Reject" variant="danger" onPress={() => handleLeaveAction(lv, 'REJECTED')} /></View>
                </View>
              ) : null}
            </Card>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  sub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
});
