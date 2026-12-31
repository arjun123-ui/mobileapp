import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { hodService } from '../../api/hodService';
import { useAuth } from '../../context/AuthContext';
import { useHodStream, useResolvedReadOnly } from '../../context/HodStreamContext';
import { isMbaPgContext } from '../../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../../pages/pg/shared/isMcaPgScope';
import MbaBasketSetupScreen from '../pg/mba/MbaBasketSetupScreen';
import McaBasketSetupScreen from '../pg/mca/McaBasketSetupScreen';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  LoadingState,
  SectionHeader,
  SelectorField,
} from '../../components/ui/NativeUI';

const PAPER_TYPES = ['CORE', 'MINOR_1', 'MINOR_2', 'MDC', 'ENGLISH_AEC', 'SECOND_LANGUAGE', 'ELECTIVE', 'SEC', 'VAC'];

export default function HodCourseBasketScreen({ readOnly = false, isPrincipalReadOnly = false, canEdit = true }) {
  const isReadOnlyMode = useResolvedReadOnly({ readOnly, isPrincipalReadOnly, canEdit });
  const { user } = useAuth();
  const { departmentCode, departmentName, academicLevel, isEnglishDept, activeCourse, activeStream } = useHodStream();

  const isMba = isMbaPgContext({
    user,
    contextData: { academic_level: academicLevel, department_code: departmentCode, department_name: departmentName },
  });
  const isMca = isMcaPgContext({
    user,
    contextData: { academic_level: academicLevel, department_code: departmentCode, department_name: departmentName },
  });

  if (isMba) return <MbaBasketSetupScreen readOnly={isReadOnlyMode} />;
  if (isMca) return <McaBasketSetupScreen readOnly={isReadOnlyMode} />;

  return (
    <UgHodCourseBasketScreen
      isReadOnlyMode={isReadOnlyMode}
      isEnglishDept={isEnglishDept}
      activeCourse={activeCourse}
      activeStream={activeStream}
    />
  );
}

