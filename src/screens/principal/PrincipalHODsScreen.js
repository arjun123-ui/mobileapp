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
import { principalService } from '../../api/principalService';
import PrincipalHodScopeProvider from '../../components/principal/dept/PrincipalHodScopeProvider';
import DepartmentHubCards from '../../components/principal/DepartmentHubCards';
import DepartmentBatchesView from '../../components/principal/DepartmentBatchesView';
import DeptFacultySection from '../../components/principal/dept/DeptFacultySection';
import DeptStudentsSection from '../../components/principal/dept/DeptStudentsSection';
import DeptHubSectionView from '../../components/principal/dept/DeptHubSectionView';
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
  SearchInput,
  SectionHeader,
  SelectorField,
} from '../../components/ui/NativeUI';

function normalizeLevel(val) {
  const s = String(val || '').trim().toUpperCase();
  if (s === 'PG' || s === 'POSTGRADUATE' || s === 'MASTER') return 'PG';
  if (s === 'UG' || s === 'UNDERGRADUATE' || s === 'FYUGP') return 'UG';
  return null;
}

function classifyDeptKind(dept) {
  if (dept?.is_english_department) return 'ENGLISH';
  if (dept?.is_second_language_department || dept?.is_language_department) {
    return 'OTHER_LANGUAGE';
  }
  const code = String(dept?.department_code || dept?.code || '').trim().toUpperCase();
  if (code === 'ENG' || code === 'ENGLISH') return 'ENGLISH';
  const langCodes = ['MAL', 'HIN', 'ARA', 'SAN', 'TAM', 'FRE', 'GER', 'LANG'];
  if (langCodes.some((p) => code.startsWith(p))) return 'OTHER_LANGUAGE';
  return 'STANDARD';
}

function getKindMeta(card) {
  if (card.is_archived) return { label: 'Archived / OFF', tone: 'slate' };
  if (card.kind === 'ENGLISH') return { label: 'English · Comm. Eng & Lit', tone: 'emerald' };
  if (card.kind === 'OTHER_LANGUAGE') return { label: 'Other Language', tone: 'sky' };
  return {
    label: card.academic_level === 'PG' ? 'PG Programme' : 'UG Department',
    tone: 'slate',
  };
}

