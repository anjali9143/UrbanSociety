import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import {
  Colors,
  Spacing,
  BorderRadius,
  FontSize,
  STATUS_COLORS,
  ComplaintStatus,
  ADMIN_PHONE,
} from '../../utils/constants';

const { width } = Dimensions.get('window');

interface DashboardStats {
  totalComplaints: number;
  pendingComplaints: number;
  upcomingBookings: number;
  pendingPayments: number;
  pendingApprovals: number;
}

interface RecentComplaint {
  id: string;
  title: string;
  status: ComplaintStatus;
  ai_category: string | null;
  created_at: string;
}

interface Notice {
  id: string;
  title: string;
  body: string;
  priority: string;
  created_at: string;
}

const QUICK_ACTIONS = [
  { id: 'complaint', icon: 'add-circle', label: 'Raise\nComplaint', color: Colors.accentCoral, route: '/(resident)/complaints/new' },
  { id: 'booking', icon: 'calendar', label: 'Book\nFacility', color: Colors.accentTeal, route: '/(resident)/facilities' },
  { id: 'payment', icon: 'card', label: 'Pay\nBills', color: Colors.accentGreen, route: '/(resident)/payments' },
  { id: 'notices', icon: 'megaphone', label: 'View\nNotices', color: Colors.accentAmber, route: '/(resident)/more' },
];

