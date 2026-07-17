import { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, Alert, ActivityIndicator, RefreshControl, KeyboardAvoidingView, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Colors, Spacing, BorderRadius, FontSize } from '../../utils/constants';

interface Notice {
  id: string;
  title: string;
  body: string;
  priority: string;
  created_at: string;
}

export default function AdminNotices() {
  const { profile } = useAuthStore();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [priority, setPriority] = useState<'normal' | 'urgent'>('normal');
  const [loading, setLoading] = useState(false);

  const fetchNotices = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('notices')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setNotices((data || []) as Notice[]);
    } catch (error) {
      console.error('Error:', error);
    }
  }, []);

  useEffect(() => { fetchNotices(); }, [fetchNotices]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchNotices();
    setRefreshing(false);
  }, [fetchNotices]);

  const handleSend = async () => {
    if (!title.trim() || !body.trim()) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }
    if (!profile) return;

    setLoading(true);
    try {
      const { error } = await supabase.from('notices').insert({
        admin_id: profile.id,
        title: title.trim(),
        body: body.trim(),
        priority,
      });
      if (error) throw error;

      // Trigger push notification (non-blocking)
      supabase.functions.invoke('send-notification', {
        body: { title: title.trim(), body: body.trim(), topic: 'all-residents' },
      }).catch(() => {});

      setTitle('');
      setBody('');
      setPriority('normal');
      setShowForm(false);
      fetchNotices();
      Alert.alert('Sent! ✅', 'Notice has been published to all residents.');
    } catch (error: any) {
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  const getTimeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Notices</Text>
        <TouchableOpacity onPress={() => setShowForm(!showForm)} activeOpacity={0.8}>
          <LinearGradient colors={[Colors.gradientStart, Colors.gradientEnd]} style={styles.addBtn}>
            <Ionicons name={showForm ? 'close' : 'add'} size={22} color="#fff" />
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* Create Notice Form */}
      {showForm && (
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>New Notice</Text>

          <TextInput
            style={styles.input}
            placeholder="Notice title"
            placeholderTextColor={Colors.outline}
            value={title}
            onChangeText={setTitle}
          />

          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Notice content..."
            placeholderTextColor={Colors.outline}
            value={body}
            onChangeText={setBody}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />

          <View style={styles.priorityRow}>
            <Text style={styles.priorityLabel}>Priority:</Text>
            {(['normal', 'urgent'] as const).map((p) => (
              <TouchableOpacity
                key={p}
                style={[styles.priorityChip, priority === p && (p === 'urgent' ? styles.urgentChipActive : styles.normalChipActive)]}
                onPress={() => setPriority(p)}
              >
                <Text style={[styles.priorityChipText, priority === p && styles.priorityChipTextActive]}>
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity onPress={handleSend} disabled={loading} activeOpacity={0.8}>
            <LinearGradient colors={[Colors.gradientStart, Colors.gradientEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.sendBtn}>
              {loading ? <ActivityIndicator color="#fff" /> : (
                <>
                  <Ionicons name="send" size={16} color="#fff" />
                  <Text style={styles.sendText}>Publish Notice</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}

      <FlatList
        data={notices}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primaryContainer} colors={[Colors.primaryContainer]} />}
        renderItem={({ item }) => (
          <View style={styles.noticeCard}>
            <View style={styles.noticeHeader}>
              {item.priority === 'urgent' && (
                <View style={styles.urgentBadge}>
                  <Ionicons name="alert-circle" size={12} color={Colors.accentCoral} />
                  <Text style={styles.urgentText}>URGENT</Text>
                </View>
              )}
              <View style={{ flex: 1 }} />
              <Text style={styles.noticeTime}>{getTimeAgo(item.created_at)}</Text>
            </View>
            <Text style={styles.noticeTitle}>{item.title}</Text>
            <Text style={styles.noticeBody}>{item.body}</Text>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="newspaper-outline" size={48} color={Colors.outline} />
            <Text style={styles.emptyTitle}>No notices yet</Text>
            <Text style={styles.emptySubtext}>Tap + to create your first notice</Text>
          </View>
        }
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.lg, paddingTop: 56, paddingBottom: Spacing.md },
  headerTitle: { fontSize: FontSize.xxl, fontWeight: '700', color: Colors.onSurface },
  addBtn: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  formCard: { marginHorizontal: Spacing.lg, backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.xl, padding: Spacing.lg, marginBottom: Spacing.md, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  formTitle: { fontSize: FontSize.lg, fontWeight: '700', color: Colors.onSurface, marginBottom: Spacing.md },
  input: { backgroundColor: Colors.surfaceContainerLowest, borderRadius: BorderRadius.lg, borderWidth: 1, borderColor: Colors.outlineVariant, paddingHorizontal: Spacing.md, paddingVertical: 12, color: Colors.onSurface, fontSize: FontSize.md, marginBottom: Spacing.sm },
  textArea: { minHeight: 80 },
  priorityRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: Spacing.md },
  priorityLabel: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, fontWeight: '500' },
  priorityChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: BorderRadius.full, backgroundColor: Colors.surfaceContainerLowest, borderWidth: 1, borderColor: Colors.outlineVariant },
  normalChipActive: { backgroundColor: `${Colors.accentGreen}20`, borderColor: Colors.accentGreen },
  urgentChipActive: { backgroundColor: `${Colors.accentCoral}20`, borderColor: Colors.accentCoral },
  priorityChipText: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, fontWeight: '500' },
  priorityChipTextActive: { color: Colors.onSurface, fontWeight: '600' },
  sendBtn: { borderRadius: BorderRadius.lg, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  sendText: { color: '#fff', fontSize: FontSize.md, fontWeight: '700' },
  listContent: { paddingHorizontal: Spacing.lg, paddingBottom: 100 },
  noticeCard: { backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.xl, padding: Spacing.md, marginBottom: Spacing.sm, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  noticeHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  urgentBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: `${Colors.accentCoral}20`, paddingHorizontal: 8, paddingVertical: 2, borderRadius: BorderRadius.full },
  urgentText: { fontSize: FontSize.xs, color: Colors.accentCoral, fontWeight: '700' },
  noticeTime: { fontSize: FontSize.xs, color: Colors.outline },
  noticeTitle: { fontSize: FontSize.lg, fontWeight: '600', color: Colors.onSurface, marginBottom: 4 },
  noticeBody: { fontSize: FontSize.md, color: Colors.onSurfaceVariant, lineHeight: 20 },
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyTitle: { fontSize: FontSize.lg, color: Colors.onSurfaceVariant, fontWeight: '600', marginTop: Spacing.md },
  emptySubtext: { fontSize: FontSize.sm, color: Colors.outline, marginTop: 4 },
});
