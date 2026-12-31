import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import mcaBasketService from '../../../api/pg/mcaBasketService';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  LoadingState,
  SearchInput,
  SectionHeader,
  SelectorField,
} from '../../../components/ui/NativeUI';

const MCA_CATEGORIES = ['CORE', 'PRACTICAL', 'ELECTIVE', 'PROJECT', 'SEMINAR'];

export default function McaBasketSetupScreen({ initialSemester = 1, readOnly = false }) {
  const [selectedBatch, setSelectedBatch] = useState('');
  const [semester, setSemester] = useState(Math.min(4, Math.max(1, Number(initialSemester) || 1)));
  const [availableBatches, setAvailableBatches] = useState([]);
  const [backendSubjects, setBackendSubjects] = useState([]);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState([]);
  const [paperTypesBySubject, setPaperTypesBySubject] = useState({});
  const [poolSearch, setPoolSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadScheme = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const data = await mcaBasketService.getSchemes({
        ...(selectedBatch ? { batch: selectedBatch } : {}),
        semester,
      });
      const batchesList = Array.isArray(data?.available_batches) ? data.available_batches : [];
      setAvailableBatches(batchesList);
      if (!selectedBatch && batchesList[0]?.name) setSelectedBatch(batchesList[0].name);

      setBackendSubjects(Array.isArray(data?.available_subjects) ? data.available_subjects : []);
      const active =
        data?.scheme || (Array.isArray(data?.schemes) && data.schemes[0]) || null;

      const subs = Array.isArray(active?.subjects) ? active.subjects : [];
      setSelectedSubjectIds(subs.map((s) => Number(s.subject_id || s.id)).filter(Boolean));
      const map = {};
      subs.forEach((s) => {
        const sid = Number(s.subject_id || s.id);
        if (sid) map[sid] = s.paper_category || s.paper_type || 'CORE';
      });
      setPaperTypesBySubject(map);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load PG MCA basket scheme.');
    } finally {
      setLoading(false);
    }
  }, [selectedBatch, semester]);

  useEffect(() => {
    loadScheme();
  }, [loadScheme]);

  const handleSave = async () => {
    if (readOnly) return;
    const targetBatch = selectedBatch || availableBatches[0]?.name || '';
    if (!targetBatch) return;
    try {
      setSaving(true);
      setError('');
      setNotice('');
      await mcaBasketService.saveScheme({
        batch: targetBatch,
        semester,
        curriculum_scheme: '2024 scheme',
        subject_ids: selectedSubjectIds,
        paper_types: paperTypesBySubject,
      });
      setNotice(`Saved — PG MCA Semester ${semester} basket (${selectedSubjectIds.length} papers).`);
      await loadScheme();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to save PG MCA basket.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = backendSubjects.filter((s) => {
    const q = poolSearch.trim().toLowerCase();
    if (!q) return true;
    return `${s.code || ''} ${s.name || ''}`.toLowerCase().includes(q);
  });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadScheme} />}
    >
      <SectionHeader
        eyebrow="PG MCA CURRICULUM"
        title={`MCA Department Basket · Sem ${semester}`}
        subtitle="Direct S1–S4 Semester Course Matrix"
      />

      {availableBatches.length > 0 ? (
        <SelectorField
          label="PG Batch"
          value={selectedBatch}
          options={availableBatches.map((b) => ({ value: b.name, label: b.name }))}
          onChange={setSelectedBatch}
        />
      ) : null}
      <SelectorField
        label="Semester"
        value={String(semester)}
        options={[1, 2, 3, 4].map((s) => ({ value: String(s), label: `Semester ${s}` }))}
        onChange={(v) => setSemester(Number(v))}
      />
      <SearchInput value={poolSearch} onChangeText={setPoolSearch} placeholder="Filter subjects..." />

      {error ? <ErrorBanner message={error} onRetry={loadScheme} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder, marginTop: 8 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      <View style={{ marginTop: 10 }}>
        {loading ? (
          <LoadingState label="Loading PG MCA pool..." />
        ) : filtered.length === 0 ? (
          <EmptyState title="No active MCA pool subjects found" />
        ) : (
          <>
            {filtered.map((s) => {
              const sid = Number(s.subject_id || s.id);
              const checked = selectedSubjectIds.includes(sid);
              return (
                <Card key={sid}>
                  <TouchableOpacity
                    disabled={readOnly}
                    onPress={() =>
                      setSelectedSubjectIds((p) =>
                        p.includes(sid) ? p.filter((x) => x !== sid) : [...p, sid]
                      )
                    }
                    style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: COLORS.primary }}>
                        {s.code} ({s.credits ?? 3} cr)
                      </Text>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: COLORS.text }}>{s.name}</Text>
                    </View>
                    <Badge label={checked ? '✓ Active' : 'Select'} tone={checked ? 'emerald' : 'slate'} />
                  </TouchableOpacity>
                  {checked ? (
                    <View style={{ marginTop: 8 }}>
                      <SelectorField
                        label="Category"
                        value={paperTypesBySubject[sid] || 'CORE'}
                        options={MCA_CATEGORIES.map((c) => ({ value: c, label: c }))}
                        onChange={(v) => setPaperTypesBySubject((p) => ({ ...p, [sid]: v }))}
                      />
                    </View>
                  ) : null}
                </Card>
              );
            })}
            {!readOnly ? (
              <ActionButton label="Save MCA Basket" loading={saving} onPress={handleSave} />
            ) : null}
          </>
        )}
      </View>
    </ScrollView>
  );
}
