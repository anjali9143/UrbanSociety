import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import {
  Colors,
  Spacing,
  BorderRadius,
  FontSize,
  BOOKING_STATUS_COLORS,
  BOOKING_STATUS_LABELS,
  BookingStatus,
} from '../../utils/constants';

interface Booking {
  id: string;
  booking_date: string;
  status: string;
  created_at: string;
  payment_id: string | null;
  slot_id: string;
  profiles: { name: string; phone: string | null; flat_number: string | null };
  facilities: { name: string; price_per_slot: number };
  facility_slots: { slot_time: string };
}

const STATUS_ICONS: Record<string, string> = {
  pending_admin: 'time',
  confirmed: 'checkmark-circle',
  pending_payment: 'wallet',
  cancelled: 'close-circle',
  completed: 'ribbon',
};

const STATUS_MAP: Record<string, { color: string; icon: string }> = {
  pending_admin: { color: '#FFB74D', icon: 'time' },
  confirmed: { color: '#66BB6A', icon: 'checkmark-circle' },
  cancelled: { color: '#EF5350', icon: 'close-circle' },
  completed: { color: '#42A5F5', icon: 'ribbon' },
};

type FilterKey = 'all' | 'pending_admin' | 'confirmed' | 'pending_payment' | 'completed' | 'cancelled';

