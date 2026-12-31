import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import studentService from '../../api/studentService';
import { useAuth } from '../../context/AuthContext';
import { isMbaPgContext } from '../../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../../pages/pg/shared/isMcaPgScope';
import MbaStudentSelectionScreen from '../pg/mba/MbaStudentSelectionScreen';
import McaCourseRegistrationScreen from '../pg/mca/McaCourseRegistrationScreen';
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

export default function StudentCourseRegistrationScreen() {
  const { user } = useAuth();
  const [semester, setSemester] = useState('1');
  const [regData, setRegData] = useState(null);
  const [selection, setSelection] = useState({
    englishId: '',
    languageId: '',
    minor1Id: '',
    minor2Id: '',
    mdcId: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadConfig = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await studentService.getCourseRegistration(semester);
      setRegData(res);
      const cur = res?.current_selection || {};
      setSelection({
        englishId: String(cur.english_id || cur.english || ''),
        languageId: String(cur.language_id || cur.second_language_id || ''),
        minor1Id: String(cur.minor_1_id || cur.minor_1 || ''),
        minor2Id: String(cur.minor_2_id || cur.minor_2 || ''),
        mdcId: String(cur.mdc_id || cur.mdc || ''),
      });
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load course registration options.');
    } finally {
      setLoading(false);
    }
  }, [semester]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  if (isMbaPgContext({ user, contextData: regData })) {
    return <MbaStudentSelectionScreen semester={Number(semester) || 3} />;
  }
  if (isMcaPgContext({ user, contextData: regData })) {
    return <McaCourseRegistrationScreen />;
  }

  const handleSave = async () => {
    try {
      setSaving(true);
      setError('');
      setNotice('');
      await studentService.submitCourseRegistration({
        semester: Number(semester),
        english_id: selection.englishId ? Number(selection.englishId) : null,
        second_language_id: selection.languageId ? Number(selection.languageId) : null,
        minor_1_id: selection.minor1Id ? Number(selection.minor1Id) : null,
        minor_2_id: selection.minor2Id ? Number(selection.minor2Id) : null,
        mdc_id: selection.mdcId ? Number(selection.mdcId) : null,
      });
      setNotice('Course registration saved and synchronized.');
      await loadConfig();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not submit course registration.');
    } finally {
      setSaving(false);
    }
  };

  const opts = regData?.options || regData || {};
  const coreCourses = Array.isArray(opts.core_courses) ? opts.core_courses : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadConfig} />}
    >
      <SectionHeader eyebrow="COURSE SELECTION" title="My Course Registration" />
      <SelectorField
        label="Semester"
        value={semester}
        options={[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({ value: String(s), label: `Semester ${s}` }))}
        onChange={setSemester}
      />

      {error ? <ErrorBanner message={error} onRetry={loadConfig} /> : null}
      {notice ? (
        <Card style={{ backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.emeraldText }}>{notice}</Text>
        </Card>
      ) : null}

      {loading ? (
        <LoadingState label="Loading eligible courses..." />
      ) : (
        <>
          <Card>
            <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.primary, marginBottom: 6 }}>
              1. Mandatory Core Subject(s)
            </Text>
            {coreCourses.length === 0 ? (
              <Text style={{ fontSize: 12, color: COLORS.textMuted }}>Auto-linked from department basket.</Text>
            ) : (
              coreCourses.map((c, i) => (
                <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.text }}>
                    ✓ {c.code} · {c.name}
                  </Text>
                  <Badge label="CORE" tone="emerald" />
                </View>
              ))
            )}
          </Card>

          <Card>
            <SelectorField
              label="2. English / AEC"
              value={selection.englishId}
              options={[{ value: '', label: '-- Select English / AEC --' }, ...(opts.english_courses || []).map((c) => ({ value: String(c.id), label: `${c.code} · ${c.name}` }))]}
              onChange={(v) => setSelection((s) => ({ ...s, englishId: v }))}
            />
            <SelectorField
              label="3. Second Language Choice"
              value={selection.languageId}
              options={[{ value: '', label: '-- Select Language --' }, ...(opts.second_languages || []).map((c) => ({ value: String(c.id), label: `${c.code} · ${c.name}` }))]}
              onChange={(v) => setSelection((s) => ({ ...s, languageId: v }))}
            />
            <SelectorField
              label="4. Minor 1"
              value={selection.minor1Id}
              options={[{ value: '', label: '-- Select Minor 1 --' }, ...(opts.minor_1_courses || []).map((c) => ({ value: String(c.id), label: `${c.code} · ${c.name}` }))]}
              onChange={(v) => setSelection((s) => ({ ...s, minor1Id: v }))}
            />
            <SelectorField
              label="5. Minor 2"
              value={selection.minor2Id}
              options={[{ value: '', label: '-- Select Minor 2 --' }, ...(opts.minor_2_courses || []).map((c) => ({ value: String(c.id), label: `${c.code} · ${c.name}` }))]}
              onChange={(v) => setSelection((s) => ({ ...s, minor2Id: v }))}
            />
            <SelectorField
              label="6. MDC / Elective"
              value={selection.mdcId}
              options={[{ value: '', label: '-- Select MDC --' }, ...(opts.mdc_courses || []).map((c) => ({ value: String(c.id), label: `${c.code} · ${c.name}` }))]}
              onChange={(v) => setSelection((s) => ({ ...s, mdcId: v }))}
            />
          </Card>

          <ActionButton label="Save Course Registration" loading={saving} onPress={handleSave} />
        </>
      )}
    </ScrollView>
  );
}
