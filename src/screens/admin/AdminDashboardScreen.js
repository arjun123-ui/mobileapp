import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { adminService } from '../../api/adminService';
import apiClient from '../../api/client';
import { useLocation, useNavigate } from '../../navigation/RouterContext';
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
} from '../../components/ui/NativeUI';

export default function AdminDashboardScreen({ focusPrincipals = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const isPrincipalsRoute = focusPrincipals || location.pathname.includes('/admin/principals');

  const [principals, setPrincipals] = useState([]);
  const [registeredPrincipals, setRegisteredPrincipals] = useState([]);
  const [batchStats, setBatchStats] = useState({ total: 0, activeSemesters: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingPrincipal, setCreatingPrincipal] = useState(false);
  const [createError, setCreateError] = useState('');
  const [principalForm, setPrincipalForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    username: '',
    phone_number: '',
    employee_id: '',
    designation: 'Principal',
    qualification: '',
    password: '',
    confirm_password: '',
  });

  const loadDashboardData = async (isPull = false) => {
    try {
      if (isPull) setRefreshing(true);
      else setLoading(true);
      setFeedback({ type: '', message: '' });

      const [pendingList, allPrincipalsList, batchRes] = await Promise.all([
        adminService.getPendingPrincipals().catch(() => []),
        adminService.getPrincipals().catch(() => []),
        apiClient
          .get('/academics/admin-batches/?show_archived=false')
          .catch(() => ({ data: { batches: [] } })),
      ]);

      setPrincipals(Array.isArray(pendingList) ? pendingList : []);
      setRegisteredPrincipals(Array.isArray(allPrincipalsList) ? allPrincipalsList : []);

      const batches = batchRes.data?.batches || [];
      const activeSemCount = batches.reduce(
        (acc, b) => acc + (b.active_semesters?.length || 0),
        0
      );
      setBatchStats({ total: batches.length, activeSemesters: activeSemCount });
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err?.response?.data?.detail ||
          'Failed to load Admin Dashboard data. Ensure you are logged in as ADMIN.',
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const handleCreatePrincipal = async () => {
    setCreateError('');
    if (!principalForm.first_name.trim() || !principalForm.email.trim()) {
      setCreateError('First name and email are required.');
      return;
    }
    if (principalForm.password !== principalForm.confirm_password) {
      setCreateError('Passwords do not match.');
      return;
    }
    if (principalForm.password.length < 8) {
      setCreateError('Initial password must be at least 8 characters.');
      return;
    }

    try {
      setCreatingPrincipal(true);
      const res = await adminService.createPrincipal({
        first_name: principalForm.first_name.trim(),
        last_name: principalForm.last_name.trim(),
        email: principalForm.email.trim().toLowerCase(),
        username: principalForm.username.trim() || principalForm.email.trim().toLowerCase(),
        phone_number: principalForm.phone_number.trim(),
        employee_id: principalForm.employee_id.trim(),
        designation: principalForm.designation.trim() || 'Principal',
        qualification: principalForm.qualification.trim(),
        password: principalForm.password,
        confirm_password: principalForm.confirm_password,
      });
      setShowCreateModal(false);
      setPrincipalForm({
        first_name: '',
        last_name: '',
        email: '',
        username: '',
        phone_number: '',
        employee_id: '',
        designation: 'Principal',
        qualification: '',
        password: '',
        confirm_password: '',
      });
      setFeedback({
        type: 'success',
        message:
          res?.message ||
          'Principal account registered and activated. They can sign in and change their password anytime.',
      });
      await loadDashboardData();
    } catch (err) {
      const resData = err?.response?.data;
      if (typeof resData === 'string') setCreateError(resData);
      else if (resData?.detail) setCreateError(resData.detail);
      else if (resData && typeof resData === 'object') {
        const firstKey = Object.keys(resData)[0];
        const firstVal = resData[firstKey];
        setCreateError(
          `${firstKey.replace(/_/g, ' ')}: ${Array.isArray(firstVal) ? firstVal.join(' ') : String(firstVal)}`
        );
      } else {
        setCreateError('Failed to register Principal account.');
      }
    } finally {
      setCreatingPrincipal(false);
    }
  };

  const handleApprove = async (pk, username) => {
    try {
      setActionId(pk);
      await adminService.approvePrincipal(pk);
      setFeedback({
        type: 'success',
        message: `Principal account '${username}' approved successfully.`,
      });
      setPrincipals((prev) => prev.filter((p) => p.id !== pk));
      await loadDashboardData(true);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || err?.response?.data?.detail || 'Approval failed.',
      });
    } finally {
      setActionId(null);
    }
  };

  const handleReject = (pk, username) => {
    Alert.alert('Reject Principal', `Reject account '${username}'?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reject',
        style: 'destructive',
        onPress: async () => {
          try {
            setActionId(pk);
            await adminService.rejectPrincipal(pk, 'Credentials could not be verified.');
            setFeedback({ type: 'success', message: `Principal '${username}' rejected.` });
            setPrincipals((prev) => prev.filter((p) => p.id !== pk));
          } catch (err) {
            setFeedback({
              type: 'error',
              message: err?.response?.data?.detail || 'Rejection failed.',
            });
          } finally {
            setActionId(null);
          }
        },
      },
    ]);
  };

  if (loading) {
    return <LoadingState label="Loading Admin Portal..." />;
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadDashboardData(true)} />}
    >
      <SectionHeader
        eyebrow="INSTITUTIONAL ADMIN"
        title={isPrincipalsRoute ? 'Principal Accounts & Approvals' : 'System Admin Dashboard'}
        subtitle="Manage Principal registrations and active semester batches"
        rightNode={
          <ActionButton
            label="+ Add Principal"
            onPress={() => {
              setCreateError('');
              setShowCreateModal(true);
            }}
          />
        }
      />

      {feedback.message ? (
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
            {feedback.message}
          </Text>
        </Card>
      ) : null}

      <View style={styles.kpiRow}>
        <KpiCard label="Registered Principals" value={registeredPrincipals.length} tone="emerald" />
        <KpiCard label="Pending Approvals" value={principals.length} tone="amber" />
        <KpiCard label="Active Batches" value={batchStats.total} />
        <KpiCard label="Active Semesters" value={batchStats.activeSemesters} tone="emerald" />
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
        <View style={{ flex: 1 }}>
          <ActionButton
            label="Manage Batches & Semesters"
            variant="secondary"
            onPress={() => navigate('/admin/semester-control')}
          />
        </View>
        <View style={{ flex: 1 }}>
          <ActionButton
            label="Refresh"
            variant="secondary"
            onPress={() => loadDashboardData(true)}
          />
        </View>
      </View>

      <Card>
        <Text style={styles.cardHeading}>Pending Principal Approvals ({principals.length})</Text>
        {principals.length === 0 ? (
          <EmptyState
            title="No pending applications"
            message="All Principal verification requests have been handled."
          />
        ) : (
          principals.map((p) => (
            <View key={p.id} style={styles.rowBox}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>
                  {p.full_name || `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.username}
                </Text>
                <Text style={styles.rowSub}>{p.email || p.username}</Text>
                {p.employee_id ? <Text style={styles.rowSub}>ID: {p.employee_id}</Text> : null}
              </View>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
                <View style={{ flex: 1 }}>
                  <ActionButton
                    label="Approve"
                    disabled={actionId === p.id}
                    loading={actionId === p.id}
                    onPress={() => handleApprove(p.id, p.username || p.email)}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <ActionButton
                    label="Reject"
                    variant="danger"
                    disabled={actionId === p.id}
                    onPress={() => handleReject(p.id, p.username || p.email)}
                  />
                </View>
              </View>
            </View>
          ))
        )}
      </Card>

      <Card>
        <Text style={styles.cardHeading}>
          Registered Principal Accounts ({registeredPrincipals.length})
        </Text>
        {registeredPrincipals.length === 0 ? (
          <EmptyState
            title="No Principal accounts"
            message="Tap '+ Add Principal' above to create an active Principal account."
          />
        ) : (
          registeredPrincipals.map((p) => (
            <View key={p.id} style={styles.rowBox}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.rowTitle}>
                  {p.full_name || `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.username}
                </Text>
                <Badge
                  label={p.is_active !== false ? 'ACTIVE' : 'INACTIVE'}
                  tone={p.is_active !== false ? 'emerald' : 'slate'}
                />
              </View>
              <InfoRow label="Email" value={p.email} />
              <InfoRow label="Employee ID" value={p.employee_id} />
              <InfoRow label="Designation" value={p.designation || 'Principal'} />
            </View>
          ))
        )}
      </Card>

      <Modal visible={showCreateModal} animationType="slide" onRequestClose={() => setShowCreateModal(false)}>
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18, paddingBottom: 40 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: COLORS.text }}>
              Register Principal Account
            </Text>
            <TouchableOpacity onPress={() => setShowCreateModal(false)}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: COLORS.textMuted }}>✕</Text>
            </TouchableOpacity>
          </View>

          {createError ? <ErrorBanner message={createError} /> : null}

          <InputField
            label="First Name *"
            value={principalForm.first_name}
            onChangeText={(v) => setPrincipalForm((s) => ({ ...s, first_name: v }))}
            placeholder="e.g. Rajesh"
          />
          <InputField
            label="Last Name"
            value={principalForm.last_name}
            onChangeText={(v) => setPrincipalForm((s) => ({ ...s, last_name: v }))}
            placeholder="e.g. Nair"
          />
          <InputField
            label="Official Email *"
            value={principalForm.email}
            onChangeText={(v) => setPrincipalForm((s) => ({ ...s, email: v }))}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="principal@chmmcollege.edu"
          />
          <InputField
            label="Username (optional)"
            value={principalForm.username}
            onChangeText={(v) => setPrincipalForm((s) => ({ ...s, username: v }))}
            autoCapitalize="none"
          />
          <InputField
            label="Phone Number"
            value={principalForm.phone_number}
            onChangeText={(v) => setPrincipalForm((s) => ({ ...s, phone_number: v }))}
            keyboardType="phone-pad"
          />
          <InputField
            label="Employee ID"
            value={principalForm.employee_id}
            onChangeText={(v) => setPrincipalForm((s) => ({ ...s, employee_id: v }))}
          />
          <InputField
            label="Qualification"
            value={principalForm.qualification}
            onChangeText={(v) => setPrincipalForm((s) => ({ ...s, qualification: v }))}
          />
          <InputField
            label="Initial Password (min 8 chars) *"
            value={principalForm.password}
            onChangeText={(v) => setPrincipalForm((s) => ({ ...s, password: v }))}
            secureTextEntry
          />
          <InputField
            label="Confirm Password *"
            value={principalForm.confirm_password}
            onChangeText={(v) => setPrincipalForm((s) => ({ ...s, confirm_password: v }))}
            secureTextEntry
          />

          <ActionButton
            label="Create Principal Account"
            loading={creatingPrincipal}
            onPress={handleCreatePrincipal}
          />
        </ScrollView>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  cardHeading: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginBottom: 10 },
  rowBox: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  rowTitle: { fontSize: 13, fontWeight: '800', color: COLORS.text },
  rowSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
});
