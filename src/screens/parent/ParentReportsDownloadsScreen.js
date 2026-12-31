import React, { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, Text, View } from 'react-native';
import { parentService } from '../../api/parentService';
import { isMbaPgContext } from '../../pages/pg/shared/isMbaPgScope';
import { isMcaPgContext } from '../../pages/pg/shared/isMcaPgScope';
import MbaProgressReportScreen from '../pg/mba/MbaProgressReportScreen';
import McaProgressReportScreen from '../pg/mca/McaProgressReportScreen';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  InfoRow,
  LoadingState,
  SectionHeader,
  useOutletContext,
} from '../../components/ui/NativeUI';

export default function ParentReportsDownloadsScreen() {
  const { activeChild } = useOutletContext() || {};
  const [meta, setMeta] = useState(null);
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReports = useCallback(async () => {
    if (!activeChild?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      const [mRes, pRes] = await Promise.all([
        parentService.getReportsMeta({ student_id: activeChild.id }).catch(() => null),
        parentService.getProgressReport({ student_id: activeChild.id }).catch(() => null),
      ]);
      setMeta(mRes);
      setProgress(pRes);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load reports.');
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  if (isMbaPgContext({ contextData: activeChild || progress })) {
    return <MbaProgressReportScreen role="PARENT" studentId={activeChild?.id} />;
  }
  if (isMcaPgContext({ contextData: activeChild || progress })) {
    return <McaProgressReportScreen role="PARENT" studentId={activeChild?.id} />;
  }

  const handleDownload = async (params) => {
    try {
      setError('');
      await parentService.downloadReport(params);
      Alert.alert('Report Ready', 'Authenticated report downloaded cleanly.');
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to download report.');
    }
  };

  const semesters = Array.isArray(progress?.semesters) ? progress.semesters : [];
  const reports = Array.isArray(meta?.available_reports) ? meta.available_reports : [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadReports} />}
    >
      <SectionHeader eyebrow="REPORTS & DOWNLOADS" title="Academic Reports" />
      {error ? <ErrorBanner message={error} onRetry={loadReports} /> : null}
      {loading ? (
        <LoadingState label="Loading academic reports..." />
      ) : (
        <>
          <Card>
            <ActionButton
              label="Download Consolidated Report (PDF / CSV)"
              onPress={() => handleDownload({ student_id: activeChild?.id })}
            />
          </Card>

          {reports.map((rep, idx) => (
            <Card key={idx}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text }}>{rep.title || rep.name}</Text>
              <Text style={{ fontSize: 11, color: COLORS.textMuted, marginBottom: 8 }}>{rep.description || ''}</Text>
              <ActionButton
                label="Download"
                variant="secondary"
                onPress={() => handleDownload({ student_id: activeChild?.id, type: rep.type || rep.key })}
              />
            </Card>
          ))}

          {semesters.length === 0 ? (
            <EmptyState title="No semester mark records yet" />
          ) : (
            semesters.map((s, idx) => (
              <Card key={s.semester || idx}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.primary }}>
                    Semester {s.semester}
                  </Text>
                  <Badge label={`SGPA ${s.sgpa ?? '—'}`} tone="emerald" />
                </View>
                {(s.subjects || []).map((sub, i) => (
                  <InfoRow
                    key={i}
                    label={sub.subject_name || sub.course_code}
                    value={`${sub.total ?? '—'} (${sub.grade || '—'})`}
                  />
                ))}
              </Card>
            ))
          )}
        </>
      )}
    </ScrollView>
  );
}
