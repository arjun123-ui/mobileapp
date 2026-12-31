import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { adminService } from '../../api/adminService';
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
  SelectorField,
} from '../../components/ui/NativeUI';

const ROLE_OPTIONS = [
  { id: 'HOD', label: 'HOD' },
  { id: 'CLASS_TEACHER', label: 'Class Teacher' },
  { id: 'SUBJECT_TEACHER', label: 'Subject Teacher' },
  { id: 'PRINCIPAL', label: 'Principal' },
  { id: 'STUDENT', label: 'Students' },
  { id: 'PARENT', label: 'Parents' },
];
const ALL_ROLE_IDS = ROLE_OPTIONS.map((r) => r.id);

export default function SemesterBatchManagementScreen({ academicLevel = 'UG' }) {
  const [level, setLevel] = useState(academicLevel === 'PG' ? 'PG' : 'UG');
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);

  const maxSemesters = level === 'PG' ? 4 : 8;

  const [batchModal, setBatchModal] = useState({
    open: false,
    mode: 'create',
    id: null,
    name: '',
    start_date: '',
    end_date: '',
    initial_semester: 1,
    roles: [...ALL_ROLE_IDS],
  });

  const [deleteModal, setDeleteModal] = useState({
    open: false,
    loadingImpact: false,
    batch: null,
    students_count: 0,
    classes_count: 0,
    baskets_count: 0,
  });

  const actionLockRef = useRef(false);

  const showMessage = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  };

  const fetchBatches = useCallback(
    async (isPull = false) => {
      try {
        if (isPull) setRefreshing(true);
        else setLoading(true);
        let data;
        try {
          data = await adminService.getBatches({ level });
        } catch (err) {
          if (err?.response?.status === 400 || err?.response?.status === 404) {
            data = await adminService.getBatches();
          } else {
            throw err;
          }
        }
        const rawList = Array.isArray(data?.batches) ? data.batches : [];
        const filtered = rawList.filter((b) =>
          b.level ? String(b.level).toUpperCase() === level : level === 'UG'
        );
        setBatches(filtered);
      } catch (err) {
        showMessage('error', err?.response?.data?.detail || 'Failed to load admission batches.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [level]
  );

  useEffect(() => {
    fetchBatches();
  }, [fetchBatches]);

  const handleSaveBatch = async () => {
    if (actionLockRef.current || submitting) return;
    const trimmedName = batchModal.name.trim();
    if (!trimmedName) {
      showMessage('error', 'Batch name is required.');
      return;
    }

    actionLockRef.current = true;
    setSubmitting(true);
    try {
      if (batchModal.mode === 'create') {
        const res = await adminService.createBatch({
          name: trimmedName,
          level,
          semester_count: maxSemesters,
          start_date: batchModal.start_date,
          end_date: batchModal.end_date,
          initial_semester: Number(batchModal.initial_semester),
          roles: batchModal.roles,
        });
        showMessage('success', res?.message || `Batch '${trimmedName}' created.`);
      } else {
        const res = await adminService.editBatch(batchModal.id, {
          name: trimmedName,
          level,
          start_date: batchModal.start_date,
          end_date: batchModal.end_date,
        });
        showMessage('success', res?.message || `Batch '${trimmedName}' updated.`);
      }
      setBatchModal((prev) => ({ ...prev, open: false }));
      await fetchBatches();
    } catch (err) {
      showMessage('error', err?.response?.data?.detail || 'Could not save admission batch.');
    } finally {
      actionLockRef.current = false;
      setSubmitting(false);
    }
  };

  const handleToggleSemester = async (batch, semItem) => {
    if (!semItem || actionLockRef.current || submitting) return;
    actionLockRef.current = true;
    setSubmitting(true);
    try {
      const nextEnabled = !semItem.enabled;
      const res = await adminService.toggleSemester(batch.id, {
        semester_number: semItem.semester_number,
        enabled: nextEnabled,
        roles: semItem.roles?.length ? semItem.roles : [...ALL_ROLE_IDS],
        start_date: semItem.start_date || new Date().toISOString().split('T')[0],
        level,
      });
      showMessage(
        'success',
        res?.message ||
          `Semester ${semItem.semester_number} ${nextEnabled ? 'enabled' : 'disabled'} for ${batch.name}.`
      );
      await fetchBatches();
    } catch (err) {
      showMessage('error', err?.response?.data?.detail || 'Failed to update semester state.');
    } finally {
      actionLockRef.current = false;
      setSubmitting(false);
    }
  };

  const handleOpenDeleteModal = async (batch) => {
    setDeleteModal({
      open: true,
      loadingImpact: true,
      batch,
      students_count: 0,
      classes_count: 0,
      baskets_count: 0,
    });
    try {
      const data = await adminService.getBatchDeleteImpact(batch.id);
      setDeleteModal((prev) => ({
        ...prev,
        loadingImpact: false,
        students_count: data?.students_count || 0,
        classes_count: data?.classes_count || 0,
        baskets_count: data?.baskets_count || 0,
      }));
    } catch {
      setDeleteModal((prev) => ({ ...prev, loadingImpact: false }));
    }
  };

  const handleConfirmDeleteBatch = async () => {
    if (actionLockRef.current || submitting || !deleteModal.batch) return;
    actionLockRef.current = true;
    setSubmitting(true);
    try {
      const res = await adminService.deleteBatch(deleteModal.batch.id);
      showMessage('success', res?.message || `Batch '${deleteModal.batch.name}' deleted.`);
      setDeleteModal({ open: false, loadingImpact: false, batch: null, students_count: 0, classes_count: 0, baskets_count: 0 });
      await fetchBatches();
    } catch (err) {
      showMessage('error', err?.response?.data?.detail || 'Failed to delete batch.');
    } finally {
      actionLockRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchBatches(true)} />}
    >
      <SectionHeader
        eyebrow="SEMESTER & BATCH CONTROL"
        title={`${level} Batches (${maxSemesters} Sems)`}
        subtitle="Create admission batches and enable active semesters per programme level"
        rightNode={
          <ActionButton
            label="+ Create Batch"
            onPress={() =>
              setBatchModal({
                open: true,
                mode: 'create',
                id: null,
                name: '',
                start_date: '',
                end_date: '',
                initial_semester: 1,
                roles: [...ALL_ROLE_IDS],
              })
            }
          />
        }
      />

      <ChipBar
        options={[
          { value: 'UG', label: 'UG Programme (8 Semesters)' },
          { value: 'PG', label: 'PG Programme (4 Semesters)' },
        ]}
        value={level}
        onChange={setLevel}
      />

      {toast ? (
        <Card
          style={{
            marginTop: 10,
            backgroundColor: toast.type === 'error' ? COLORS.roseBg : COLORS.emeraldBg,
            borderColor: toast.type === 'error' ? COLORS.roseBorder : COLORS.emeraldBorder,
          }}
        >
          <Text
            style={{
              fontSize: 12,
              fontWeight: '700',
              color: toast.type === 'error' ? COLORS.roseText : COLORS.emeraldText,
            }}
          >
            {toast.text}
          </Text>
        </Card>
      ) : null}

      <View style={{ marginTop: 10 }}>
        {loading ? (
          <LoadingState label="Loading admission batches..." />
        ) : batches.length === 0 ? (
          <EmptyState
            title={`No ${level} batches found`}
            message={`Tap '+ Create Batch' to add a ${level} admission batch.`}
          />
        ) : (
          batches.map((batch) => {
            const sems = (Array.isArray(batch.semesters) ? batch.semesters : [])
              .filter((s) => s.semester_number <= maxSemesters)
              .sort((a, b) => a.semester_number - b.semester_number);
            return (
              <Card key={batch.id}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: '800', color: COLORS.text }}>
                      {batch.name}
                    </Text>
                    <Text style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 2 }}>
                      {batch.start_date || '—'} to {batch.end_date || '—'} · {level}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <ActionButton
                      label="Edit"
                      variant="secondary"
                      onPress={() =>
                        setBatchModal({
                          open: true,
                          mode: 'edit',
                          id: batch.id,
                          name: batch.name || '',
                          start_date: batch.start_date || '',
                          end_date: batch.end_date || '',
                          initial_semester: 1,
                          roles: [...ALL_ROLE_IDS],
                        })
                      }
                    />
                    <ActionButton
                      label="Delete"
                      variant="danger"
                      onPress={() => handleOpenDeleteModal(batch)}
                    />
                  </View>
                </View>

                <Text style={styles.semHeading}>Semesters ({sems.length})</Text>
                <View style={styles.semGrid}>
                  {sems.map((s) => (
                    <TouchableOpacity
                      key={s.semester_number}
                      onPress={() => handleToggleSemester(batch, s)}
                      style={[
                        styles.semPill,
                        s.enabled ? styles.semPillActive : styles.semPillLocked,
                      ]}
                    >
                      <Text
                        style={[
                          styles.semPillText,
                          s.enabled ? styles.semPillTextActive : styles.semPillTextLocked,
                        ]}
                      >
                        S{s.semester_number} {s.enabled ? '· ON' : '· OFF'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </Card>
            );
          })
        )}
      </View>

      <Modal visible={batchModal.open} animationType="slide" onRequestClose={() => setBatchModal((p) => ({ ...p, open: false }))}>
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: COLORS.text, marginBottom: 14 }}>
            {batchModal.mode === 'create' ? `Create ${level} Batch` : `Edit ${batchModal.name}`}
          </Text>
          <InputField
            label="Batch Name *"
            value={batchModal.name}
            onChangeText={(v) => setBatchModal((p) => ({ ...p, name: v }))}
            placeholder={level === 'PG' ? '2026-2028' : '2026-2030'}
          />
          <InputField
            label="Start Date (YYYY-MM-DD)"
            value={batchModal.start_date}
            onChangeText={(v) => setBatchModal((p) => ({ ...p, start_date: v }))}
            placeholder="2026-06-01"
          />
          <InputField
            label="End Date (YYYY-MM-DD)"
            value={batchModal.end_date}
            onChangeText={(v) => setBatchModal((p) => ({ ...p, end_date: v }))}
            placeholder="2030-05-31"
          />
          {batchModal.mode === 'create' ? (
            <SelectorField
              label="Initial Active Semester"
              value={String(batchModal.initial_semester)}
              options={Array.from({ length: maxSemesters }, (_, i) => ({
                value: String(i + 1),
                label: `Semester ${i + 1}`,
              }))}
              onChange={(v) => setBatchModal((p) => ({ ...p, initial_semester: Number(v) }))}
            />
          ) : null}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <View style={{ flex: 1 }}>
              <ActionButton
                label="Cancel"
                variant="secondary"
                onPress={() => setBatchModal((p) => ({ ...p, open: false }))}
              />
            </View>
            <View style={{ flex: 1 }}>
              <ActionButton label="Save Batch" loading={submitting} onPress={handleSaveBatch} />
            </View>
          </View>
        </ScrollView>
      </Modal>

      <Modal visible={deleteModal.open} transparent animationType="fade" onRequestClose={() => setDeleteModal((p) => ({ ...p, open: false }))}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: COLORS.text, marginBottom: 6 }}>
              Delete Batch '{deleteModal.batch?.name}'?
            </Text>
            {deleteModal.loadingImpact ? (
              <LoadingState label="Checking impact..." />
            ) : (
              <Text style={{ fontSize: 12, color: COLORS.textMuted, marginBottom: 14 }}>
                Impact: {deleteModal.students_count} student(s), {deleteModal.classes_count} class(es),{' '}
                {deleteModal.baskets_count} basket(s).
              </Text>
            )}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <ActionButton
                  label="Cancel"
                  variant="secondary"
                  onPress={() => setDeleteModal((p) => ({ ...p, open: false }))}
                />
              </View>
              <View style={{ flex: 1 }}>
                <ActionButton
                  label="Confirm Delete"
                  variant="danger"
                  loading={submitting}
                  onPress={handleConfirmDeleteBatch}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  semHeading: { fontSize: 11, fontWeight: '800', color: COLORS.textMuted, marginTop: 12, marginBottom: 8 },
  semGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  semPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  semPillActive: { backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder },
  semPillLocked: { backgroundColor: '#f8fafc', borderColor: COLORS.border },
  semPillText: { fontSize: 11, fontWeight: '800' },
  semPillTextActive: { color: COLORS.primary },
  semPillTextLocked: { color: COLORS.textMuted },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: '#fff', borderRadius: 16, padding: 18 },
});
