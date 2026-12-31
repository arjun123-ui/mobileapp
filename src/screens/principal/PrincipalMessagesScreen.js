import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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
  SearchInput,
  SectionHeader,
  SelectorField,
} from '../../components/ui/NativeUI';

export default function PrincipalMessagesScreen() {
  const [academicLevel, setAcademicLevel] = useState('UG');
  const [allDepartments, setAllDepartments] = useState([]);
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [facultyList, setFacultyList] = useState([]);
  const [activeFacultyId, setActiveFacultyId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [draftText, setDraftText] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sendError, setSendError] = useState('');
  const dirSeqRef = useRef(0);
  const threadSeqRef = useRef(0);

  const fetchDirectory = useCallback(async () => {
    const seq = ++dirSeqRef.current;
    try {
      setLoading(true);
      setError('');
      const params = { academic_level: academicLevel };
      if (selectedDeptId) params.department_id = selectedDeptId;
      const res = await principalService.getMessagingDirectory(params);
      if (seq !== dirSeqRef.current) return;
      const depts = Array.isArray(res?.departments) ? res.departments : [];
      const facs = Array.isArray(res?.faculty) ? res.faculty : [];
      setAllDepartments(depts);
      setFacultyList(facs);
      if (!activeFacultyId && facs[0]?.id) {
        setActiveFacultyId(facs[0].id);
      }
    } catch (err) {
      if (seq !== dirSeqRef.current) return;
      setError(err?.response?.data?.detail || 'Failed to load messaging directory.');
    } finally {
      if (seq === dirSeqRef.current) setLoading(false);
    }
  }, [academicLevel, selectedDeptId]);

  useEffect(() => {
    setSelectedDeptId('');
    setActiveFacultyId(null);
  }, [academicLevel]);

  useEffect(() => {
    fetchDirectory();
  }, [fetchDirectory]);

  const loadThread = useCallback(async (facId) => {
    if (!facId) {
      setMessages([]);
      return;
    }
    const seq = ++threadSeqRef.current;
    try {
      setLoadingThread(true);
      const res = await principalService.getMessagingThread(facId, {
        academic_level: academicLevel,
      });
      if (seq !== threadSeqRef.current) return;
      setMessages(Array.isArray(res?.messages) ? res.messages : Array.isArray(res) ? res : []);
    } catch {
      if (seq === threadSeqRef.current) setMessages([]);
    } finally {
      if (seq === threadSeqRef.current) setLoadingThread(false);
    }
  }, [academicLevel]);

  useEffect(() => {
    loadThread(activeFacultyId);
  }, [activeFacultyId, loadThread]);

  const handleSend = async () => {
    if (!activeFacultyId || !draftText.trim()) return;
    try {
      setSending(true);
      setSendError('');
      await principalService.sendFacultyMessage({
        faculty_id: activeFacultyId,
        academic_level: academicLevel,
        ...(selectedDeptId ? { department_id: selectedDeptId } : {}),
        message: draftText.trim(),
      });
      setDraftText('');
      await loadThread(activeFacultyId);
    } catch (err) {
      setSendError(err?.response?.data?.detail || 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const filteredFaculty = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return facultyList.filter((f) => {
      if (!q) return true;
      return `${f.full_name || f.name || ''} ${f.department_name || ''} ${f.email || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [facultyList, searchQuery]);

  const activeFaculty = facultyList.find((f) => String(f.id) === String(activeFacultyId)) || null;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchDirectory} />}
    >
      <SectionHeader
        eyebrow="DIRECT MESSAGING"
        title="Principal ↔ Faculty Messages"
        subtitle="Select level, department, and faculty member"
      />

      <ChipBar
        options={[
          { value: 'UG', label: 'UG Faculty' },
          { value: 'PG', label: 'PG Faculty' },
        ]}
        value={academicLevel}
        onChange={setAcademicLevel}
      />

      <View style={{ marginTop: 10 }}>
        <SelectorField
          label="Filter Department"
          value={selectedDeptId}
          options={[
            { value: '', label: 'All Departments' },
            ...allDepartments.map((d) => ({ value: String(d.id), label: `${d.name} (${d.code || ''})` })),
          ]}
          onChange={setSelectedDeptId}
        />
        <SearchInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search faculty..." />
      </View>

      {error ? <ErrorBanner message={error} onRetry={fetchDirectory} /> : null}

      <Card style={{ marginTop: 10 }}>
        <Text style={styles.heading}>Faculty Directory ({filteredFaculty.length})</Text>
        {loading ? (
          <LoadingState label="Loading faculty..." />
        ) : filteredFaculty.length === 0 ? (
          <EmptyState title="No faculty found" />
        ) : (
          filteredFaculty.slice(0, 20).map((f) => {
            const selected = String(f.id) === String(activeFacultyId);
            return (
              <TouchableOpacity
                key={f.id}
                onPress={() => setActiveFacultyId(f.id)}
                style={[styles.facRow, selected && styles.facRowActive]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.facName}>{f.full_name || f.name || f.username}</Text>
                  <Text style={styles.facSub}>
                    {f.department_name || 'Department'} · {f.role || 'FACULTY'}
                  </Text>
                </View>
                {f.unread_count > 0 ? <Badge label={`${f.unread_count} new`} tone="amber" /> : null}
              </TouchableOpacity>
            );
          })
        )}
      </Card>

      {activeFaculty ? (
        <Card>
          <Text style={styles.heading}>
            Thread with {activeFaculty.full_name || activeFaculty.name}
          </Text>
          {loadingThread ? (
            <LoadingState label="Loading messages..." />
          ) : messages.length === 0 ? (
            <EmptyState title="No messages yet" message="Start a conversation below." />
          ) : (
            messages.map((m, idx) => (
              <View key={m.id || idx} style={styles.msgItem}>
                <Text style={styles.msgSender}>
                  {m.sender_name || (m.is_from_principal ? 'Principal' : activeFaculty.full_name)}
                </Text>
                <Text style={styles.msgBody}>{m.message || m.text}</Text>
              </View>
            ))
          )}
          {sendError ? <ErrorBanner message={sendError} /> : null}
          <InputField
            label="Reply"
            value={draftText}
            onChangeText={setDraftText}
            placeholder="Write a message..."
            multiline
          />
          <ActionButton label="Send Message" loading={sending} onPress={handleSend} />
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginBottom: 8 },
  facRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 6,
  },
  facRowActive: { backgroundColor: COLORS.emeraldBg, borderColor: COLORS.primary },
  facName: { fontSize: 13, fontWeight: '800', color: COLORS.text },
  facSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  msgItem: {
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  msgSender: { fontSize: 11, fontWeight: '800', color: COLORS.primary },
  msgBody: { fontSize: 13, color: COLORS.text, marginTop: 2 },
});
