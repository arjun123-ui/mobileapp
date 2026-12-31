import React, { useCallback, useEffect, useState } from 'react';
import { Modal, RefreshControl, ScrollView, Text, View } from 'react-native';
import { teacherService } from '../../api/teacherService';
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

export default function CourseRegistrationScreen() {
  const { user } = useAuth();
  const [auditData, setAuditData] = useState(null);
  const [semester, setSemester] = useState('1');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalStudent, setModalStudent] = useState(null);
  const [regConfig, setRegConfig] = useState(null);
  const [selection, setSelection] = useState({
    englishId: '',
    languageId: '',
    minor1Id: '',
    minor2Id: '',
    mdcId: '',
  });
  const [saving, setSaving] = useState(false);

  const loadAudit = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await teacherService.getCourseRegistrationAudit({ semester });
      setAuditData(res);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load course registration roster.');
    } finally {
      setLoading(false);
    }
  }, [semester]);

  useEffect(() => {
    loadAudit();
  }, [loadAudit]);

  if (isMbaPgContext({ user, contextData: auditData })) {
    return <MbaStudentSelectionScreen isClassTeacher semester={Number(semester) || 3} />;
  }
  if (isMcaPgContext({ user, contextData: auditData })) {
    return <McaCourseRegistrationScreen isClassTeacher />;
  }

  const openStudentPackage = async (st) => {
    try {
      setModalStudent(st);
      const cfg = await teacherService.getRegistrationConfig(
        st.student_id || st.id,
        st.enrollment_id,
        semester,
        auditData?.class_id
      );
      setRegConfig(cfg);
      const cur = cfg?.current_selection || {};
      setSelection({
        englishId: String(cur.english_id || cur.english || ''),
        languageId: String(cur.language_id || cur.second_language_id || ''),
        minor1Id: String(cur.minor_1_id || cur.minor_1 || ''),
        minor2Id: String(cur.minor_2_id || cur.minor_2 || ''),
        mdcId: String(cur.mdc_id || cur.mdc || ''),
      });
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load student package options.');
    }
  };

  const handleSavePackage = async () => {
    if (!modalStudent) return;
    try {
      setSaving(true);
      await teacherService.saveCompleteRegistration({
        student_id: modalStudent.student_id || modalStudent.id,
        enrollment_id: modalStudent.enrollment_id,
        semester: Number(semester),
        academic_class_id: auditData?.class_id,
        english_id: selection.englishId ? Number(selection.englishId) : null,
        second_language_id: selection.languageId ? Number(selection.languageId) : null,
        minor_1_id: selection.minor1Id ? Number(selection.minor1Id) : null,
        minor_2_id: selection.minor2Id ? Number(selection.minor2Id) : null,
        mdc_id: selection.mdcId ? Number(selection.mdcId) : null,
      });
      setModalStudent(null);
      await loadAudit();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not save student course package.');
    } finally {
      setSaving(false);
    }
  };

  const roster = Array.isArray(auditData?.students) ? auditData.students : [];
  const opts = regConfig?.options || regConfig || {};

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAudit} />}
    >
      <SectionHeader eyebrow="COURSE PACKAGE ALLOCATION" title="Class Course Registration" />
      <SelectorField
        label="Semester"
        value={semester}
        options={[1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({ value: String(s), label: `Semester ${s}` }))}
        onChange={setSemester}
      />

      {error ? <ErrorBanner message={error} onRetry={loadAudit} /> : null}

      {loading ? (
        <LoadingState label="Loading registration status..." />
      ) : roster.length === 0 ? (
        <EmptyState title="No students found" />
      ) : (
        roster.map((st, idx) => (
          <Card key={st.student_id || st.id || idx}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text }}>
                  {st.student_name || st.full_name}
                </Text>
                <Text style={{ fontSize: 11, color: COLORS.textMuted }}>
                  Roll: {st.roll_number || '—'} · Adm: {st.admission_number || '—'}
                </Text>
              </View>
              <Badge label={st.is_registered ? 'Registered' : 'Pending'} tone={st.is_registered ? 'emerald' : 'amber'} />
            </View>
            <View style={{ marginTop: 8 }}>
              <ActionButton
                label={st.is_registered ? 'Edit Package' : 'Register Package'}
                variant="secondary"
                onPress={() => openStudentPackage(st)}
              />
            </View>
          </Card>
        ))
      )}

      <Modal visible={Boolean(modalStudent)} animationType="slide" onRequestClose={() => setModalStudent(null)}>
        <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 18 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', marginBottom: 12 }}>
            Course Package · {modalStudent?.student_name || modalStudent?.full_name}
          </Text>
          <SelectorField
            label="2. English / AEC"
            value={selection.englishId}
            options={[{ value: '', label: '-- Select English / AEC --' }, ...(opts.english_courses || []).map((c) => ({ value: String(c.id), label: `${c.code} · ${c.name}` }))]}
            onChange={(v) => setSelection((s) => ({ ...s, englishId: v }))}
          />
          <SelectorField
            label="3. Second Language"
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
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><ActionButton label="Cancel" variant="secondary" onPress={() => setModalStudent(null)} /></View>
            <View style={{ flex: 1 }}><ActionButton label="Save Package" loading={saving} onPress={handleSavePackage} /></View>
          </View>
        </ScrollView>
      </Modal>
    </ScrollView>
  );
}