export default function PrincipalHODsScreen({ academicYear = '2026-27' }) {
  const [academicLevel, setAcademicLevel] = useState('UG');
  const [hodRoster, setHodRoster] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [languagePresets, setLanguagePresets] = useState([]);
  const [assignableCandidates, setAssignableCandidates] = useState([]);

  const [activeDepartment, setActiveDepartment] = useState(null);
  const [activeDeptSection, setActiveDeptSection] = useState(null);
  const [batchesDept, setBatchesDept] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Add Department Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [customLangMode, setCustomLangMode] = useState(false);
  const [deptForm, setDeptForm] = useState({
    name: '',
    code: '',
    description: '',
    department_type: 'STANDARD',
    academic_level: 'UG',
  });
  const [submitting, setSubmitting] = useState(false);

  // Edit Department Modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    department_id: '',
    name: '',
    code: '',
    department_type: 'STANDARD',
    academic_level: 'UG',
    hod_user_id: '',
    current_hod_label: '',
  });

  // Assign HOD Modal
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignNewLangOpen, setAssignNewLangOpen] = useState(false);
  const [assignNewLang, setAssignNewLang] = useState({ name: '', code: '' });
  const [assignForm, setAssignForm] = useState({
    academic_level: 'UG',
    category: 'STANDARD',
    department_id: '',
    user_id: '',
  });

  const loadAll = useCallback(
    async (isPull = false) => {
      try {
        if (isPull) setRefreshing(true);
        else setLoading(true);
        setFeedback({ type: '', message: '' });
        const [hodRes, deptRes, langRes] = await Promise.allSettled([
          principalService.getHODs({
            academic_year: academicYear,
            academic_level: academicLevel,
          }),
          principalService.getDepartments({
            academic_year: academicYear,
            academic_level: academicLevel,
          }),
          principalService.getLanguageDepartments({ academic_level: academicLevel }),
        ]);

        if (hodRes.status === 'fulfilled' && hodRes.value) {
          const val = hodRes.value;
          const depts = Array.isArray(val?.departments)
            ? val.departments
            : Array.isArray(val)
            ? val
            : [];
          setHodRoster(depts);
          setAssignableCandidates(
            Array.isArray(val?.assignable_candidates) ? val.assignable_candidates : []
          );
        }
        if (deptRes.status === 'fulfilled' && Array.isArray(deptRes.value)) {
          setDepartments(deptRes.value);
        }
        if (langRes.status === 'fulfilled') {
          const presets = Array.isArray(langRes.value?.presets)
            ? langRes.value.presets
            : Array.isArray(langRes.value)
            ? langRes.value
            : [];
          setLanguagePresets(presets);
        }
      } catch (err) {
        setFeedback({
          type: 'error',
          message: err?.response?.data?.detail || 'Failed to load departments and HODs.',
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [academicYear, academicLevel]
  );

  useEffect(() => {
    setActiveDepartment(null);
    setActiveDeptSection(null);
    loadAll();
  }, [loadAll]);

  const deptLevelMap = useMemo(() => {
    const map = new Map();
    departments.forEach((d) => {
      const code = String(d.code || '').trim().toUpperCase();
      const lvl =
        normalizeLevel(d.academic_level || d.level) ||
        (['MCA', 'MBA', 'MSW', 'MCOM'].some((p) => code === p || code.startsWith(p))
          ? 'PG'
          : 'UG');
      map.set(Number(d.id), lvl);
    });
    return map;
  }, [departments]);

  const departmentCards = useMemo(() => {
    const rosterById = new Map();
    hodRoster.forEach((item) => {
      const id = item.department_id ?? item.id;
      if (id !== undefined && id !== null) rosterById.set(Number(id), item);
    });

    const baseList =
      departments.length > 0
        ? departments.map((dept) => {
            const matched = rosterById.get(Number(dept.id)) || {};
            const kind = classifyDeptKind({ ...dept, ...matched });
            const lvl = deptLevelMap.get(Number(dept.id)) || 'UG';
            return {
              ...matched,
              ...dept,
              department_id: dept.id,
              department_name: dept.name || matched.department_name || 'Department',
              department_code: dept.code || matched.department_code || '',
              description: dept.description || matched.description || '',
              academic_level: lvl,
              is_archived: Boolean(dept.is_archived || matched.is_archived),
              batches_count: dept.batches_count ?? matched.batches_count ?? null,
              total_teachers: matched.total_teachers ?? dept.total_teachers ?? 0,
              total_students: matched.total_students ?? dept.total_students ?? null,
              hod: matched.hod || null,
              courses: Array.isArray(dept.courses) ? dept.courses : matched.courses || [],
              kind,
            };
          })
        : hodRoster.map((item) => ({
            ...item,
            department_id: item.department_id ?? item.id,
            academic_level: normalizeLevel(item.academic_level || item.level) || 'UG',
            kind: classifyDeptKind(item),
          }));

    const q = searchQuery.trim().toLowerCase();
    return baseList.filter((c) => {
      if (c.academic_level !== academicLevel) return false;
      if (typeFilter !== 'ALL' && c.kind !== typeFilter) return false;
      if (!q) return true;
      const hodName = c.hod?.full_name || c.hod?.username || '';
      return `${c.department_name} ${c.department_code} ${hodName} ${c.description}`
        .toLowerCase()
        .includes(q);
    });
  }, [departments, deptLevelMap, hodRoster, academicLevel, searchQuery, typeFilter]);

  useEffect(() => {
    if (!activeDepartment) return;
    const updatedCard = departmentCards.find(
      (c) => String(c.department_id) === String(activeDepartment.department_id)
    );
    if (updatedCard && updatedCard !== activeDepartment) {
      setActiveDepartment(updatedCard);
    }
  }, [departmentCards, activeDepartment]);

  const otherLanguageDepts = useMemo(
    () => departmentCards.filter((d) => d.kind === 'OTHER_LANGUAGE'),
    [departmentCards]
  );

  const standardAndEngDepts = useMemo(
    () => departmentCards.filter((d) => d.kind !== 'OTHER_LANGUAGE'),
    [departmentCards]
  );

  const scopedCandidates = useMemo(() => {
    const targetLevel = assignForm.academic_level || academicLevel;
    return assignableCandidates.filter((cand) => {
      const candLevel =
        normalizeLevel(cand.academic_level || cand.level || cand.track) ||
        (cand.department_id ? deptLevelMap.get(Number(cand.department_id)) : null);
      if (candLevel && candLevel !== targetLevel) return false;
      return true;
    });
  }, [assignableCandidates, assignForm.academic_level, academicLevel, deptLevelMap]);

  const assignModalDeptPool = useMemo(() => {
    const basePool =
      assignForm.category === 'OTHER_LANGUAGE'
        ? otherLanguageDepts
        : standardAndEngDepts.length > 0
        ? standardAndEngDepts
        : departmentCards;
    return basePool.filter(
      (d) => (d.academic_level || 'UG') === (assignForm.academic_level || academicLevel)
    );
  }, [
    assignForm.category,
    assignForm.academic_level,
    academicLevel,
    otherLanguageDepts,
    standardAndEngDepts,
    departmentCards,
  ]);

  const formatCandidateOptionLabel = (cand) => {
    const name = cand.full_name || cand.username || 'Candidate';
    const lvl = normalizeLevel(cand.academic_level || cand.level || cand.track);
    const lvlTag = lvl ? ` [${lvl}]` : '';
    const deptLabel = cand.department_name
      ? `${cand.department_name}${cand.department_code ? ` (${cand.department_code})` : ''}`
      : 'Unassigned';
    return `${name}${lvlTag} — ${cand.role === 'HOD' ? 'HOD' : 'Faculty'} (${deptLabel})`;
  };

  const handleOpenAddModal = () => {
    setCustomLangMode(false);
    setDeptForm({
      name: '',
      code: '',
      description: '',
      department_type: 'STANDARD',
      academic_level: academicLevel,
    });
    setShowAddModal(true);
  };

  const handleCreateDepartment = async () => {
    if (!deptForm.name.trim() || !deptForm.code.trim()) {
      setFeedback({ type: 'error', message: 'Department Name and Code are required.' });
      return;
    }
    try {
      setSubmitting(true);
      await principalService.createDepartment({
        name: deptForm.name.trim(),
        code: deptForm.code.trim().toUpperCase(),
        description: deptForm.description.trim(),
        department_type: deptForm.department_type,
        academic_level: deptForm.academic_level,
        is_language_department: deptForm.department_type !== 'STANDARD',
      });
      setShowAddModal(false);
      setFeedback({
        type: 'success',
        message: `${deptForm.academic_level} Department '${deptForm.code.trim().toUpperCase()}' created.`,
      });
      await loadAll(true);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.detail || 'Failed to create department.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEditModal = (card) => {
    setEditForm({
      department_id: String(card.department_id),
      name: card.department_name || '',
      code: card.department_code || '',
      department_type:
        card.kind === 'ENGLISH'
          ? 'ENGLISH'
          : card.kind === 'OTHER_LANGUAGE'
          ? 'SECOND_LANGUAGE'
          : 'STANDARD',
      academic_level: card.academic_level || academicLevel,
      hod_user_id: card.hod?.id ? String(card.hod.id) : '',
      current_hod_label: card.hod
        ? `${card.hod.full_name || card.hod.username} (${card.hod.email || 'HOD'})`
        : '',
    });
    setShowEditModal(true);
  };

  const handleSubmitEditDepartment = async () => {
    if (!editForm.name.trim() || !editForm.code.trim()) {
      setFeedback({ type: 'error', message: 'Department Name and Code are required.' });
      return;
    }
    try {
      setSubmitting(true);
      const res = await principalService.updateDepartment(editForm.department_id, {
        name: editForm.name.trim(),
        code: editForm.code.trim().toUpperCase(),
        department_type: editForm.department_type,
        academic_level: editForm.academic_level,
        is_language_department: editForm.department_type !== 'STANDARD',
        hod_user_id: editForm.hod_user_id || null,
      });
      setShowEditModal(false);
      setFeedback({
        type: 'success',
        message: res?.message || `Department '${editForm.name.trim()}' updated.`,
      });
      await loadAll(true);
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err?.response?.data?.detail ||
          err?.response?.data?.error ||
          'Failed to update department.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenAssignModal = (card = null) => {
    const targetLevel = card?.academic_level || academicLevel;
    setAssignNewLangOpen(false);
    setAssignNewLang({ name: '', code: '' });
    if (card) {
      setAssignForm({
        academic_level: targetLevel,
        category: card.kind === 'OTHER_LANGUAGE' ? 'OTHER_LANGUAGE' : 'STANDARD',
        department_id: String(card.department_id),
        user_id: '',
      });
    } else {
      const firstDept = standardAndEngDepts[0] || otherLanguageDepts[0] || null;
      setAssignForm({
        academic_level: targetLevel,
        category: firstDept?.kind === 'OTHER_LANGUAGE' ? 'OTHER_LANGUAGE' : 'STANDARD',
        department_id: firstDept ? String(firstDept.department_id) : '',
        user_id: '',
      });
    }
    setShowAssignModal(true);
  };

  const handleCreateLanguageInAssignModal = async () => {
    const cleanName = assignNewLang.name.trim();
    const cleanCode = assignNewLang.code.trim().toUpperCase();
    if (!cleanName || !cleanCode) {
      setFeedback({ type: 'error', message: 'Language name and code are required.' });
      return;
    }
    try {
      setSubmitting(true);
      const deptName = cleanName.toLowerCase().includes('department')
        ? cleanName
        : `Department of ${cleanName}`;
      const res = await principalService.createDepartment({
        name: deptName,
        code: cleanCode,
        language_name: cleanName,
        department_type: 'SECOND_LANGUAGE',
        academic_level: assignForm.academic_level || academicLevel,
        is_language_department: true,
      });
      const createdId = res?.department?.id;
      setAssignNewLangOpen(false);
      setAssignNewLang({ name: '', code: '' });
      await loadAll(true);
      if (createdId) {
        setAssignForm((prev) => ({
          ...prev,
          category: 'OTHER_LANGUAGE',
          department_id: String(createdId),
        }));
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.detail || 'Failed to create language department.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignHod = async () => {
    if (!assignForm.department_id || !assignForm.user_id) {
      setFeedback({ type: 'error', message: 'Select both a department and a candidate.' });
      return;
    }
    try {
      setSubmitting(true);
      const res = await principalService.assignAndApproveHOD(
        assignForm.user_id,
        assignForm.department_id,
        { academic_level: assignForm.academic_level }
      );
      setShowAssignModal(false);
      setFeedback({
        type: 'success',
        message: res?.message || 'HOD assigned and approved successfully.',
      });
      await loadAll(true);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.detail || 'Failed to assign HOD.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveHod = (card) => {
    Alert.alert(
      'Unassign HOD',
      `Remove ${card.hod?.full_name || 'current HOD'} from ${card.department_name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unassign',
          style: 'destructive',
          onPress: async () => {
            try {
              await principalService.removeHOD(card.department_id);
              setFeedback({ type: 'success', message: 'HOD unassigned cleanly.' });
              await loadAll(true);
            } catch (err) {
              setFeedback({
                type: 'error',
                message: err?.response?.data?.detail || 'Failed to unassign HOD.',
              });
            }
          },
        },
      ]
    );
  };

  const handleDeleteHod = (card) => {
    const hodObj = card?.hod;
    if (!hodObj?.id) return;
    const hodLabel = hodObj.full_name || hodObj.username || 'this HOD';
    Alert.alert(
      'Delete HOD',
      `Delete HOD '${hodLabel}' from ${card.department_name}? Courses and students remain unaffected.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete HOD',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await principalService.deleteHOD(hodObj.id, card.department_id);
              setFeedback({
                type: 'success',
                message: res?.message || `HOD '${hodLabel}' removed cleanly.`,
              });
              await loadAll(true);
            } catch (err) {
              setFeedback({
                type: 'error',
                message: err?.response?.data?.detail || 'Failed to delete HOD.',
              });
            }
          },
        },
      ]
    );
  };

  const handleDeleteDept = (card) => {
    Alert.alert(
      'Delete Department',
      `Delete ${card.department_name} (${card.department_code})? This cannot be undone if no linked records exist.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await principalService.deleteDepartment(card.department_id);
              setFeedback({
                type: 'success',
                message: res?.message || `Department '${card.department_name}' deleted.`,
              });
              if (
                activeDepartment &&
                String(activeDepartment.department_id) === String(card.department_id)
              ) {
                setActiveDepartment(null);
                setActiveDeptSection(null);
              }
              await loadAll(true);
            } catch (err) {
              setFeedback({
                type: 'error',
                message:
                  err?.response?.data?.detail ||
                  err?.response?.data?.error ||
                  'Cannot delete department while linked courses, faculty, or students exist.',
              });
            }
          },
        },
      ]
    );
  };

  const modalsNode = (
    <>
      {/* Add Department Modal */}
      <Modal
        visible={showAddModal}
        animationType="slide"
        onRequestClose={() => setShowAddModal(false)}
      >
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18 }}>
          <Text style={styles.modalTitle}>Add {deptForm.academic_level} Department</Text>
          <SelectorField
            label="Academic Level"
            value={deptForm.academic_level}
            options={[
              { value: 'UG', label: 'UG (FYUGP)' },
              { value: 'PG', label: 'PG (Postgraduate)' },
            ]}
            onSelect={(v) => setDeptForm((p) => ({ ...p, academic_level: v }))}
          />
          <SelectorField
            label="Category"
            value={deptForm.department_type}
            options={[
              { value: 'STANDARD', label: 'Standard Department' },
              { value: 'ENGLISH', label: 'Department of English' },
              { value: 'SECOND_LANGUAGE', label: 'Other Language' },
            ]}
            onSelect={(v) => {
              setCustomLangMode(false);
              setDeptForm((p) => ({
                ...p,
                department_type: v,
                name: v === 'SECOND_LANGUAGE' ? '' : p.name,
                code: v === 'SECOND_LANGUAGE' ? '' : p.code,
              }));
            }}
          />

          {deptForm.department_type === 'SECOND_LANGUAGE' && languagePresets.length > 0 ? (
            <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
              <View style={styles.rowBetween}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: COLORS.primary }}>
                  Language Presets
                </Text>
                <ActionButton
                  title={customLangMode ? 'Preset Mode' : '+ Custom'}
                  variant="outline"
                  onPress={() => {
                    setCustomLangMode(true);
                    setDeptForm((p) => ({ ...p, name: '', code: '' }));
                  }}
                />
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {languagePresets.map((pr) => (
                  <ActionButton
                    key={pr.default_code}
                    title={`${pr.language} (${pr.default_code})${pr.exists ? ' ✓' : ''}`}
                    variant={deptForm.code === pr.default_code ? 'primary' : 'outline'}
                    disabled={Boolean(pr.exists)}
                    onPress={() => {
                      setCustomLangMode(false);
                      setDeptForm((p) => ({
                        ...p,
                        department_type: 'SECOND_LANGUAGE',
                        name: pr.default_name,
                        code: pr.default_code,
                      }));
                    }}
                  />
                ))}
              </View>
            </Card>
          ) : null}

          <InputField
            label="Department Name"
            value={deptForm.name}
            placeholder="e.g. Computer Applications"
            onChangeText={(v) => setDeptForm((p) => ({ ...p, name: v }))}
          />
          <InputField
            label="Department Code"
            value={deptForm.code}
            autoCapitalize="characters"
            placeholder="e.g. BCA"
            onChangeText={(v) => setDeptForm((p) => ({ ...p, code: v.toUpperCase() }))}
          />
          <InputField
            label="Description"
            value={deptForm.description}
            multiline
            onChangeText={(v) => setDeptForm((p) => ({ ...p, description: v }))}
          />
          <View style={styles.modalActions}>
            <View style={{ flex: 1 }}>
              <ActionButton title="Cancel" variant="secondary" onPress={() => setShowAddModal(false)} />
            </View>
            <View style={{ flex: 1 }}>
              <ActionButton title="Save Department" loading={submitting} onPress={handleCreateDepartment} />
            </View>
          </View>
        </ScrollView>
      </Modal>

      {/* Edit Department Modal */}
      <Modal
        visible={showEditModal}
        animationType="slide"
        onRequestClose={() => setShowEditModal(false)}
      >
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18 }}>
          <Text style={styles.modalTitle}>Edit Department</Text>
          <SelectorField
            label="Academic Level"
            value={editForm.academic_level}
            options={[
              { value: 'UG', label: 'UG (FYUGP)' },
              { value: 'PG', label: 'PG (Postgraduate)' },
            ]}
            onSelect={(v) => setEditForm((p) => ({ ...p, academic_level: v }))}
          />
          <SelectorField
            label="Category"
            value={editForm.department_type}
            options={[
              { value: 'STANDARD', label: 'Standard Department' },
              { value: 'ENGLISH', label: 'Department of English' },
              { value: 'SECOND_LANGUAGE', label: 'Second / Other Language' },
            ]}
            onSelect={(v) => setEditForm((p) => ({ ...p, department_type: v }))}
          />
          <InputField
            label="Department Name"
            value={editForm.name}
            onChangeText={(v) => setEditForm((p) => ({ ...p, name: v }))}
          />
          <InputField
            label="Department Code"
            value={editForm.code}
            autoCapitalize="characters"
            onChangeText={(v) => setEditForm((p) => ({ ...p, code: v.toUpperCase() }))}
          />
          <SelectorField
            label="HOD Assignment (Optional)"
            value={editForm.hod_user_id}
            options={[
              { value: '', label: '— No HOD Assigned —' },
              ...(editForm.hod_user_id &&
              !assignableCandidates.some((c) => String(c.id) === String(editForm.hod_user_id))
                ? [{ value: editForm.hod_user_id, label: editForm.current_hod_label || 'Current HOD' }]
                : []),
              ...assignableCandidates
                .filter((cand) => {
                  const lvl = normalizeLevel(cand.academic_level || cand.level || cand.track);
                  return !lvl || lvl === editForm.academic_level;
                })
                .map((c) => ({ value: String(c.id), label: formatCandidateOptionLabel(c) })),
            ]}
            onSelect={(v) => setEditForm((p) => ({ ...p, hod_user_id: v }))}
          />
          <View style={styles.modalActions}>
            <View style={{ flex: 1 }}>
              <ActionButton title="Cancel" variant="secondary" onPress={() => setShowEditModal(false)} />
            </View>
            <View style={{ flex: 1 }}>
              <ActionButton title="Save Changes" loading={submitting} onPress={handleSubmitEditDepartment} />
            </View>
          </View>
        </ScrollView>
      </Modal>

      {/* Assign HOD Modal */}
      <Modal
        visible={showAssignModal}
        animationType="slide"
        onRequestClose={() => setShowAssignModal(false)}
      >
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18 }}>
          <Text style={styles.modalTitle}>Assign HOD ({assignForm.academic_level})</Text>
          <SelectorField
            label="Academic Level"
            value={assignForm.academic_level}
            options={[
              { value: 'UG', label: 'UG (FYUGP · 4-Year)' },
              { value: 'PG', label: 'PG (2-Year Master)' },
            ]}
            onSelect={(v) =>
              setAssignForm((p) => ({ ...p, academic_level: v, department_id: '', user_id: '' }))
            }
          />
          <SelectorField
            label="Department Type"
            value={assignForm.category}
            options={[
              { value: 'STANDARD', label: 'Standard / English Department' },
              { value: 'OTHER_LANGUAGE', label: 'Other Language Department' },
            ]}
            onSelect={(nextCat) => {
              const nextPool =
                nextCat === 'OTHER_LANGUAGE'
                  ? otherLanguageDepts
                  : standardAndEngDepts.length > 0
                  ? standardAndEngDepts
                  : departmentCards;
              setAssignForm((p) => ({
                ...p,
                category: nextCat,
                department_id: nextPool[0]?.department_id ? String(nextPool[0].department_id) : '',
              }));
            }}
          />

          <SelectorField
            label={`Target ${assignForm.academic_level} Department`}
            value={assignForm.department_id}
            options={assignModalDeptPool.map((c) => ({
              value: String(c.department_id),
              label: `${c.department_name} (${c.department_code})`,
            }))}
            onSelect={(v) => setAssignForm((p) => ({ ...p, department_id: v }))}
          />

          {assignForm.category === 'OTHER_LANGUAGE' ? (
            <View style={{ marginBottom: 12 }}>
              <ActionButton
                title={assignNewLangOpen ? 'Close New Language Form' : '+ Add New Language Department'}
                variant="outline"
                onPress={() => setAssignNewLangOpen((p) => !p)}
              />
              {assignNewLangOpen ? (
                <Card style={{ marginTop: 8, backgroundColor: COLORS.emeraldBg }}>
                  <InputField
                    label="Language Name"
                    placeholder="e.g. Urdu"
                    value={assignNewLang.name}
                    onChangeText={(v) => {
                      const autoCode = v.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase();
                      setAssignNewLang((prev) => ({
                        name: v,
                        code: prev.code && prev.name ? prev.code : autoCode,
                      }));
                    }}
                  />
                  <InputField
                    label="Language Code"
                    placeholder="URD"
                    value={assignNewLang.code}
                    autoCapitalize="characters"
                    onChangeText={(v) =>
                      setAssignNewLang((p) => ({ ...p, code: v.toUpperCase() }))
                    }
                  />
                  <ActionButton
                    title="Create & Select Language Dept"
                    loading={submitting}
                    onPress={handleCreateLanguageInAssignModal}
                  />
                </Card>
              ) : null}
            </View>
          ) : null}

          <SelectorField
            label={`Approved ${assignForm.academic_level} HOD / Faculty Candidate`}
            value={assignForm.user_id}
            options={scopedCandidates.map((u) => ({
              value: String(u.id),
              label: formatCandidateOptionLabel(u),
            }))}
            onSelect={(v) => setAssignForm((p) => ({ ...p, user_id: v }))}
          />

          <View style={styles.modalActions}>
            <View style={{ flex: 1 }}>
              <ActionButton title="Cancel" variant="secondary" onPress={() => setShowAssignModal(false)} />
            </View>
            <View style={{ flex: 1 }}>
              <ActionButton title="Assign HOD" loading={submitting} onPress={handleAssignHod} />
            </View>
          </View>
        </ScrollView>
      </Modal>

      {/* Active Batches Overview Modal */}
      <Modal
        visible={Boolean(batchesDept)}
        animationType="slide"
        onRequestClose={() => setBatchesDept(null)}
      >
        <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 14, paddingBottom: 36 }}>
          <DepartmentBatchesView
            department={batchesDept}
            onClose={() => setBatchesDept(null)}
          />
        </ScrollView>
      </Modal>
    </>
  );

  // Drill-down view into selected Department Hub
  if (activeDepartment) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
        <PrincipalHodScopeProvider department={activeDepartment} readOnly>
          {activeDeptSection === 'FACULTY' ? (
            <DeptFacultySection
              department={activeDepartment}
              onBackToHub={() => setActiveDeptSection(null)}
            />
          ) : activeDeptSection === 'STUDENTS' ? (
            <DeptStudentsSection
              department={activeDepartment}
              onBackToHub={() => setActiveDeptSection(null)}
            />
          ) : activeDeptSection ? (
            <DeptHubSectionView
              key={`${activeDepartment.department_id}-${activeDeptSection}`}
              sectionKey={activeDeptSection}
              department={activeDepartment}
              onBackToHub={() => setActiveDeptSection(null)}
              onNavigateSection={(key) => setActiveDeptSection(key)}
            />
          ) : (
            <DepartmentHubCards
              department={activeDepartment}
              activeSection={activeDeptSection}
              onAssignHod={(dept) => handleOpenAssignModal(dept)}
              onRemoveHod={(dept) => handleRemoveHod(dept)}
              onDeleteHod={(dept) => handleDeleteHod(dept)}
              onEditDept={(dept) => handleOpenEditModal(dept)}
              onOpenBatches={(dept) => setBatchesDept(dept)}
              onSelectSection={(key) => setActiveDeptSection(key)}
              onBackToDepartments={() => {
                setActiveDepartment(null);
                setActiveDeptSection(null);
              }}
            />
          )}
        </PrincipalHodScopeProvider>
        {modalsNode}
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadAll(true)} />}
    >
      <SectionHeader
        eyebrow="INSTITUTIONAL ADMINISTRATION · VIEW-ONLY"
        title="Departments & HODs"
        subtitle={
          academicLevel === 'PG'
            ? 'PG Programmes · 2-Year · 6 Periods/Day · Tap card to enter hub'
            : 'UG Departments · FYUGP · Tap any card to inspect Faculty, Students & Timetable'
        }
      />

      <ChipBar
        options={[
          { value: 'UG', label: 'UG (FYUGP)' },
          { value: 'PG', label: 'PG (Postgraduate)' },
        ]}
        value={academicLevel}
        onChange={setAcademicLevel}
      />

      <View style={{ marginTop: 10 }}>
        <ChipBar
          options={[
            { value: 'ALL', label: 'All' },
            { value: 'STANDARD', label: 'Departments' },
            { value: 'ENGLISH', label: 'English' },
            { value: 'OTHER_LANGUAGE', label: 'Languages' },
          ]}
          value={typeFilter}
          onChange={setTypeFilter}
        />
      </View>

      <View style={styles.actionsRow}>
        <View style={{ flex: 1 }}>
          <ActionButton
            title={`+ Add ${academicLevel} Dept`}
            onPress={handleOpenAddModal}
          />
        </View>
        <View style={{ flex: 1 }}>
          <ActionButton
            title="Assign HOD"
            variant="secondary"
            onPress={() => handleOpenAssignModal(null)}
          />
        </View>
      </View>

      <SearchInput
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder={`Search ${academicLevel} department or HOD...`}
      />

      {feedback.message ? (
        feedback.type === 'error' ? (
          <View style={{ marginTop: 10 }}>
            <ErrorBanner message={feedback.message} onRetry={() => loadAll(true)} />
          </View>
        ) : (
          <Card style={{ marginTop: 10, backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>
              {feedback.message}
            </Text>
          </Card>
        )
      ) : null}

      <View style={{ marginTop: 12 }}>
        {loading ? (
          <LoadingState message={`Loading ${academicLevel} department cards...`} />
        ) : departmentCards.length === 0 ? (
          <EmptyState
            title={`No ${academicLevel} departments found`}
            subtitle={`Tap "+ Add ${academicLevel} Dept" above to create one.`}
          />
        ) : (
          departmentCards.map((card) => {
            const meta = getKindMeta(card);
            return (
              <TouchableOpacity
                key={card.department_id}
                activeOpacity={0.85}
                onPress={() => {
                  setActiveDepartment(card);
                  setActiveDeptSection(null);
                }}
              >
                <Card style={card.is_archived ? { opacity: 0.75 } : undefined}>
                  <View style={styles.cardHeader}>
                    <View style={styles.codePill}>
                      <Text style={styles.codeText}>{card.department_code || 'DEPT'}</Text>
                    </View>
                    <Badge label={meta.label} tone={meta.tone} />
                  </View>

                  <Text style={styles.deptTitle}>{card.department_name}</Text>
                  {card.description ? (
                    <Text style={styles.deptDesc} numberOfLines={2}>
                      {card.description}
                    </Text>
                  ) : null}

                  <Text style={styles.metricsLine}>
                    {[
                      card.batches_count !== null && card.batches_count !== undefined
                        ? `${card.batches_count} Batches`
                        : null,
                      card.total_students !== null && card.total_students !== undefined
                        ? `${card.total_students} Students`
                        : null,
                      `${card.total_teachers ?? 0} Faculty`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>

                  <View style={styles.hodStrip}>
                    {card.hod ? (
                      <>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.hodEyebrow}>ASSIGNED HOD</Text>
                          <Text style={styles.hodName}>
                            {card.hod.full_name || card.hod.username}
                          </Text>
                        </View>
                        <Badge label="Enter Hub →" tone="emerald" />
                      </>
                    ) : (
                      <>
                        <Text style={styles.unassignedText}>HOD Not Assigned</Text>
                        <Badge label="Enter Hub →" tone="amber" />
                      </>
                    )}
                  </View>

                  <View style={styles.cardActionRow}>
                    <View style={{ flex: 1 }}>
                      <ActionButton
                        title={card.hod ? 'Reassign' : 'Assign HOD'}
                        variant="secondary"
                        onPress={() => handleOpenAssignModal(card)}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <ActionButton
                        title="Edit"
                        variant="outline"
                        onPress={() => handleOpenEditModal(card)}
                      />
                    </View>
                    {card.hod ? (
                      <View style={{ flex: 1 }}>
                        <ActionButton
                          title="Delete HOD"
                          variant="danger"
                          onPress={() => handleDeleteHod(card)}
                        />
                      </View>
                    ) : (
                      <View style={{ flex: 1 }}>
                        <ActionButton
                          title="Delete Dept"
                          variant="danger"
                          onPress={() => handleDeleteDept(card)}
                        />
                      </View>
                    )}
                  </View>
                </Card>
              </TouchableOpacity>
            );
          })
        )}
      </View>

      {modalsNode}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  actionsRow: { flexDirection: 'row', gap: 10, marginVertical: 12 },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  codePill: {
    backgroundColor: COLORS.emeraldBg,
    borderColor: COLORS.emeraldBorder,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  codeText: { fontSize: 11, fontWeight: '900', color: COLORS.primary },
  deptTitle: { fontSize: 16, fontWeight: '900', color: COLORS.text },
  deptDesc: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  metricsLine: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
    marginTop: 8,
  },
  hodStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  hodEyebrow: { fontSize: 10, fontWeight: '800', color: COLORS.primary },
  hodName: { fontSize: 13, fontWeight: '800', color: COLORS.text, marginTop: 1 },
  unassignedText: { fontSize: 12, fontWeight: '700', color: COLORS.amberText },
  cardActionRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 18, fontWeight: '900', color: COLORS.text, marginBottom: 14 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
});
