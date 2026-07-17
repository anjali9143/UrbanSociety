import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../../store/authStore';
import { supabase } from '../../../lib/supabase';
import {
  Colors,
  Spacing,
  BorderRadius,
  FontSize,
  PRIORITY_COLORS,
  ComplaintPriority,
} from '../../../utils/constants';

interface TenantComplaint {
  id: string;
  title: string;
  description: string;
  image_url: string | null;
  ai_category: string | null;
  ai_priority: ComplaintPriority | null;
  created_at: string;
  profiles: { name: string; flat_number: string | null } | null;
}

export default function OwnerApprovals() {
  const router = useRouter();
  const { profile } = useAuthStore();
  const [complaints, setComplaints] = useState<TenantComplaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchPendingApprovals = useCallback(async () => {
    if (!profile) return;

    try {
      const { data, error } = await supabase
        .from('complaints')
        .select('*, profiles:user_id(name, flat_number)')
        .eq('owner_id', profile.id)
        .eq('status', 'pending_owner')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setComplaints((data || []) as TenantComplaint[]);
    } catch (error) {
      console.error('Error fetching approvals:', error);
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    fetchPendingApprovals();
  }, [fetchPendingApprovals]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchPendingApprovals();
    setRefreshing(false);
  }, [fetchPendingApprovals]);

  const handleApprove = (id: string, title: string) => {
    Alert.alert(
      'Approve Complaint',
      `Approve "${title}" and forward to society admin?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve',
          onPress: async () => {
            setActionLoading(id);
            try {
              const { error } = await supabase
                .from('complaints')
                .update({ status: 'pending' })
                .eq('id', id);

              if (error) throw error;

              Alert.alert('Approved', 'Complaint forwarded to admin.');
              fetchPendingApprovals();
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to approve');
            } finally {
              setActionLoading(null);
            }
          },
        },
      ]
    );
  };

  const handleReject = (id: string, title: string) => {
    Alert.alert(
      'Reject Complaint',
      `Reject "${title}"? The tenant will be notified.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(id);
            try {
              const { error } = await supabase
                .from('complaints')
                .update({ status: 'rejected', admin_notes: 'Rejected by flat owner' })
                .eq('id', id);

              if (error) throw error;

              Alert.alert('Rejected', 'Complaint has been rejected.');
              fetchPendingApprovals();
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to reject');
            } finally {
              setActionLoading(null);
            }
          },
        },
      ]
    );
  };

  const getTimeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  const renderComplaint = ({ item }: { item: TenantComplaint }) => {
    const isActioning = actionLoading === item.id;

    return (
      <View style={styles.card}>
        {/* Tenant Info */}
        <View style={styles.tenantRow}>
          <View style={styles.tenantAvatar}>
            <Text style={styles.tenantInitial}>
              {(item.profiles?.name || 'T').charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.tenantName}>{item.profiles?.name || 'Tenant'}</Text>
            <Text style={styles.tenantFlat}>
              {item.profiles?.flat_number ? `Flat ${item.profiles.flat_number}` : 'Your tenant'}
            </Text>
          </View>
          <Text style={styles.timeText}>{getTimeAgo(item.created_at)}</Text>
        </View>

        {/* Complaint Details */}
        <Text style={styles.cardTitle}>{item.title}</Text>
        <Text style={styles.cardDesc} numberOfLines={3}>{item.description}</Text>

        {/* AI Tags */}
        <View style={styles.tagRow}>
          {item.ai_category && (
            <View style={styles.aiTag}>
              <Ionicons name="sparkles" size={10} color={Colors.tertiary} />
              <Text style={styles.aiTagText}>{item.ai_category}</Text>
            </View>
          )}
          {item.ai_priority && (
            <View style={[styles.priorityTag, { backgroundColor: `${PRIORITY_COLORS[item.ai_priority]}20` }]}>
              <Text style={[styles.priorityText, { color: PRIORITY_COLORS[item.ai_priority] }]}>
                {item.ai_priority}
              </Text>
            </View>
          )}
        </View>

        {/* Action Buttons */}
        <View style={styles.actionRow}>
          {isActioning ? (
            <ActivityIndicator size="small" color={Colors.primary} />
          ) : (
            <>
              <TouchableOpacity
                style={styles.rejectBtn}
                onPress={() => handleReject(item.id, item.title)}
              >
                <Ionicons name="close" size={16} color={Colors.statusRejected} />
                <Text style={styles.rejectText}>Reject</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.approveBtn}
                onPress={() => handleApprove(item.id, item.title)}
              >
                <Ionicons name="checkmark" size={16} color="#fff" />
                <Text style={styles.approveText}>Approve</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={Colors.primaryContainer} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Pending Approvals</Text>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{complaints.length}</Text>
        </View>
      </View>

      {/* Info Banner */}
      <View style={styles.infoBanner}>
        <Ionicons name="information-circle" size={18} color={Colors.primary} />
        <Text style={styles.infoText}>
          Your tenants' complaints need your approval before reaching society admin.
        </Text>
      </View>

      {/* List */}
      <FlatList
        data={complaints}
        keyExtractor={(item) => item.id}
        renderItem={renderComplaint}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primaryContainer}
            colors={[Colors.primaryContainer]}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="checkmark-done-circle-outline" size={56} color={Colors.outline} />
            <Text style={styles.emptyTitle}>All clear!</Text>
            <Text style={styles.emptySubtext}>No pending tenant complaints to review</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: 56,
    paddingBottom: Spacing.md,
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceContainer,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: FontSize.xl,
    fontWeight: '700',
    color: Colors.onSurface,
  },
  countBadge: {
    backgroundColor: Colors.statusPendingOwner,
    borderRadius: BorderRadius.full,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  countText: {
    color: '#fff',
    fontSize: FontSize.sm,
    fontWeight: '700',
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    backgroundColor: 'rgba(135, 129, 255, 0.08)',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(135, 129, 255, 0.15)',
  },
  infoText: {
    flex: 1,
    fontSize: FontSize.sm,
    color: Colors.onSurfaceVariant,
    lineHeight: 18,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 100,
  },
  card: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(70, 69, 85, 0.15)',
  },
  tenantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(70, 69, 85, 0.1)',
  },
  tenantAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(206, 147, 216, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tenantInitial: {
    color: Colors.statusPendingOwner,
    fontSize: FontSize.md,
    fontWeight: '700',
  },
  tenantName: {
    fontSize: FontSize.md,
    fontWeight: '600',
    color: Colors.onSurface,
  },
  tenantFlat: {
    fontSize: FontSize.xs,
    color: Colors.onSurfaceVariant,
    marginTop: 1,
  },
  timeText: {
    fontSize: FontSize.xs,
    color: Colors.outline,
  },
  cardTitle: {
    fontSize: FontSize.lg,
    fontWeight: '600',
    color: Colors.onSurface,
    marginBottom: 6,
  },
  cardDesc: {
    fontSize: FontSize.sm,
    color: Colors.onSurfaceVariant,
    lineHeight: 20,
    marginBottom: Spacing.sm,
  },
  tagRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: Spacing.md,
  },
  aiTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 183, 133, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  aiTagText: {
    fontSize: FontSize.xs,
    color: Colors.tertiary,
    fontWeight: '500',
  },
  priorityTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  priorityText: {
    fontSize: FontSize.xs,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(70, 69, 85, 0.1)',
  },
  rejectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: BorderRadius.lg,
    backgroundColor: `${Colors.statusRejected}15`,
    borderWidth: 1,
    borderColor: `${Colors.statusRejected}30`,
  },
  rejectText: {
    color: Colors.statusRejected,
    fontSize: FontSize.sm,
    fontWeight: '600',
  },
  approveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.statusResolved,
  },
  approveText: {
    color: '#fff',
    fontSize: FontSize.sm,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyTitle: {
    fontSize: FontSize.xl,
    color: Colors.onSurfaceVariant,
    fontWeight: '700',
    marginTop: Spacing.md,
  },
  emptySubtext: {
    fontSize: FontSize.sm,
    color: Colors.outline,
    marginTop: 6,
  },
});
