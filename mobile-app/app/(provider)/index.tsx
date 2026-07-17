import { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Colors, Spacing, BorderRadius, FontSize } from '../../utils/constants';

interface Job {
  id: string;
  status: string;
  quoted_price: number | null;
  started_at: string | null;
  completed_at: string | null;
  complaints: {
    title: string;
    description: string;
    ai_category: string | null;
    profiles: { name: string; flat_number: string | null } | null;
  } | null;
}

const JOB_STATUS_COLORS: Record<string, { color: string; bg: string }> = {
  offered: { color: Colors.statusPending, bg: `${Colors.statusPending}20` },
  accepted: { color: Colors.statusInProgress, bg: `${Colors.statusInProgress}20` },
  'in-progress': { color: Colors.accentTeal, bg: `${Colors.accentTeal}20` },
  completed: { color: Colors.statusResolved, bg: `${Colors.statusResolved}20` },
  rejected: { color: Colors.statusRejected, bg: `${Colors.statusRejected}20` },
};

export default function ProviderDashboard() {
  const { profile } = useAuthStore();
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<string>('all');

  const fetchJobs = useCallback(async () => {
    if (!profile) return;
    try {
      // First get provider record
      const { data: providerData } = await supabase
        .from('service_providers')
        .select('id')
        .eq('user_id', profile.id)
        .single();

      if (!providerData) return;

      const { data, error } = await supabase
        .from('jobs')
        .select('*, complaints:complaint_id(title, description, ai_category, profiles:user_id(name, flat_number))')
        .eq('provider_id', providerData.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setJobs((data || []) as Job[]);
    } catch (error) {
      console.error('Error:', error);
    }
  }, [profile]);

  useEffect(() => { fetchJobs(); }, [fetchJobs]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchJobs();
    setRefreshing(false);
  }, [fetchJobs]);

  const updateJobStatus = async (jobId: string, newStatus: string) => {
    try {
      const updateData: any = { status: newStatus };
      if (newStatus === 'in-progress') updateData.started_at = new Date().toISOString();
      if (newStatus === 'completed') updateData.completed_at = new Date().toISOString();

      const { error } = await supabase.from('jobs').update(updateData).eq('id', jobId);
      if (error) throw error;
      fetchJobs();
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  };

  const filteredJobs = filter === 'all' ? jobs : jobs.filter((j) => j.status === filter);

  const activeJobs = jobs.filter((j) => ['offered', 'accepted', 'in-progress'].includes(j.status)).length;
  const completedJobs = jobs.filter((j) => j.status === 'completed' || j.status === 'verified').length;
  const totalEarnings = jobs
    .filter((j) => j.status === 'completed' || j.status === 'verified')
    .reduce((sum, j) => sum + (j.quoted_price || 0), 0);

  const renderJob = ({ item }: { item: Job }) => {
    const statusStyle = JOB_STATUS_COLORS[item.status] || JOB_STATUS_COLORS.offered;
    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.complaints?.title || 'Unknown Job'}
          </Text>
          <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
            <Text style={[styles.statusText, { color: statusStyle.color }]}>{item.status}</Text>
          </View>
        </View>

        {item.complaints?.description && (
          <Text style={styles.cardDesc} numberOfLines={2}>{item.complaints.description}</Text>
        )}

        <View style={styles.cardMeta}>
          <View style={styles.metaItem}>
            <Text style={styles.metaText}>
              {item.complaints?.profiles?.name || 'Unknown'}
              {item.complaints?.profiles?.flat_number ? ` • ${item.complaints.profiles.flat_number}` : ''}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {item.quoted_price != null && item.quoted_price > 0 && (
              <View style={styles.priceTag}>
                <Text style={styles.priceText}>₹{item.quoted_price}</Text>
              </View>
            )}
            {item.complaints?.ai_category && (
              <View style={styles.aiTag}>
                <Ionicons name="sparkles" size={10} color={Colors.tertiary} />
                <Text style={styles.aiTagText}>{item.complaints.ai_category}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actions}>
          {item.status === 'offered' && (
            <>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: `${Colors.statusResolved}20` }]}
                onPress={() => updateJobStatus(item.id, 'accepted')}
              >
                <Ionicons name="checkmark" size={16} color={Colors.statusResolved} />
                <Text style={[styles.actionText, { color: Colors.statusResolved }]}>Accept</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: `${Colors.statusRejected}20` }]}
                onPress={() => updateJobStatus(item.id, 'rejected')}
              >
                <Ionicons name="close" size={16} color={Colors.statusRejected} />
                <Text style={[styles.actionText, { color: Colors.statusRejected }]}>Decline</Text>
              </TouchableOpacity>
            </>
          )}
          {item.status === 'accepted' && (
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: `${Colors.accentTeal}20` }]}
              onPress={() => updateJobStatus(item.id, 'in-progress')}
            >
              <Ionicons name="play" size={16} color={Colors.accentTeal} />
              <Text style={[styles.actionText, { color: Colors.accentTeal }]}>Start Work</Text>
            </TouchableOpacity>
          )}
          {item.status === 'in-progress' && (
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: `${Colors.statusResolved}20` }]}
              onPress={() => updateJobStatus(item.id, 'completed')}
            >
              <Ionicons name="checkmark-done" size={16} color={Colors.statusResolved} />
              <Text style={[styles.actionText, { color: Colors.statusResolved }]}>Mark Complete</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Welcome back,</Text>
          <Text style={styles.userName}>{profile?.name || 'Provider'}</Text>
        </View>
        <TouchableOpacity style={styles.avatarBtn} onPress={() => router.push('/(provider)/profile' as any)}>
          <LinearGradient colors={[Colors.accentAmber, '#FFA726']} style={styles.avatar}>
            <Ionicons name="construct" size={20} color="#fff" />
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        <View style={[styles.statCard, { borderColor: `${Colors.statusPending}30` }]}>
          <Text style={[styles.statNum, { color: Colors.statusPending }]}>{activeJobs}</Text>
          <Text style={styles.statLabel}>Active</Text>
        </View>
        <View style={[styles.statCard, { borderColor: `${Colors.statusResolved}30` }]}>
          <Text style={[styles.statNum, { color: Colors.statusResolved }]}>{completedJobs}</Text>
          <Text style={styles.statLabel}>Done</Text>
        </View>
        <View style={[styles.statCard, { borderColor: `${Colors.accentGreen}30` }]}>
          <Text style={[styles.statNum, { color: Colors.accentGreen }]}>₹{totalEarnings > 999 ? `${(totalEarnings/1000).toFixed(1)}k` : totalEarnings}</Text>
          <Text style={styles.statLabel}>Earned</Text>
        </View>
      </View>

      {/* Filter */}
      <FlatList
        horizontal
        data={['all', 'offered', 'accepted', 'in-progress', 'completed']}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
        keyExtractor={(item) => item}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.filterChip, filter === item && styles.filterChipActive]}
            onPress={() => setFilter(item)}
          >
            <Text style={[styles.filterChipText, filter === item && styles.filterChipTextActive]}>
              {item === 'all' ? 'All' : item.charAt(0).toUpperCase() + item.slice(1)}
            </Text>
          </TouchableOpacity>
        )}
      />

      <FlatList
        data={filteredJobs}
        keyExtractor={(item) => item.id}
        renderItem={renderJob}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primaryContainer} colors={[Colors.primaryContainer]} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="briefcase-outline" size={48} color={Colors.outline} />
            <Text style={styles.emptyTitle}>No jobs yet</Text>
            <Text style={styles.emptySubtext}>New jobs will appear here</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: Spacing.lg, paddingTop: 56, paddingBottom: Spacing.md },
  greeting: { fontSize: FontSize.md, color: Colors.onSurfaceVariant },
  userName: { fontSize: FontSize.display, fontWeight: '700', color: Colors.onSurface, marginTop: 2 },
  avatarBtn: { marginTop: 4 },
  avatar: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  statsRow: { flexDirection: 'row', paddingHorizontal: Spacing.lg, gap: 10, marginBottom: Spacing.lg },
  statCard: { flex: 1, backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.lg, padding: Spacing.md, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  statNum: { fontSize: FontSize.xxl, fontWeight: '700', color: Colors.onSurface },
  statLabel: { fontSize: FontSize.xs, color: Colors.onSurfaceVariant, marginTop: 2 },
  filterRow: { paddingHorizontal: Spacing.lg, marginBottom: Spacing.md, gap: 8 },
  filterChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: BorderRadius.full, backgroundColor: Colors.surfaceContainer, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  filterChipActive: { backgroundColor: Colors.primaryContainer, borderColor: Colors.primaryContainer },
  filterChipText: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, fontWeight: '500' },
  filterChipTextActive: { color: Colors.onPrimary, fontWeight: '600' },
  listContent: { paddingHorizontal: Spacing.lg, paddingBottom: 100 },
  card: { backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.xl, padding: Spacing.md, marginBottom: Spacing.sm, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  cardTitle: { fontSize: FontSize.md, fontWeight: '600', color: Colors.onSurface, flex: 1, marginRight: 8 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: BorderRadius.full },
  statusText: { fontSize: FontSize.xs, fontWeight: '600', textTransform: 'capitalize' },
  cardDesc: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, lineHeight: 18, marginBottom: 8 },
  cardMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: FontSize.xs, color: Colors.outline },
  aiTag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255, 183, 133, 0.1)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: BorderRadius.full },
  aiTagText: { fontSize: FontSize.xs, color: Colors.tertiary, fontWeight: '500' },
  priceTag: { backgroundColor: `${Colors.accentGreen}15`, paddingHorizontal: 8, paddingVertical: 2, borderRadius: BorderRadius.full },
  priceText: { fontSize: FontSize.xs, fontWeight: '700', color: Colors.accentGreen },
  actions: { flexDirection: 'row', gap: 8, borderTopWidth: 1, borderTopColor: 'rgba(70, 69, 85, 0.1)', paddingTop: 10 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: BorderRadius.full },
  actionText: { fontSize: FontSize.sm, fontWeight: '600' },
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyTitle: { fontSize: FontSize.lg, color: Colors.onSurfaceVariant, fontWeight: '600', marginTop: Spacing.md },
  emptySubtext: { fontSize: FontSize.sm, color: Colors.outline, marginTop: 4 },
});
