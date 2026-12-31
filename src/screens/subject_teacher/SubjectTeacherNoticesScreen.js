import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { subjectTeacherService } from '../../api/subjectTeacher';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  LoadingState,
  SectionHeader,
} from '../../components/ui/NativeUI';

export default function SubjectTeacherNoticesScreen() {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotices = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await subjectTeacherService.getNotices({ scope: 'inbox' });
      setNotices(Array.isArray(res) ? res : []);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load notices.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotices();
  }, [loadNotices]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadNotices} />}
    >
      <SectionHeader
        eyebrow="INBOX"
        title="Notices & Announcements"
        rightNode={
          <ActionButton
            label="Mark All Read"
            variant="secondary"
            onPress={() => subjectTeacherService.markAllNoticesRead().then(loadNotices).catch(() => {})}
          />
        }
      />
      {error ? <ErrorBanner message={error} onRetry={loadNotices} /> : null}
      {loading ? (
        <LoadingState label="Loading notices..." />
      ) : notices.length === 0 ? (
        <EmptyState title="No notices available" />
      ) : (
        notices.map((n, idx) => (
          <Card key={n.id || idx}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: COLORS.text, flex: 1 }}>
                {n.title}
              </Text>
              <Badge label={n.priority || 'NORMAL'} tone={n.priority === 'URGENT' ? 'rose' : 'slate'} />
            </View>
            <Text style={{ fontSize: 12, color: COLORS.textMuted }}>{n.message}</Text>
          </Card>
        ))
      )}
    </ScrollView>
  );
}
