import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import mbaBasketService from '../../../api/pg/mbaBasketService';
import { getEligibleMinorSubjects, validateMbaSelection } from '../../../pages/pg/shared/mbaRules';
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
} from '../../../components/ui/NativeUI';

export default function MbaStudentSelectionScreen({
  batch = '',
  semester = 3,
  studentId = null,
  isClassTeacher = false,
  onClose = null,
  onSelectionSaved = null,
}) {
  const [activeStudentId, setActiveStudentId] = useState(studentId ? String(studentId) : '');
  const [options, setOptions] = useState(null);
  const [majorTrackId, setMajorTrackId] = useState('');
  const [selectedMinorIds, setSelectedMinorIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadOptions = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await mbaBasketService.getSelectionOptions({
        ...(batch ? { batch } : {}),
        semester,
        ...(activeStudentId ? { student_id: activeStudentId } : {}),
      });
      setOptions(res);
      const tracks = Array.isArray(res?.tracks) ? res.tracks : [];
      const cur = res?.current_selection;
      if (cur) {
        setMajorTrackId(cur.major_track_id ? String(cur.major_track_id) : '');
        setSelectedMinorIds((cur.selected_minor_subject_ids || []).map(Number));
      } else if (tracks[0]?.id) {
        setMajorTrackId(String(tracks[0].id));
      }
    } catch (err) {
      setError(err?.response?.data?.detail || 'Unable to load MBA specialization options.');
    } finally {
      setLoading(false);
    }
  }, [batch, semester, activeStudentId]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  const tracks = Array.isArray(options?.tracks) ? options.tracks : [];
  const activeTrack = tracks.find((t) => String(t.id) === String(majorTrackId)) || tracks[0] || null;
  const eligibleMinors = getEligibleMinorSubjects(tracks, majorTrackId);
  const requiredMinors = Number(activeTrack?.minor_required_count ?? 1);

  const handleSave = async () => {
    const check = validateMbaSelection({
      isCommonFlow: Boolean(options?.is_common_flow),
      majorTrack: activeTrack,
      selectedMinorIds,
      eligibleMinorSubjects: eligibleMinors,
    });
    if (!check.valid) {
      setError(check.message);
      return;
    }
    try {
      setSubmitting(true);
      setError('');
      await mbaBasketService.submitSelection({
        scheme_id: options?.scheme?.id || options?.scheme_id,
        ...(options?.scheme?.batch_name || batch ? { batch: options?.scheme?.batch_name || batch } : {}),
        semester,
        ...(activeStudentId ? { student_id: activeStudentId } : {}),
        major_track_id: Number(activeTrack.id),
        selected_minor_subject_ids: selectedMinorIds.map(Number),
      });
      setNotice('MBA Course Package Registered.');
      if (onSelectionSaved) await onSelectionSaved();
      if (onClose) onClose();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not save MBA registration.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadOptions} />}
    >
      <SectionHeader
        eyebrow="PG MBA SELECTION"
        title={`Course Registration · Sem ${semester}`}
        rightNode={onClose ? <ActionButton label="Close" variant="secondary" onPress={onClose} /> : null}
      />

      {error ? <ErrorBanner message={error} onRetry={loadOptions} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      {isClassTeacher && Array.isArray(options?.roster) && options.roster.length > 0 ? (
        <SelectorField
          label="Student"
          value={activeStudentId}
          options={options.roster.map((r) => ({
            value: String(r.student_id || r.id),
            label: `${r.full_name || r.student_name} (${r.roll_number || '—'})`,
          }))}
          onChange={setActiveStudentId}
        />
      ) : null}

      {loading ? (
        <LoadingState label="Loading MBA courses..." />
      ) : !options?.scheme ? (
        <EmptyState title="No published MBA scheme for this semester" />
      ) : (
        <>
          <Card>
            <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.primary, marginBottom: 6 }}>
              1. Common Core Papers (Mandatory)
            </Text>
            {(options.core_subjects || []).map((c, i) => (
              <Text key={i} style={{ fontSize: 12, color: COLORS.text, marginTop: 3 }}>
                ✓ {c.code} · {c.name}
              </Text>
            ))}
          </Card>

          {!options.is_common_flow && tracks.length > 0 ? (
            <Card>
              <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.primary, marginBottom: 8 }}>
                2. Major Specialization Track
              </Text>
              <SelectorField
                value={majorTrackId}
                options={tracks.map((t) => ({ value: String(t.id), label: `${t.code} · ${t.name}` }))}
                onChange={(v) => {
                  setMajorTrackId(v);
                  setSelectedMinorIds([]);
                }}
              />
              {(activeTrack?.major_pool_subjects || []).map((m, i) => (
                <Text key={i} style={{ fontSize: 12, color: COLORS.text, marginTop: 3 }}>
                  • Major: {m.code} · {m.name}
                </Text>
              ))}

              <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.primary, marginTop: 14, marginBottom: 6 }}>
                3. Cross-Track Minor Selection (Pick {requiredMinors})
              </Text>
              {Array.from({ length: requiredMinors }, (_, slotIdx) => (
                <SelectorField
                  key={slotIdx}
                  label={`Minor Choice ${slotIdx + 1}`}
                  value={String(selectedMinorIds[slotIdx] || '')}
                  options={[
                    { value: '', label: '-- Select Minor Paper --' },
                    ...eligibleMinors.map((em) => ({
                      value: String(em.id),
                      label: `${em.code} · ${em.name} (${em.track_code || ''})`,
                    })),
                  ]}
                  onChange={(val) => {
                    const next = [...selectedMinorIds];
                    if (val) next[slotIdx] = Number(val);
                    else next.splice(slotIdx, 1);
                    setSelectedMinorIds(next);
                  }}
                />
              ))}
            </Card>
          ) : null}

          <ActionButton label="Save Course Registration" loading={submitting} onPress={handleSave} />
        </>
      )}
    </ScrollView>
  );
}
