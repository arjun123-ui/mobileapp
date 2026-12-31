import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { parentService } from '../../api/parentService';
import {
  ActionButton,
  Badge,
  Card,
  COLORS,
  EmptyState,
  ErrorBanner,
  LoadingState,
  SectionHeader,
  useOutletContext,
} from '../../components/ui/NativeUI';

export default function ParentAnnouncementsScreen() {
  const { activeChild } = useOutletContext() || {};
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotices = useCallback(async () => {
    if (!activeChild?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      const res = await parentService.getAnnouncements({ student_id: activeChild.id });
      const list = Array.isArray(res?.announcements)
        ? res.announcements
        : Array.isArray(res?.results)
        ? res.results
        : Array.isArray(res)
        ? res
        : [];
      setNotices(list);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load announcements.');
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id]);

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
        eyebrow="CAMPUS UPDATES"
        title="Announcements"
        rightNode={
          <ActionButton
            label="Mark All Read"
            variant="secondary"
            onPress={() =>
              parentService
                .markAllAnnouncementsRead({ student_id: activeChild?.id })
                .then(loadNotices)
                .catch(() => {})
            }
          />
        }
      />
      {error ? <ErrorBanner message={error} onRetry={loadNotices} /> : null}
      {loading ? (
        <LoadingState label="Loading announcements..." />
      ) : notices.length === 0 ? (
        <EmptyState title="No announcements available" />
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