function UgHodCourseBasketScreen({ isReadOnlyMode, isEnglishDept, activeCourse, activeStream }) {
  const [batches, setBatches] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('1');
  const [poolSubjects, setPoolSubjects] = useState([]);
  const [selectedTypes, setSelectedTypes] = useState({});
  const [basketId, setBasketId] = useState(null);
  const [commonIds, setCommonIds] = useState([]);
  const [commonPickerMode, setCommonPickerMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadGovernance = useCallback(async () => {
    try {
      const gov = await hodService.getHodEnabledGovernance();
      setBatches(Array.isArray(gov) ? gov : []);
      if (gov[0]?.name && !selectedBatch) {
        setSelectedBatch(gov[0].name);
        if (Array.isArray(gov[0].enabled_semesters) && gov[0].enabled_semesters[0]) {
          setSelectedSemester(String(gov[0].enabled_semesters[0]));
        }
      }
    } catch {
      // ignore
    }
  }, [selectedBatch]);

  useEffect(() => {
    loadGovernance();
  }, []);

  const loadContextBasket = useCallback(async () => {
    if (!selectedBatch || !selectedSemester) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      setPoolSubjects([]);
      setSelectedTypes({});
      setBasketId(null);
      const res = await hodService.getBasketByContext({
        admission_batch: selectedBatch,
        semester: selectedSemester,
        ...(isEnglishDept && activeCourse?.id ? { course_id: activeCourse.id } : {}),
        ...(isEnglishDept && activeStream ? { stream: activeStream } : {}),
      });
      setBasketId(res?.id || null);
      const items = res?.subjects || res?.items || [];
      setPoolSubjects(items);
      const nextMap = {};
      const commons = [];
      items.forEach((it) => {
        const sid = String(it.subject_id || it.id);
        if (it.selected || it.in_basket || it.paper_type) {
          nextMap[sid] = it.paper_type || 'CORE';
        }
        if (it.is_common || it.is_sharing) commons.push(sid);
      });
      setSelectedTypes(nextMap);
      setCommonIds(commons);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load Department Basket.');
    } finally {
      setLoading(false);
    }
  }, [selectedBatch, selectedSemester, isEnglishDept, activeCourse?.id, activeStream]);

  useEffect(() => {
    loadContextBasket();
  }, [loadContextBasket]);

  const handleSaveBasket = async () => {
    if (isReadOnlyMode) return;
    try {
      setSaving(true);
      setNotice('');
      const itemsPayload = Object.entries(selectedTypes).map(([sid, pType]) => ({
        subject: Number(sid),
        paper_type: pType,
        is_active: true,
      }));
      const saved = await hodService.saveCourseBasket({
        ...(basketId ? { id: basketId } : {}),
        admission_batch: selectedBatch,
        semester_number: Number(selectedSemester),
        ...(isEnglishDept && activeCourse?.id ? { course: activeCourse.id } : {}),
        items: itemsPayload,
      });
      if (saved?.id) setBasketId(saved.id);
      setNotice(`Saved Department Basket (${itemsPayload.length} papers).`);
      await loadContextBasket();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not save Department Basket.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCommon = async () => {
    if (!basketId) return;
    try {
      setSaving(true);
      await hodService.saveCommonSubjects({
        course_basket_id: basketId,
        subject_ids: commonIds.map(Number),
      });
      setCommonPickerMode(false);
      setNotice('Common / Shared subjects updated.');
      await loadContextBasket();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not save common subjects.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadContextBasket} />}
    >
      <SectionHeader
        eyebrow="CURRICULUM MATRIX"
        title="Department Basket"
        subtitle="Configure subject paper categories for the active semester"
        rightNode={
          !isReadOnlyMode && basketId ? (
            <ActionButton
              label={commonPickerMode ? 'Cancel Common' : 'Common'}
              variant="secondary"
              onPress={() => setCommonPickerMode((v) => !v)}
            />
          ) : null
        }
      />

      <SelectorField
        label="Batch"
        value={selectedBatch}
        options={batches.map((b) => ({ value: b.name, label: b.name }))}
        onChange={setSelectedBatch}
      />
      <SelectorField
        label="Semester"
        value={selectedSemester}
        options={[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({ value: String(s), label: `Semester ${s}` }))}
        onChange={setSelectedSemester}
      />

      {error ? <ErrorBanner message={error} onRetry={loadContextBasket} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      {loading ? (
        <LoadingState label="Loading pool subjects..." />
      ) : poolSubjects.length === 0 ? (
        <EmptyState title="No subjects in College Basket for this batch/semester" />
      ) : (
        poolSubjects.map((sub) => {
          const sid = String(sub.subject_id || sub.id);
          const activeType = selectedTypes[sid];
          const isCommon = commonIds.includes(sid);

          return (
            <Card key={sid}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: COLORS.primary }}>
                    {sub.code || sub.subject_code} {isCommon ? '· SHARING' : ''}
                  </Text>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: COLORS.text, marginTop: 2 }}>
                    {sub.name || sub.subject_name}
                  </Text>
                </View>
                {commonPickerMode ? (
                  <TouchableOpacity
                    onPress={() =>
                      setCommonIds((prev) =>
                        prev.includes(sid) ? prev.filter((x) => x !== sid) : [...prev, sid]
                      )
                    }
                    style={[styles.checkBtn, isCommon && styles.checkBtnActive]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: isCommon ? '#fff' : COLORS.text }}>
                      {isCommon ? '✓ Common' : 'Mark Common'}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    disabled={isReadOnlyMode}
                    onPress={() =>
                      setSelectedTypes((prev) => {
                        const next = { ...prev };
                        if (next[sid]) delete next[sid];
                        else next[sid] = 'CORE';
                        return next;
                      })
                    }
                    style={[styles.checkBtn, activeType && styles.checkBtnActive]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: activeType ? '#fff' : COLORS.text }}>
                      {activeType ? '✓ Selected' : 'Select'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
              {activeType && !commonPickerMode ? (
                <View style={{ marginTop: 8 }}>
                  <SelectorField
                    label="Paper Category"
                    value={activeType}
                    options={PAPER_TYPES.map((t) => ({ value: t, label: t.replace(/_/g, ' ') }))}
                    onChange={(v) => setSelectedTypes((prev) => ({ ...prev, [sid]: v }))}
                  />
                </View>
              ) : null}
            </Card>
          );
        })
      )}

      {!isReadOnlyMode && poolSubjects.length > 0 ? (
        <View style={{ marginTop: 8 }}>
          {commonPickerMode ? (
            <ActionButton label="Save Common Subjects" loading={saving} onPress={handleSaveCommon} />
          ) : (
            <ActionButton label="Save Department Basket" loading={saving} onPress={handleSaveBasket} />
          )}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  checkBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#f8fafc',
  },
  checkBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
});