export default function AdminBookings() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterKey>('all');

  const fetchBookings = useCallback(async () => {
    try {
      let query = supabase
        .from('bookings')
        .select(`
          id, booking_date, status, created_at, payment_id, slot_id,
          profiles:user_id(name, phone, flat_number),
          facilities:facility_id(name, price_per_slot),
          facility_slots:slot_id(slot_time)
        `)
        .order('created_at', { ascending: false })
        .limit(50);

      if (filter !== 'all') {
        query = query.eq('status', filter);
      }

      const { data, error } = await query;
      if (error) throw error;
      setBookings((data || []) as Booking[]);
    } catch (error) {
      console.error('Error fetching bookings:', error);
    }
  }, [filter]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchBookings();
    setRefreshing(false);
  }, [fetchBookings]);

  const handleStatusChange = async (booking: Booking, newStatus: string) => {
    try {
      // If approving a paid booking, create a payment record first
      if (newStatus === 'confirmed') {
        const isPaid = (booking.facilities?.price_per_slot || 0) > 0;
        if (isPaid) {
          // Get user_id from the booking
          const { data: bookingData } = await supabase
            .from('bookings')
            .select('user_id')
            .eq('id', booking.id)
            .single();

          if (bookingData) {
            // Create pending payment record
            const { data: payment } = await supabase
              .from('payments')
              .insert({
                user_id: bookingData.user_id,
                type: 'booking',
                amount: booking.facilities.price_per_slot,
                status: 'pending',
                booking_id: booking.id,
              })
              .select('id')
              .single();

            // Link payment to booking
            if (payment) {
              await supabase
                .from('bookings')
                .update({ status: newStatus, payment_id: payment.id })
                .eq('id', booking.id);
            }
          }
        } else {
          // Free facility — just confirm
          await supabase
            .from('bookings')
            .update({ status: newStatus })
            .eq('id', booking.id);
        }
      } else {
        // For cancel/complete/reject
        const { error } = await supabase
          .from('bookings')
          .update({ status: newStatus })
          .eq('id', booking.id);
        if (error) throw error;
      }

      // If rejected/cancelled, free up the slot
      if (newStatus === 'cancelled') {
        await supabase
          .from('facility_slots')
          .update({ is_available: true })
          .eq('id', booking.slot_id);

        // Cancel any pending payments
        await supabase
          .from('payments')
          .update({ status: 'failed' })
          .eq('booking_id', booking.id)
          .eq('status', 'pending');
      }

      const label = newStatus === 'confirmed' ? 'approved' : newStatus;
      Alert.alert('Updated', `Booking ${label} successfully`);
      fetchBookings();
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  };

  const getDisplayStatus = (booking: Booking): BookingStatus => {
    if (booking.status === 'confirmed') {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const bookingDate = new Date(booking.booking_date);
      bookingDate.setHours(0, 0, 0, 0);
      if (bookingDate < today) return 'completed';
    }
    return booking.status as BookingStatus;
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const renderBooking = ({ item }: { item: Booking }) => {
    const displayStatus = getDisplayStatus(item);
    const statusColor = BOOKING_STATUS_COLORS[displayStatus] || Colors.outline;
    const statusLabel = BOOKING_STATUS_LABELS[displayStatus] || item.status;
    const statusIcon = STATUS_ICONS[displayStatus] || 'help-circle';
    const isPaid = (item.facilities?.price_per_slot || 0) > 0;

    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={styles.facilityBadge}>
            <Ionicons name="calendar" size={16} color={Colors.primary} />
            <Text style={styles.facilityName}>{item.facilities?.name || 'Unknown'}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: `${statusColor}20` }]}>
            <Ionicons name={statusIcon as any} size={12} color={statusColor} />
            <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
          </View>
        </View>

        <View style={styles.cardDetails}>
          <View style={styles.detailRow}>
            <Ionicons name="person-outline" size={14} color={Colors.outline} />
            <Text style={styles.detailText}>
              {item.profiles?.name || 'Unknown'} {item.profiles?.flat_number ? `• Flat ${item.profiles.flat_number}` : ''}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Ionicons name="time-outline" size={14} color={Colors.outline} />
            <Text style={styles.detailText}>
              {formatDate(item.booking_date)} • {item.facility_slots?.slot_time || 'N/A'}
            </Text>
          </View>
          {isPaid && (
            <View style={styles.detailRow}>
              <Ionicons name="pricetag-outline" size={14} color={Colors.accentAmber} />
              <Text style={[styles.detailText, { color: Colors.accentAmber, fontWeight: '600' }]}>
                ₹{item.facilities.price_per_slot} per slot
                {item.status === 'pending_payment' && ' • Payment Pending'}
                {item.payment_id && item.status === 'confirmed' && ' • Paid ✓'}
              </Text>
            </View>
          )}
        </View>

        {/* Pending Admin: Approve / Reject */}
        {item.status === 'pending_admin' && (
          <View style={styles.cardActions}>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: `${Colors.accentGreen}15` }]}
              onPress={() => {
                const isPaid = (item.facilities?.price_per_slot || 0) > 0;
                const msg = isPaid
                  ? `Approve this booking? Resident will be charged ₹${item.facilities.price_per_slot}.`
                  : 'Approve this booking?';
                Alert.alert('Approve Booking', msg, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Approve', onPress: () => handleStatusChange(item, 'confirmed') },
                ]);
              }}
            >
              <Ionicons name="checkmark-circle" size={16} color={Colors.accentGreen} />
              <Text style={[styles.actionText, { color: Colors.accentGreen }]}>Approve</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: `${Colors.error}10` }]}
              onPress={() => {
                Alert.alert('Reject Booking', 'Reject this booking? The slot will be freed.', [
                  { text: 'No', style: 'cancel' },
                  { text: 'Reject', style: 'destructive', onPress: () => handleStatusChange(item, 'cancelled') },
                ]);
              }}
            >
              <Ionicons name="close-circle" size={16} color={Colors.error} />
              <Text style={[styles.actionText, { color: Colors.error }]}>Reject</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Confirmed: Complete / Cancel */}
        {item.status === 'confirmed' && (
          <View style={styles.cardActions}>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: `${Colors.accentGreen}15` }]}
              onPress={() => handleStatusChange(item, 'completed')}
            >
              <Ionicons name="checkmark" size={16} color={Colors.accentGreen} />
              <Text style={[styles.actionText, { color: Colors.accentGreen }]}>Complete</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: `${Colors.error}10` }]}
              onPress={() => {
                Alert.alert('Cancel Booking', 'Are you sure? The slot will be freed.', [
                  { text: 'No', style: 'cancel' },
                  { text: 'Yes, Cancel', style: 'destructive', onPress: () => handleStatusChange(item, 'cancelled') },
                ]);
              }}
            >
              <Ionicons name="close" size={16} color={Colors.error} />
              <Text style={[styles.actionText, { color: Colors.error }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  const FILTERS = [
    { key: 'all', label: 'All' },
    { key: 'pending_admin', label: 'Pending' },
    { key: 'confirmed', label: 'Approved' },
    { key: 'cancelled', label: 'Rejected' },
    { key: 'pending_payment', label: 'Payment Due' },
    { key: 'completed', label: 'Completed' },
  ] as const;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Bookings</Text>
        <Text style={styles.headerSubtitle}>{bookings.length} total bookings</Text>
      </View>

      {/* Filters — scrollable */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterBtn, filter === f.key && styles.filterBtnActive]}
            onPress={() => setFilter(f.key)}
          >
            <Text style={[styles.filterText, filter === f.key && styles.filterTextActive]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <FlatList
        data={bookings}
        keyExtractor={(item) => item.id}
        renderItem={renderBooking}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primaryContainer} colors={[Colors.primaryContainer]} />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={48} color={Colors.outline} />
            <Text style={styles.emptyTitle}>No bookings found</Text>
            <Text style={styles.emptySubtext}>Resident bookings will appear here</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: Spacing.lg, paddingTop: 56, paddingBottom: Spacing.sm },
  headerTitle: { fontSize: FontSize.xxl, fontWeight: '700', color: Colors.onSurface },
  headerSubtitle: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, marginTop: 4 },
  filterRow: { paddingHorizontal: Spacing.lg, gap: 8, marginBottom: Spacing.md, paddingBottom: 4 },
  filterBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: BorderRadius.full, backgroundColor: Colors.surfaceContainer, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  filterBtnActive: { backgroundColor: Colors.primaryContainer, borderColor: Colors.primaryContainer },
  filterText: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, fontWeight: '500' },
  filterTextActive: { color: Colors.onPrimary, fontWeight: '600' },
  listContent: { paddingHorizontal: Spacing.lg, paddingBottom: 100, paddingTop: Spacing.sm },
  card: { backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.xl, padding: Spacing.md, marginBottom: Spacing.sm, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  facilityBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  facilityName: { fontSize: FontSize.lg, fontWeight: '600', color: Colors.onSurface },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: BorderRadius.full },
  statusText: { fontSize: FontSize.xs, fontWeight: '600' },
  cardDetails: { gap: 6, marginBottom: 10 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailText: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant },
  cardActions: { flexDirection: 'row', gap: 8, borderTopWidth: 1, borderTopColor: 'rgba(70, 69, 85, 0.1)', paddingTop: 10 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8, borderRadius: BorderRadius.lg },
  actionText: { fontSize: FontSize.sm, fontWeight: '600' },
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyTitle: { fontSize: FontSize.lg, color: Colors.onSurfaceVariant, fontWeight: '600', marginTop: Spacing.md },
  emptySubtext: { fontSize: FontSize.sm, color: Colors.outline, marginTop: 4 },
});
