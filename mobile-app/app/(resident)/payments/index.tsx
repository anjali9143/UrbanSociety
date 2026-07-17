import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../../store/authStore';
import { supabase } from '../../../lib/supabase';
import { Colors, Spacing, BorderRadius, FontSize } from '../../../utils/constants';

interface Payment {
  id: string;
  type: string;
  amount: number;
  status: string;
  razorpay_payment_id: string | null;
  paid_at: string | null;
  created_at: string;
  booking_id: string | null;
}

const PAYMENT_ICONS: Record<string, string> = {
  maintenance: 'home',
  booking: 'calendar',
  repair: 'construct',
};

const STATUS_STYLES: Record<string, { color: string; bg: string }> = {
  pending: { color: Colors.statusPending, bg: `${Colors.statusPending}20` },
  completed: { color: Colors.statusResolved, bg: `${Colors.statusResolved}20` },
  failed: { color: Colors.statusRejected, bg: `${Colors.statusRejected}20` },
};

export default function PaymentsList() {
  const router = useRouter();
  const { profile } = useAuthStore();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [totalDue, setTotalDue] = useState(0);

  const fetchPayments = useCallback(async () => {
    if (!profile) return;
    try {
      const { data, error } = await supabase
        .from('payments')
        .select('*, bookings:booking_id(status)')
        .eq('user_id', profile.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      const paymentData = (data || []) as (Payment & { bookings?: { status: string } | null })[];
      
      // Filter: only show payments whose linked booking is NOT cancelled
      const activePayments = paymentData.filter((p) => {
        if (p.booking_id && p.bookings && p.bookings.status === 'cancelled') return false;
        return true;
      });

      setPayments(activePayments as Payment[]);
      setTotalDue(
        activePayments
          .filter((p) => p.status === 'pending')
          .reduce((sum, p) => sum + p.amount, 0)
      );
    } catch (error) {
      console.error('Error fetching payments:', error);
    }
  }, [profile]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchPayments();
    setRefreshing(false);
  }, [fetchPayments]);

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

  const renderPayment = ({ item }: { item: Payment }) => {
    const statusStyle = STATUS_STYLES[item.status] || STATUS_STYLES.pending;
    return (
      <View style={styles.card}>
        <View style={[styles.typeIcon, { backgroundColor: `${Colors.primary}15` }]}>
          <Ionicons
            name={(PAYMENT_ICONS[item.type] || 'cash') as any}
            size={22}
            color={Colors.primary}
          />
        </View>
        <View style={styles.cardContent}>
          <View style={styles.cardTop}>
            <Text style={styles.paymentType}>
              {item.type.charAt(0).toUpperCase() + item.type.slice(1)}
            </Text>
            <Text style={styles.paymentAmount}>₹{item.amount.toLocaleString('en-IN')}</Text>
          </View>
          <View style={styles.cardBottom}>
            <Text style={styles.dateText}>{formatDate(item.created_at)}</Text>
            <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
              <Text style={[styles.statusText, { color: statusStyle.color }]}>
                {item.status}
              </Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Payments</Text>
      </View>

      {/* Due Card */}
      {totalDue > 0 && (
        <View style={styles.dueContainer}>
          <LinearGradient
            colors={[Colors.gradientStart, Colors.gradientEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.dueCard}
          >
            <View>
              <Text style={styles.dueLabel}>Total Due</Text>
              <Text style={styles.dueAmount}>₹{totalDue.toLocaleString('en-IN')}</Text>
            </View>
            <TouchableOpacity
              style={styles.payNowBtn}
              onPress={() => {
                // Find the first pending payment to pay
                const pendingPayment = payments.find((p) => p.status === 'pending');
                router.push({
                  pathname: '/(resident)/payments/pay' as any,
                  params: {
                    amount: pendingPayment ? pendingPayment.amount.toString() : totalDue.toString(),
                    type: pendingPayment?.type || 'maintenance',
                    ...(pendingPayment?.booking_id ? { bookingId: pendingPayment.booking_id } : {}),
                  },
                });
              }}
            >
              <Text style={styles.payNowText}>Pay Now</Text>
              <Ionicons name="arrow-forward" size={16} color={Colors.gradientStart} />
            </TouchableOpacity>
          </LinearGradient>
        </View>
      )}

      {/* Payment History */}
      <FlatList
        data={payments}
        keyExtractor={(item) => item.id}
        renderItem={renderPayment}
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
        ListHeaderComponent={
          payments.length > 0 ? (
            <Text style={styles.sectionLabel}>Payment History</Text>
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="wallet-outline" size={48} color={Colors.outline} />
            <Text style={styles.emptyTitle}>No payments yet</Text>
            <Text style={styles.emptySubtext}>
              Your payment history will appear here
            </Text>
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
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 56,
    paddingBottom: Spacing.sm,
  },
  headerTitle: {
    fontSize: FontSize.xxl,
    fontWeight: '700',
    color: Colors.onSurface,
  },
  dueContainer: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  dueCard: {
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dueLabel: {
    fontSize: FontSize.sm,
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '500',
  },
  dueAmount: {
    fontSize: FontSize.display,
    fontWeight: '700',
    color: '#fff',
    marginTop: 2,
  },
  payNowBtn: {
    backgroundColor: '#fff',
    borderRadius: BorderRadius.full,
    paddingHorizontal: 20,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  payNowText: {
    color: Colors.gradientStart,
    fontWeight: '700',
    fontSize: FontSize.md,
  },
  sectionLabel: {
    fontSize: FontSize.sm,
    color: Colors.onSurfaceVariant,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.md,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 100,
    paddingTop: Spacing.md,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(70, 69, 85, 0.15)',
  },
  typeIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  cardContent: {
    flex: 1,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  paymentType: {
    fontSize: FontSize.md,
    fontWeight: '600',
    color: Colors.onSurface,
  },
  paymentAmount: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.onSurface,
  },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateText: {
    fontSize: FontSize.xs,
    color: Colors.outline,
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
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: FontSize.lg,
    color: Colors.onSurfaceVariant,
    fontWeight: '600',
    marginTop: Spacing.md,
  },
  emptySubtext: {
    fontSize: FontSize.sm,
    color: Colors.outline,
    marginTop: 4,
  },
});
