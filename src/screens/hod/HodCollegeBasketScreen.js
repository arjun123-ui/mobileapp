import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { hodService, manualCreateSubject } from '../../api/hodService';
import { useHodStream } from '../../context/HodStreamContext';
import { emitAppEvent } from '../../utils/events';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InputField,
  LoadingState,
  SearchInput,
  SectionHeader,
  SelectorField,
} from '../../components/ui/NativeUI';

export default function HodCollegeBasketScreen() {
  const {
    isEnglishDept,
    activeCourse,
    activeStream,
    hasAssignedDepartment,
    deptAssignmentChecked,
    isPrincipalScope,
  } = useHodStream();

  const [baskets, setBaskets] = useState([]);
  const [adminBatches, setAdminBatches] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState('ALL');
  const [selectedSem, setSelectedSem] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [newForm, setNewForm] = useState({
    admission_batch: '',
    semester: '1',
    curriculum_scheme: '2024 scheme',
    code: '',
    name: '',
    credits: '4',
  });

  const [editingSubject, setEditingSubject] = useState(null);
  const [editForm, setEditForm] = useState({ item_id: null, code: '', name: '', credits: '4' });

  const loadMasterCatalog = useCallback(async () => {
    if (deptAssignmentChecked && !hasAssignedDepartment && !isPrincipalScope) {
      setLoading(false);
      setBaskets([]);
      return;
    }
    try {
      setLoading(true);
      setError('');
      const params = {
        ...(isEnglishDept && activeCourse?.id ? { course_id: activeCourse.id } : {}),
        ...(isEnglishDept && activeStream ? { stream: activeStream } : {}),
      };
      const [catRes, govRes] = await Promise.all([
        hodService.getCollegeCatalogue(params),
        hodService.getHodEnabledGovernance(params),
      ]);
      const rawBaskets = Array.isArray(catRes) ? catRes : catRes?.baskets || catRes?.results || [];
      setBaskets(rawBaskets);
      setAdminBatches(Array.isArray(govRes) ? govRes : []);
      if (Array.isArray(govRes) && govRes[0]?.name && !newForm.admission_batch) {
        setNewForm((f) => ({ ...f, admission_batch: govRes[0].name }));
      }
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load College Basket.');
    } finally {
      setLoading(false);
    }
  }, [deptAssignmentChecked, hasAssignedDepartment, isPrincipalScope, isEnglishDept, activeCourse?.id, activeStream]);

  useEffect(() => {
    loadMasterCatalog();
  }, [loadMasterCatalog]);

  const filteredBaskets = useMemo(() => {
    return baskets.filter((b) => {
      const bBatch = b.admission_batch || b.academic_year_name || '';
      const bSem = String(b.semester_number || b.semester || '');
      if (selectedBatch !== 'ALL' && bBatch !== selectedBatch) return false;
      if (selectedSem !== 'ALL' && bSem !== selectedSem) return false;
      return true;
    });
  }, [baskets, selectedBatch, selectedSem]);

  const handleAddSubject = async () => {
    if (!newForm.code.trim() || !newForm.name.trim() || !newForm.admission_batch) {
      setError('Batch, subject code, and subject name are required.');
      return;
    }
    try {
      setActionLoading(true);
      await manualCreateSubject({
        admission_batch: newForm.admission_batch,
        semester: newForm.semester,
        curriculum_scheme: newForm.curriculum_scheme,
        code: newForm.code.trim().toUpperCase(),
        name: newForm.name.trim(),
        credits: Number(newForm.credits) || 4,
        ...(isEnglishDept && activeCourse?.id ? { course_id: activeCourse.id } : {}),
        ...(isEnglishDept && activeStream ? { stream: activeStream } : {}),
      });
      setShowAddModal(false);
      setNewForm((f) => ({ ...f, code: '', name: '' }));
      setFeedback('Subject added to College Basket.');
      emitAppEvent('basket-catalogue-changed');
      await loadMasterCatalog();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to add subject.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editForm.item_id || !editForm.code.trim() || !editForm.name.trim()) return;
    try {
      setActionLoading(true);
      await hodService.updateCollegeCatalogueItem(editForm.item_id, {
        code: editForm.code.trim().toUpperCase(),
        name: editForm.name.trim(),
        credits: Number(editForm.credits) || 4,
      });
      setEditingSubject(null);
      setFeedback('Subject updated.');
      emitAppEvent('basket-catalogue-changed');
      await loadMasterCatalog();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to update subject.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteSubject = (item) => {
    Alert.alert('Remove Subject', `Remove ${item.code || ''} ${item.name || ''} from College Basket?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await hodService.removeSubjectFromBasket(item.id || item.item_id);
            emitAppEvent('basket-catalogue-changed');
            await loadMasterCatalog();
          } catch (err) {
            setError(err?.response?.data?.detail || 'Could not remove subject.');
          }
        },
      },
    ]);
  };

  if (deptAssignmentChecked && !hasAssignedDepartment && !isPrincipalScope) {
    return (
      <View style={{ flex: 1, padding: 16, backgroundColor: COLORS.bg }}>
        <ErrorBanner message="No department assigned to your HOD account yet." />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadMasterCatalog} />}
    >
      <SectionHeader
        eyebrow="COLLEGE CATALOGUE"
        title="College Basket"
        subtitle="Manage master pool subjects per batch & semester"
        rightNode={
          !isPrincipalScope ? (
            <ActionButton label="+ Add Subject" onPress={() => setShowAddModal(true)} />
          ) : null
        }
      />

      <SelectorField
        label="Admission Batch"
        value={selectedBatch}
        options={[
          { value: 'ALL', label: 'All Batches' },
          ...adminBatches.map((b) => ({ value: b.name, label: b.name })),
        ]}
        onChange={setSelectedBatch}
      />
      <SelectorField
        label="Semester"
        value={selectedSem}
        options={[
          { value: 'ALL', label: 'All Semesters' },
          ...[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({ value: String(s), label: `Semester ${s}` })),
        ]}
        onChange={setSelectedSem}
      />
      <SearchInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search code or subject name..." />

      {error ? <ErrorBanner message={error} onRetry={loadMasterCatalog} /> : null}
      {feedback ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder, marginTop: 8 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{feedback}</Text>
        </Card>
      ) : null}

      <View style={{ marginTop: 10 }}>
        {loading ? (
          <LoadingState label="Loading College Basket..." />
        ) : filteredBaskets.length === 0 ? (
          <EmptyState title="No basket entries found" />
        ) : (
          filteredBaskets.map((basket, idx) => {
            const items = (basket.items || basket.subjects || []).filter((it) => {
              const q = searchQuery.trim().toLowerCase();
              if (!q) return true;
              const code = String(it.code || it.subject_code || '').toLowerCase();
              const name = String(it.name || it.subject_name || '').toLowerCase();
              return code.includes(q) || name.includes(q);
            });
            return (
              <Card key={basket.id || idx}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.primary }}>
                    {basket.admission_batch || basket.academic_year_name} · Sem {basket.semester_number || basket.semester}
                  </Text>
                  <Badge label={`${items.length} papers`} tone="emerald" />
                </View>
                {items.map((it) => {
                  const code = it.code || it.subject_code;
                  const name = it.name || it.subject_name;
                  const credits = it.credits ?? it.subject_credits ?? 4;
                  const itemId = it.id || it.item_id;
                  return (
                    <View key={itemId || `${code}-${name}`} style={styles.subRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.subCode}>{code} ({credits} cr)</Text>
                        <Text style={styles.subName}>{name}</Text>
                      </View>
                      {!isPrincipalScope && itemId ? (
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <TouchableOpacity
                            onPress={() => {
                              setEditingSubject(it);
                              setEditForm({
                                item_id: itemId,
                                code: String(code || ''),
                                name: String(name || ''),
                                credits: String(credits || 4),
                              });
                            }}
                          >
                            <Text style={{ color: COLORS.primary, fontWeight: '700', fontSize: 12 }}>Edit</Text>
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => handleDeleteSubject(it)}>
                            <Text style={{ color: COLORS.roseText, fontWeight: '700', fontSize: 12 }}>Del</Text>
                          </TouchableOpacity>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </Card>
            );
          })
        )}
      </View>

      <Modal visible={showAddModal} animationType="slide" onRequestClose={() => setShowAddModal(false)}>
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', marginBottom: 12 }}>Add College Basket Subject</Text>
          <SelectorField
            label="Batch"
            value={newForm.admission_batch}
            options={adminBatches.map((b) => ({ value: b.name, label: b.name }))}
            onChange={(v) => setNewForm((f) => ({ ...f, admission_batch: v }))}
          />
          <SelectorField
            label="Semester"
            value={newForm.semester}
            options={[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({ value: String(s), label: `Semester ${s}` }))}
            onChange={(v) => setNewForm((f) => ({ ...f, semester: v }))}
          />
          <InputField label="Subject Code *" value={newForm.code} onChangeText={(v) => setNewForm((f) => ({ ...f, code: v }))} autoCapitalize="characters" />
          <InputField label="Subject Name *" value={newForm.name} onChangeText={(v) => setNewForm((f) => ({ ...f, name: v }))} />
          <InputField label="Credits" value={newForm.credits} onChangeText={(v) => setNewForm((f) => ({ ...f, credits: v }))} keyboardType="numeric" />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><ActionButton label="Cancel" variant="secondary" onPress={() => setShowAddModal(false)} /></View>
            <View style={{ flex: 1 }}><ActionButton label="Save Subject" loading={actionLoading} onPress={handleAddSubject} /></View>
          </View>
        </ScrollView>
      </Modal>

      <Modal visible={Boolean(editingSubject)} animationType="slide" onRequestClose={() => setEditingSubject(null)}>
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', marginBottom: 12 }}>Edit Subject</Text>
          <InputField label="Subject Code *" value={editForm.code} onChangeText={(v) => setEditForm((f) => ({ ...f, code: v }))} autoCapitalize="characters" />
          <InputField label="Subject Name *" value={editForm.name} onChangeText={(v) => setEditForm((f) => ({ ...f, name: v }))} />
          <InputField label="Credits" value={editForm.credits} onChangeText={(v) => setEditForm((f) => ({ ...f, credits: v }))} keyboardType="numeric" />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><ActionButton label="Cancel" variant="secondary" onPress={() => setEditingSubject(null)} /></View>
            <View style={{ flex: 1 }}><ActionButton label="Save Changes" loading={actionLoading} onPress={handleSaveEdit} /></View>
          </View>
        </ScrollView>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  subCode: { fontSize: 11, fontWeight: '800', color: COLORS.primary },
  subName: { fontSize: 13, fontWeight: '600', color: COLORS.text, marginTop: 2 },
});
