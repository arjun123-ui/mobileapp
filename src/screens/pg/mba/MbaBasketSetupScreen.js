import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import mbaBasketService from '../../../api/pg/mbaBasketService';
import { isCommonFlowSemester } from '../../../pages/pg/shared/mbaRules';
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
} from '../../../components/ui/NativeUI';

export default function MbaBasketSetupScreen({ initialSemester = 3, readOnly = false }) {
  const [selectedBatch, setSelectedBatch] = useState('');
  const [availableBatches, setAvailableBatches] = useState([]);
  const [semester, setSemester] = useState(Number(initialSemester) || 3);
  const [schemeId, setSchemeId] = useState(null);
  const [backendSubjects, setBackendSubjects] = useState([]);
  const [coreSubjectIds, setCoreSubjectIds] = useState([]);
  const [tracks, setTracks] = useState([]);
  const [activeTrackIdx, setActiveTrackIdx] = useState(0);
  const [newTrackCode, setNewTrackCode] = useState('');
  const [newTrackName, setNewTrackName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const isCommon = isCommonFlowSemester(semester);

  const loadScheme = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      setCoreSubjectIds([]);
      setTracks([]);
      const res = await mbaBasketService.getSchemes({
        ...(selectedBatch ? { batch: selectedBatch } : {}),
        semester,
      });
      const batchesList = Array.isArray(res?.available_batches) ? res.available_batches : [];
      setAvailableBatches(batchesList);
      if (!selectedBatch && batchesList[0]?.name) setSelectedBatch(batchesList[0].name);

      setBackendSubjects(Array.isArray(res?.available_subjects) ? res.available_subjects : []);
      const active =
        res?.scheme || (Array.isArray(res?.schemes) && res.schemes[0]) || null;
      setSchemeId(active?.id || null);

      const coreArr = Array.isArray(active?.core_subjects)
        ? active.core_subjects.map((s) => Number(s.subject_id || s.id)).filter(Boolean)
        : [];
      setCoreSubjectIds(coreArr);

      const mappedTracks = Array.isArray(active?.tracks)
        ? active.tracks.map((t) => ({
            id: t.id,
            code: String(t.code || '').toUpperCase(),
            name: String(t.name || ''),
            major_required_count: Number(t.major_required_count ?? 4),
            minor_required_count: Number(t.minor_required_count ?? 1),
            major_pool_subject_ids: (t.major_pool_subjects || []).map((s) => Number(s.subject_id || s.id)).filter(Boolean),
            minor_pool_subject_ids: (t.minor_pool_subjects || []).map((s) => Number(s.subject_id || s.id)).filter(Boolean),
            internship_pool_subject_ids: (t.internship_pool_subjects || []).map((s) => Number(s.subject_id || s.id)).filter(Boolean),
          }))
        : [];
      setTracks(mappedTracks);
      setActiveTrackIdx(0);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load MBA scheme.');
    } finally {
      setLoading(false);
    }
  }, [selectedBatch, semester]);

  useEffect(() => {
    loadScheme();
  }, [loadScheme]);

  const activeTrack = tracks[activeTrackIdx] || null;

  const handleAddTrack = () => {
    const code = newTrackCode.trim().toUpperCase();
    const name = newTrackName.trim();
    if (!code || !name) return;
    setTracks((prev) => [
      ...prev,
      {
        code,
        name,
        major_required_count: 4,
        minor_required_count: 1,
        major_pool_subject_ids: [],
        minor_pool_subject_ids: [],
        internship_pool_subject_ids: [],
      },
    ]);
    setNewTrackCode('');
    setNewTrackName('');
    setActiveTrackIdx(tracks.length);
  };

  const toggleTrackPaper = (sid, poolKey) => {
    if (readOnly || !activeTrack) return;
    const idNum = Number(sid);
    setTracks((prev) =>
      prev.map((t, idx) => {
        if (idx !== activeTrackIdx) return t;
        const curr = t[poolKey] || [];
        const has = curr.includes(idNum);
        return {
          ...t,
          major_pool_subject_ids:
            poolKey === 'major_pool_subject_ids'
              ? has
                ? curr.filter((x) => x !== idNum)
                : [...curr, idNum]
              : (t.major_pool_subject_ids || []).filter((x) => x !== idNum),
          minor_pool_subject_ids:
            poolKey === 'minor_pool_subject_ids'
              ? has
                ? curr.filter((x) => x !== idNum)
                : [...curr, idNum]
              : (t.minor_pool_subject_ids || []).filter((x) => x !== idNum),
          internship_pool_subject_ids:
            poolKey === 'internship_pool_subject_ids'
              ? has
                ? curr.filter((x) => x !== idNum)
                : [...curr, idNum]
              : (t.internship_pool_subject_ids || []).filter((x) => x !== idNum),
        };
      })
    );
  };

  const handleSave = async () => {
    if (readOnly) return;
    const targetBatch = selectedBatch || availableBatches[0]?.name || '';
    if (!targetBatch) return;
    try {
      setSaving(true);
      setError('');
      setNotice('');
      const saved = await mbaBasketService.saveScheme({
        batch: targetBatch,
        semester,
        is_common_flow: isCommon,
        core_subject_ids: coreSubjectIds,
      });
      const sid = saved?.id || saved?.scheme_id || schemeId;
      if (!isCommon && sid) {
        await mbaBasketService.updateSchemeTracks(sid, {
          core_subject_ids: coreSubjectIds,
          tracks,
        });
      }
      setNotice(`Saved — PG MBA Semester ${semester} basket persisted.`);
      await loadScheme();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not save MBA basket scheme.');
    } finally {
      setSaving(false);
    }
  };

  const filteredSubs = backendSubjects.filter((s) => {
    const q = searchQuery.trim().toLowerCase();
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
        eyebrow="PG MBA CURRICULUM"
        title={`MBA Department Basket · Sem ${semester}`}
        subtitle={isCommon ? 'Common Core Papers Flow' : 'Specialization Matrix (Major + Minor)'}
      />

      {availableBatches.length > 0 ? (
        <SelectorField
          label="Batch"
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

      {error ? <ErrorBanner message={error} onRetry={loadScheme} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      <SearchInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Filter subjects..." />

      {loading ? (
        <LoadingState label="Loading MBA subjects..." />
      ) : (
        <View style={{ marginTop: 10 }}>
          <Card>
            <Text style={styles.h}>Common Core Subjects ({coreSubjectIds.length})</Text>
            {filteredSubs.length === 0 ? (
              <EmptyState title="No active MBA subjects in pool" />
            ) : (
              filteredSubs.map((sub) => {
                const sid = Number(sub.subject_id || sub.id);
                const checked = coreSubjectIds.includes(sid);
                return (
                  <TouchableOpacity
                    key={sid}
                    disabled={readOnly}
                    onPress={() =>
                      setCoreSubjectIds((p) => (p.includes(sid) ? p.filter((x) => x !== sid) : [...p, sid]))
                    }
                    style={styles.row}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: COLORS.primary }}>{sub.code}</Text>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: COLORS.text }}>{sub.name}</Text>
                    </View>
                    <Badge label={checked ? '✓ CORE' : 'Tap to add'} tone={checked ? 'emerald' : 'slate'} />
                  </TouchableOpacity>
                );
              })
            )}
          </Card>

          {!isCommon ? (
            <Card>
              <Text style={styles.h}>Specialization Tracks ({tracks.length})</Text>
              {!readOnly ? (
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                  <View style={{ flex: 1 }}>
                    <InputField placeholder="Code (FIN)" value={newTrackCode} onChangeText={setNewTrackCode} />
                  </View>
                  <View style={{ flex: 2 }}>
                    <InputField placeholder="Track Name (Finance)" value={newTrackName} onChangeText={setNewTrackName} />
                  </View>
                  <ActionButton label="+ Add" onPress={handleAddTrack} />
                </View>
              ) : null}
              {tracks.length > 0 ? (
                <>
                  <SelectorField
                    label="Active Track"
                    value={String(activeTrackIdx)}
                    options={tracks.map((t, i) => ({ value: String(i), label: `${t.code} · ${t.name}` }))}
                    onChange={(v) => setActiveTrackIdx(Number(v))}
                  />
                  {activeTrack
                    ? filteredSubs.map((sub) => {
                        const sid = Number(sub.subject_id || sub.id);
                        const inMajor = activeTrack.major_pool_subject_ids?.includes(sid);
                        const inMinor = activeTrack.minor_pool_subject_ids?.includes(sid);
                        return (
                          <View key={sid} style={styles.row}>
                            <View style={{ flex: 1 }}>
                              <Text style={{ fontSize: 11, fontWeight: '800', color: COLORS.primary }}>{sub.code}</Text>
                              <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.text }}>{sub.name}</Text>
                            </View>
                            <TouchableOpacity
                              disabled={readOnly}
                              onPress={() => toggleTrackPaper(sid, 'major_pool_subject_ids')}
                              style={[styles.pill, inMajor && styles.pillActive]}
                            >
                              <Text style={[styles.pillText, inMajor && styles.pillTextActive]}>Major</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              disabled={readOnly}
                              onPress={() => toggleTrackPaper(sid, 'minor_pool_subject_ids')}
                              style={[styles.pill, inMinor && styles.pillAmber]}
                            >
                              <Text style={[styles.pillText, inMinor && { color: '#92400e' }]}>Minor</Text>
                            </TouchableOpacity>
                          </View>
                        );
                      })
                    : null}
                </>
              ) : null}
            </Card>
          ) : null}

          {!readOnly ? (
            <ActionButton label="Save MBA Basket Scheme" loading={saving} onPress={handleSave} />
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  h: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginBottom: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#f8fafc',
  },
  pillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  pillAmber: { backgroundColor: COLORS.amberBg, borderColor: COLORS.amberBorder },
  pillText: { fontSize: 11, fontWeight: '700', color: COLORS.text },
  pillTextActive: { color: '#fff' },
});
