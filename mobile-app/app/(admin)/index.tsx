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
import { Colors, Spacing, BorderRadius, FontSize } from '../../utils/constants';

const { width } = Dimensions.get('window');

interface AdminStats {
  totalResidents: number;
  totalComplaints: number;
  pendingComplaints: number;
  resolvedComplaints: number;
  totalBookings: number;
  pendingBookings: number;
  pendingPayments: number;
  totalProviders: number;
  totalRevenue: number;
}

interface RecentActivity {
  id: string;
  type: 'complaint' | 'booking' | 'payment' | 'notice';
  title: string;
  time: string;
}

export default function AdminDashboard() {
  const router = useRouter();
  const { profile, signOut } = useAuthStore();
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState<AdminStats>({
    totalResidents: 0,
    totalComplaints: 0,
    pendingComplaints: 0,
    resolvedComplaints: 0,
    totalBookings: 0,
    pendingBookings: 0,
    pendingPayments: 0,
    totalProviders: 0,
    totalRevenue: 0,
  });
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);

  const fetchStats = useCallback(async () => {
    try {
      const [residents, complaints, bookings, pendingBookings, payments, providers] = await Promise.all([
        supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'resident'),
        supabase.from('complaints').select('id, status'),
        supabase.from('bookings').select('*', { count: 'exact', head: true }),
        supabase.from('bookings').select('*', { count: 'exact', head: true }).eq('status', 'pending_admin'),
        supabase.from('payments').select('amount, status'),
        supabase.from('service_providers').select('*', { count: 'exact', head: true }),
      ]);

      const complaintData = complaints.data || [];
      const paymentData = payments.data || [];

      setStats({
        totalResidents: residents.count || 0,
        totalComplaints: complaintData.length,
        pendingComplaints: complaintData.filter((c: any) => c.status === 'pending').length,
        resolvedComplaints: complaintData.filter((c: any) => c.status === 'resolved').length,
        totalBookings: bookings.count || 0,
        pendingBookings: pendingBookings.count || 0,
        pendingPayments: paymentData.filter((p: any) => p.status === 'pending').length,
        totalProviders: providers.count || 0,
        totalRevenue: paymentData
          .filter((p: any) => p.status === 'completed')
          .reduce((sum: number, p: any) => sum + (p.amount || 0), 0),
      });

      // Fetch recent complaints as activity
      const { data: recentComplaints } = await supabase
        .from('complaints')
        .select('id, title, created_at')
        .order('created_at', { ascending: false })
        .limit(3);

      // Fetch recent bookings as activity
      const { data: recentBookings } = await supabase
        .from('bookings')
        .select('id, booking_date, created_at, facilities:facility_id(name), profiles:user_id(name)')
        .order('created_at', { ascending: false })
        .limit(3);

      const activities: RecentActivity[] = [];

      if (recentComplaints) {
        activities.push(
          ...recentComplaints.map((c: any) => ({
            id: c.id,
            type: 'complaint' as const,
            title: c.title,
            time: c.created_at,
          }))
        );
      }

      if (recentBookings) {
        activities.push(
          ...recentBookings.map((b: any) => ({
            id: b.id,
            type: 'booking' as const,
            title: `${b.profiles?.name || 'Someone'} booked ${b.facilities?.name || 'facility'}`,
            time: b.created_at,
          }))
        );
      }

      // Sort by time
      activities.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
      setRecentActivity(activities.slice(0, 6));
    } catch (error) {
      console.error('Error fetching admin stats:', error);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchStats();
    setRefreshing(false);
  }, [fetchStats]);

  const getTimeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  const STAT_CARDS = [
    { label: 'Residents', value: stats.totalResidents, icon: 'people', color: Colors.accentTeal },
    { label: 'Complaints', value: stats.totalComplaints, icon: 'warning', color: Colors.accentCoral },
    { label: 'Pending', value: stats.pendingComplaints, icon: 'time', color: Colors.statusPending },
    { label: 'Resolved', value: stats.resolvedComplaints, icon: 'checkmark-circle', color: Colors.statusResolved },
    { label: 'Bookings', value: stats.totalBookings, icon: 'calendar', color: Colors.accentAmber },
    { label: 'Booking Requests', value: stats.pendingBookings, icon: 'hourglass', color: '#CE93D8' },
  ];

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primaryContainer} colors={[Colors.primaryContainer]} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Admin Panel</Text>
            <Text style={styles.userName}>{profile?.name || 'Admin'}</Text>
          </View>
          <TouchableOpacity style={styles.avatarBtn} onPress={() => router.push('/(resident)')}>
            <LinearGradient colors={[Colors.gradientStart, Colors.gradientEnd]} style={styles.avatar}>
              <Ionicons name="home" size={20} color="#fff" />
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Revenue Card */}
        <LinearGradient
          colors={[Colors.gradientStart, Colors.gradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.revenueCard}
        >
          <View>
            <Text style={styles.revenueLabel}>Total Revenue</Text>
            <Text style={styles.revenueAmount}>₹{stats.totalRevenue.toLocaleString('en-IN')}</Text>
          </View>
          <View style={styles.revenueBadge}>
            <Text style={styles.revenuePending}>{stats.pendingPayments} pending</Text>
          </View>
        </LinearGradient>

        {/* Stats Grid */}
        <Text style={styles.sectionTitle}>Overview</Text>
        <View style={styles.statsGrid}>
          {STAT_CARDS.map((stat) => (
            <View key={stat.label} style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: `${stat.color}20` }]}>
                <Ionicons name={stat.icon as any} size={20} color={stat.color} />
              </View>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.quickActions}>
          {[
            { icon: 'megaphone', label: 'Send Notice', color: Colors.accentAmber, onPress: () => router.push('/(admin)/notices' as any) },
            { icon: 'calendar', label: 'Bookings', color: Colors.accentTeal, onPress: () => router.push('/(admin)/bookings' as any) },
            { icon: 'people', label: 'Users', color: '#AB47BC', onPress: () => router.push('/(admin)/users' as any) },
            { icon: 'warning', label: 'Complaints', color: Colors.accentCoral, onPress: () => router.push('/(admin)/complaints' as any) },
          ].map((action) => (
            <TouchableOpacity key={action.label} style={styles.quickAction} onPress={action.onPress} activeOpacity={0.7}>
              <View style={[styles.quickIcon, { backgroundColor: `${action.color}20` }]}>
                <Ionicons name={action.icon as any} size={24} color={action.color} />
              </View>
              <Text style={styles.quickLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Recent Activity */}
        <Text style={styles.sectionTitle}>Recent Activity</Text>
        {recentActivity.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="pulse-outline" size={36} color={Colors.outline} />
            <Text style={styles.emptyText}>No recent activity</Text>
          </View>
        ) : (
          recentActivity.map((activity) => (
            <View key={activity.id} style={styles.activityCard}>
              <View style={[styles.activityIcon, { backgroundColor: `${activity.type === 'booking' ? Colors.accentTeal : Colors.accentCoral}20` }]}>
                <Ionicons
                  name={activity.type === 'booking' ? 'calendar-outline' : 'warning-outline'}
                  size={16}
                  color={activity.type === 'booking' ? Colors.accentTeal : Colors.accentCoral}
                />
              </View>
              <View style={styles.activityContent}>
                <Text style={styles.activityTitle} numberOfLines={1}>{activity.title}</Text>
                <Text style={styles.activityTime}>{getTimeAgo(activity.time)}</Text>
              </View>
            </View>
          ))
        )}

        <View style={{ height: 20 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { paddingHorizontal: Spacing.lg, paddingTop: 56, paddingBottom: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: Spacing.lg },
  greeting: { fontSize: FontSize.md, color: Colors.onSurfaceVariant },
  userName: { fontSize: FontSize.display, fontWeight: '700', color: Colors.onSurface, marginTop: 2 },
  avatarBtn: { marginTop: 4 },
  avatar: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  revenueCard: { borderRadius: BorderRadius.xl, padding: Spacing.lg, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.xl },
  revenueLabel: { fontSize: FontSize.sm, color: 'rgba(255,255,255,0.7)', fontWeight: '500' },
  revenueAmount: { fontSize: FontSize.display, fontWeight: '700', color: '#fff', marginTop: 2 },
  revenueBadge: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: BorderRadius.full },
  revenuePending: { color: '#fff', fontSize: FontSize.sm, fontWeight: '600' },
  sectionTitle: { fontSize: FontSize.lg, fontWeight: '700', color: Colors.onSurface, marginBottom: Spacing.md },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: Spacing.xl },
  statCard: { width: (width - 48 - 20) / 3, backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.lg, padding: Spacing.md, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  statIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
  statValue: { fontSize: FontSize.xl, fontWeight: '700', color: Colors.onSurface },
  statLabel: { fontSize: FontSize.xs, color: Colors.onSurfaceVariant, marginTop: 2 },
  quickActions: { flexDirection: 'row', gap: 10, marginBottom: Spacing.xl },
  quickAction: { flex: 1, alignItems: 'center', backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.xl, padding: Spacing.md, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  quickIcon: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  quickLabel: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, fontWeight: '500', textAlign: 'center' },
  emptyState: { alignItems: 'center', paddingVertical: 30 },
  emptyText: { color: Colors.onSurfaceVariant, fontSize: FontSize.md, marginTop: Spacing.sm },
  activityCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.lg, padding: Spacing.md, marginBottom: Spacing.sm, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  activityIcon: { width: 32, height: 32, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginRight: Spacing.md },
  activityContent: { flex: 1 },
  activityTitle: { fontSize: FontSize.md, fontWeight: '500', color: Colors.onSurface },
  activityTime: { fontSize: FontSize.xs, color: Colors.outline, marginTop: 2 },
});
