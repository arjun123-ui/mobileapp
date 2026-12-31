import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { parentService } from '../../api/parentService';
import principalService from '../../api/principalService';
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
  SectionHeader,
} from '../../components/ui/NativeUI';

export default function FacultyParentMessagesScreen({ roleLabel = 'Faculty' }) {
  const [channel, setChannel] = useState('PARENT'); // PARENT | PRINCIPAL
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);

  const [principalConvs, setPrincipalConvs] = useState([]);
  const [activePrincipalConvId, setActivePrincipalConvId] = useState(null);
  const [principalMsgs, setPrincipalMsgs] = useState([]);

  const [replyText, setReplyText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const loadConversations = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [pRes, prRes] = await Promise.all([
        parentService.getFacultyConversations().catch(() => ({ conversations: [] })),
        principalService.getFacultyPrincipalConversations().catch(() => ({ conversations: [] })),
      ]);
      const pList = Array.isArray(pRes?.conversations) ? pRes.conversations : [];
      const prList = Array.isArray(prRes?.conversations) ? prRes.conversations : [];
      setConversations(pList);
      setPrincipalConvs(prList);
      if (pList[0]?.id && !activeConvId) setActiveConvId(pList[0].id);
      if (prList[0]?.id && !activePrincipalConvId) setActivePrincipalConvId(prList[0].id);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to load conversations.');
    } finally {
      setLoading(false);
    }
  }, [activeConvId, activePrincipalConvId]);

  useEffect(() => {
    loadConversations();
  }, []);

  const loadMessages = useCallback(async () => {
    if (channel === 'PARENT' && activeConvId) {
      const res = await parentService.getFacultyConversationMessages(activeConvId).catch(() => ({ messages: [] }));
      setMessages(Array.isArray(res?.messages) ? res.messages : []);
    } else if (channel === 'PRINCIPAL' && activePrincipalConvId) {
      const res = await principalService
        .getFacultyPrincipalMessages(activePrincipalConvId)
        .catch(() => ({ messages: [] }));
      setPrincipalMsgs(Array.isArray(res?.messages) ? res.messages : []);
    }
  }, [channel, activeConvId, activePrincipalConvId]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const handleSend = async () => {
    if (!replyText.trim()) return;
    try {
      setSending(true);
      if (channel === 'PARENT' && activeConvId) {
        await parentService.sendFacultyReply(activeConvId, { message: replyText.trim() });
      } else if (channel === 'PRINCIPAL' && activePrincipalConvId) {
        await principalService.sendFacultyPrincipalReply(activePrincipalConvId, {
          message: replyText.trim(),
        });
      }
      setReplyText('');
      await loadMessages();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to send reply.');
    } finally {
      setSending(false);
    }
  };

  const list = channel === 'PARENT' ? conversations : principalConvs;
  const activeId = channel === 'PARENT' ? activeConvId : activePrincipalConvId;
  const thread = channel === 'PARENT' ? messages : principalMsgs;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadConversations} />}
    >
      <SectionHeader eyebrow={`${roleLabel} MESSAGES`} title="Messages Inbox" />
      <ChipBar
        options={[
          { value: 'PARENT', label: `Parent Threads (${conversations.length})` },
          { value: 'PRINCIPAL', label: `Principal (${principalConvs.length})` },
        ]}
        value={channel}
        onChange={setChannel}
      />

      {error ? <ErrorBanner message={error} onRetry={loadConversations} /> : null}

      <Card style={{ marginTop: 10 }}>
        <Text style={styles.h}>Conversations ({list.length})</Text>
        {loading ? (
          <LoadingState label="Loading conversations..." />
        ) : list.length === 0 ? (
          <EmptyState title="No active conversations" />
        ) : (
          list.map((c) => {
            const selected = String(c.id) === String(activeId);
            return (
              <TouchableOpacity
                key={c.id}
                onPress={() => (channel === 'PARENT' ? setActiveConvId(c.id) : setActivePrincipalConvId(c.id))}
                style={[styles.convRow, selected && styles.convActive]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.convName}>{c.parent_name || c.principal_name || c.title || 'Thread'}</Text>
                  <Text style={styles.convSub}>{c.student_name ? `Student: ${c.student_name}` : c.subject || ''}</Text>
                </View>
                {c.unread_count > 0 ? <Badge label={`${c.unread_count}`} tone="amber" /> : null}
              </TouchableOpacity>
            );
          })
        )}
      </Card>

      {activeId ? (
        <Card>
          <Text style={styles.h}>Messages</Text>
          {thread.length === 0 ? (
            <EmptyState title="No messages in thread" />
          ) : (
            thread.map((m, i) => (
              <View key={m.id || i} style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: COLORS.border }}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: COLORS.primary }}>
                  {m.sender_name || m.sender_role || 'Sender'}
                </Text>
                <Text style={{ fontSize: 13, color: COLORS.text, marginTop: 2 }}>{m.message || m.text}</Text>
              </View>
            ))
          )}
          <InputField label="Write Reply" value={replyText} onChangeText={setReplyText} multiline />
          <ActionButton label="Send Reply" loading={sending} onPress={handleSend} />
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  h: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginBottom: 8 },
  convRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 6,
  },
  convActive: { backgroundColor: COLORS.emeraldBg, borderColor: COLORS.primary },
  convName: { fontSize: 13, fontWeight: '800', color: COLORS.text },
  convSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
});