export default function ResidentDashboard() {
  const router = useRouter();
  const { profile, signOut } = useAuthStore();
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState<DashboardStats>({
    totalComplaints: 0,
    pendingComplaints: 0,
    upcomingBookings: 0,
    pendingPayments: 0,
    pendingApprovals: 0,
  });
  const [recentComplaints, setRecentComplaints] = useState<RecentComplaint[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);

  const fetchDashboardData = useCallback(async () => {
    if (!profile) return;

    try {
      // Fetch complaints stats
      const { data: complaints } = await supabase
        .from('complaints')
        .select('id, title, status, ai_category, created_at')
        .eq('user_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(5);

      if (complaints) {
        setRecentComplaints(complaints as RecentComplaint[]);
        setStats((prev) => ({
          ...prev,
          totalComplaints: complaints.length,
          pendingComplaints: complaints.filter((c) => c.status === 'pending').length,
        }));
      }

      // Fetch total bookings count (all statuses)
      const { count: bookingsCount } = await supabase
        .from('bookings')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', profile.id);

      setStats((prev) => ({
        ...prev,
        upcomingBookings: bookingsCount || 0,
      }));

      // Fetch pending payments
      const { count: paymentsCount } = await supabase
        .from('payments')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', profile.id)
        .eq('status', 'pending');

      setStats((prev) => ({
        ...prev,
        pendingPayments: paymentsCount || 0,
      }));

      // Fetch pending approvals count (for owners)
      if (profile.account_type === 'owner') {
        const { count: approvalsCount } = await supabase
          .from('complaints')
          .select('*', { count: 'exact', head: true })
          .eq('owner_id', profile.id)
          .eq('status', 'pending_owner');

        setStats((prev) => ({
          ...prev,
          pendingApprovals: approvalsCount || 0,
        }));
      }

      // Fetch latest notices
      const { data: latestNotices } = await supabase
        .from('notices')
        .select('id, title, body, priority, created_at')
        .order('created_at', { ascending: false })
        .limit(3);

      if (latestNotices) {
        setNotices(latestNotices as Notice[]);
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    }
  }, [profile]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchDashboardData();
    setRefreshing(false);
  }, [fetchDashboardData]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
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

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primaryContainer}
            colors={[Colors.primaryContainer]}
          />
        }
      >
        {/* Admin Banner — show only for admin users */}
        {profile?.role === 'admin' && (
          <TouchableOpacity
            style={styles.adminBanner}
            onPress={() => router.replace('/(admin)')}
            activeOpacity={0.7}
          >
            <Ionicons name="shield" size={18} color="#fff" />
            <Text style={styles.adminBannerText}>Switch to Admin Panel</Text>
            <Ionicons name="arrow-forward" size={16} color="#fff" />
          </TouchableOpacity>
        )}

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.greeting}>{getGreeting()},</Text>
            <Text style={styles.userName}>{profile?.name && profile.name.startsWith('+') ? 'Resident' : (profile?.name || 'Resident')}</Text>
            {profile?.flat_number && (
              <View style={styles.flatBadge}>
                <Ionicons name="location" size={12} color={Colors.primary} />
                <Text style={styles.flatText}>Flat {profile.flat_number}</Text>
              </View>
            )}
          </View>
          <TouchableOpacity style={styles.avatarBtn} onPress={() => router.push('/(resident)/more')}>
            <LinearGradient
              colors={[Colors.gradientStart, Colors.gradientEnd]}
              style={styles.avatar}
            >
              <Text style={styles.avatarText}>
                {(profile?.name || 'U').charAt(0).toUpperCase()}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{stats.totalComplaints}</Text>
            <Text style={styles.statLabel}>Complaints</Text>
          </View>
          <View style={[styles.statCard, styles.statCardHighlight]}>
            <Text style={[styles.statNumber, { color: Colors.statusPending }]}>
              {stats.pendingComplaints}
            </Text>
            <Text style={styles.statLabel}>Pending</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{stats.upcomingBookings}</Text>
            <Text style={styles.statLabel}>Bookings</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statNumber, { color: Colors.accentCoral }]}>
              {stats.pendingPayments}
            </Text>
            <Text style={styles.statLabel}>Due</Text>
          </View>
        </View>

        {/* Owner Approvals Banner */}
        {profile?.account_type === 'owner' && (
          <TouchableOpacity
            style={styles.approvalBanner}
            onPress={() => router.push('/(resident)/complaints/approvals' as any)}
            activeOpacity={0.7}
          >
            <View style={styles.approvalLeft}>
              <View style={styles.approvalIconWrap}>
                <Ionicons name="shield-checkmark" size={24} color="#CE93D8" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.approvalTitle}>Pending Approvals</Text>
                <Text style={styles.approvalSubtext}>
                  {stats.pendingApprovals > 0
                    ? `${stats.pendingApprovals} tenant complaint${stats.pendingApprovals > 1 ? 's' : ''} need your review`
                    : 'No pending tenant complaints'}
                </Text>
              </View>
            </View>
            <View style={styles.approvalBadge}>
              <Text style={styles.approvalBadgeText}>{stats.pendingApprovals}</Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.quickActions}>
          {QUICK_ACTIONS.map((action) => (
            <TouchableOpacity
              key={action.id}
              style={styles.quickAction}
              onPress={() => router.push(action.route as any)}
              activeOpacity={0.7}
            >
              <View style={[styles.quickIcon, { backgroundColor: `${action.color}20` }]}>
                <Ionicons name={action.icon as any} size={26} color={action.color} />
              </View>
              <Text style={styles.quickLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Recent Complaints */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Complaints</Text>
          <TouchableOpacity onPress={() => router.push('/(resident)/complaints')}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>

        {recentComplaints.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="checkmark-circle-outline" size={40} color={Colors.outline} />
            <Text style={styles.emptyText}>No complaints yet</Text>
            <Text style={styles.emptySubtext}>Everything looks good! 🎉</Text>
          </View>
        ) : (
          recentComplaints.slice(0, 3).map((complaint) => (
            <TouchableOpacity
              key={complaint.id}
              style={styles.complaintCard}
              onPress={() => router.push(`/(resident)/complaints/${complaint.id}` as any)}
              activeOpacity={0.7}
            >
              <View style={styles.complaintHeader}>
                <Text style={styles.complaintTitle} numberOfLines={1}>
                  {complaint.title}
                </Text>
                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor: `${STATUS_COLORS[complaint.status]}20`,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      { color: STATUS_COLORS[complaint.status] },
                    ]}
                  >
                    {complaint.status}
                  </Text>
                </View>
              </View>
              <View style={styles.complaintFooter}>
                {complaint.ai_category && (
                  <View style={styles.categoryBadge}>
                    <Ionicons name="sparkles" size={10} color={Colors.tertiary} />
                    <Text style={styles.categoryText}>{complaint.ai_category}</Text>
                  </View>
                )}
                <Text style={styles.timeText}>{getTimeAgo(complaint.created_at)}</Text>
              </View>
            </TouchableOpacity>
          ))
        )}

        {/* Latest Notices */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Society Notices</Text>
        </View>

        {notices.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="newspaper-outline" size={40} color={Colors.outline} />
            <Text style={styles.emptyText}>No notices</Text>
          </View>
        ) : (
          notices.map((notice) => (
            <View key={notice.id} style={styles.noticeCard}>
              <View style={styles.noticeHeader}>
                {notice.priority === 'urgent' && (
                  <View style={styles.urgentDot} />
                )}
                <Text style={styles.noticeTitle} numberOfLines={1}>
                  {notice.title}
                </Text>
                <Text style={styles.noticeTime}>{getTimeAgo(notice.created_at)}</Text>
              </View>
              <Text style={styles.noticeBody} numberOfLines={2}>
                {notice.body}
              </Text>
            </View>
          ))
        )}

        <View style={{ height: 20 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 56,
    paddingBottom: 20,
  },
  adminBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#E53935',
    borderRadius: BorderRadius.lg,
    paddingVertical: 10,
    marginBottom: Spacing.md,
  },
  adminBannerText: {
    color: '#fff',
    fontSize: FontSize.sm,
    fontWeight: '700',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.lg,
  },
  headerLeft: {
    flex: 1,
  },
  greeting: {
    fontSize: FontSize.md,
    color: Colors.onSurfaceVariant,
  },
  userName: {
    fontSize: FontSize.display,
    fontWeight: '700',
    color: Colors.onSurface,
    marginTop: 2,
  },
  flatBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: Spacing.sm,
    backgroundColor: 'rgba(135, 129, 255, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    alignSelf: 'flex-start',
  },
  flatText: {
    fontSize: FontSize.sm,
    color: Colors.primary,
    fontWeight: '500',
  },
  avatarBtn: {
    marginTop: 4,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#fff',
    fontSize: FontSize.lg,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: Spacing.xl,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(70, 69, 85, 0.15)',
  },
  statCardHighlight: {
    borderColor: Colors.statusPending + '40',
  },
  statNumber: {
    fontSize: FontSize.xxl,
    fontWeight: '700',
    color: Colors.onSurface,
  },
  statLabel: {
    fontSize: FontSize.xs,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.onSurface,
    marginBottom: Spacing.md,
  },
  seeAll: {
    color: Colors.primary,
    fontSize: FontSize.sm,
    fontWeight: '500',
    marginBottom: Spacing.md,
  },
  approvalBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(206, 147, 216, 0.08)',
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(206, 147, 216, 0.2)',
  },
  approvalLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  approvalIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(206, 147, 216, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  approvalTitle: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.onSurface,
  },
  approvalSubtext: {
    fontSize: FontSize.xs,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  approvalBadge: {
    backgroundColor: '#CE93D8',
    borderRadius: BorderRadius.full,
    width: 28,
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  approvalBadgeText: {
    color: '#fff',
    fontSize: FontSize.sm,
    fontWeight: '700',
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.xl,
  },
  quickAction: {
    alignItems: 'center',
    width: (width - 48 - 30) / 4,
  },
  quickIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  quickLabel: {
    fontSize: FontSize.xs,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 14,
  },
  emptyCard: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(70, 69, 85, 0.15)',
  },
  emptyText: {
    color: Colors.onSurfaceVariant,
    fontSize: FontSize.md,
    fontWeight: '500',
    marginTop: Spacing.sm,
  },
  emptySubtext: {
    color: Colors.outline,
    fontSize: FontSize.sm,
    marginTop: 4,
  },
  complaintCard: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(70, 69, 85, 0.15)',
  },
  complaintHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  complaintTitle: {
    fontSize: FontSize.md,
    fontWeight: '600',
    color: Colors.onSurface,
    flex: 1,
    marginRight: Spacing.sm,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  statusText: {
    fontSize: FontSize.xs,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  complaintFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 183, 133, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  categoryText: {
    fontSize: FontSize.xs,
    color: Colors.tertiary,
    fontWeight: '500',
  },
  timeText: {
    fontSize: FontSize.xs,
    color: Colors.outline,
  },
  noticeCard: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(70, 69, 85, 0.15)',
  },
  noticeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 6,
  },
  urgentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.accentCoral,
  },
  noticeTitle: {
    fontSize: FontSize.md,
    fontWeight: '600',
    color: Colors.onSurface,
    flex: 1,
  },
  noticeTime: {
    fontSize: FontSize.xs,
    color: Colors.outline,
  },
  noticeBody: {
    fontSize: FontSize.sm,
    color: Colors.onSurfaceVariant,
    lineHeight: 18,
  },
});
