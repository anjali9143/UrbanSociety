import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../../store/authStore';
import {
  Colors,
  Spacing,
  BorderRadius,
  FontSize,
  BOOKING_STATUS_COLORS,
  BOOKING_STATUS_LABELS,
  BookingStatus,
} from '../../../utils/constants';

interface Facility {
  id: string;
  name: string;
  description: string | null;
  max_capacity: number | null;
  price_per_slot: number;
  is_active: boolean;
}

interface MyBooking {
  id: string;
  booking_date: string;
  status: string;
  created_at: string;
  payment_id: string | null;
  slot_id: string;
  facilities: { name: string; price_per_slot: number };
  facility_slots: { slot_time: string };
}

const FACILITY_ICONS: Record<string, string> = {
  Gym: 'barbell', Hall: 'business', Garden: 'leaf', Pool: 'water',
  'Club House': 'home', 'Tennis Court': 'tennisball', Playground: 'football', Library: 'book',
};

const FACILITY_COLORS: Record<string, string> = {
  Gym: Colors.accentCoral, Hall: Colors.accentTeal, Garden: Colors.accentGreen, Pool: '#42A5F5',
  'Club House': Colors.accentAmber, 'Tennis Court': '#AB47BC', Playground: '#FFA726', Library: '#78909C',
};

const BOOKING_STATUS_ICONS: Record<string, string> = {
  pending_admin: 'time',
  pending_payment: 'wallet',
  confirmed: 'checkmark-circle',
  completed: 'ribbon',
  cancelled: 'close-circle',
};

export default function FacilitiesList() {
  const router = useRouter();
  const { profile } = useAuthStore();
  const [tab, setTab] = useState<'facilities' | 'bookings'>('facilities');
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [bookings, setBookings] = useState<MyBooking[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchFacilities = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('facilities')
        .select('*')
        .eq('is_active', true)
        .order('name');
      if (error) throw error;
      setFacilities((data || []) as Facility[]);
    } catch (error) {
      console.error('Error fetching facilities:', error);
    }
  }, []);

  const fetchBookings = useCallback(async () => {
    if (!profile) return;
    try {
      const { data, error } = await supabase
        .from('bookings')
        .select(`
          id, booking_date, status, created_at, payment_id, slot_id,
          facilities:facility_id(name, price_per_slot),
          facility_slots:slot_id(slot_time)
        `)
        .eq('user_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw error;
      setBookings((data || []) as MyBooking[]);
    } catch (error) {
      console.error('Error fetching bookings:', error);
    }
  }, [profile]);

  useEffect(() => {
    fetchFacilities();
    fetchBookings();
  }, [fetchFacilities, fetchBookings]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchFacilities(), fetchBookings()]);
    setRefreshing(false);
  }, [fetchFacilities, fetchBookings]);

  const getIcon = (name: string) => FACILITY_ICONS[name] || 'business-outline';
  const getColor = (name: string) => FACILITY_COLORS[name] || Colors.primary;

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  // Smart display status: confirmed + past date = completed display
  const getDisplayStatus = (booking: MyBooking): BookingStatus => {
    if (booking.status === 'confirmed') {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const bookingDate = new Date(booking.booking_date);
      bookingDate.setHours(0, 0, 0, 0);
      if (bookingDate < today) return 'completed';
    }
    return booking.status as BookingStatus;
  };

  const handleCancelBooking = async (bookingId: string, slotId?: string) => {
    Alert.alert('Cancel Booking', 'Are you sure you want to cancel this booking?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes, Cancel',
        style: 'destructive',
        onPress: async () => {
          try {
            // 1. Cancel the booking
            const { error } = await supabase
              .from('bookings')
              .update({ status: 'cancelled' })
              .eq('id', bookingId);
            if (error) throw error;

            // 2. Free the facility slot
            if (slotId) {
              await supabase
                .from('facility_slots')
                .update({ is_available: true })
                .eq('id', slotId);
            }

            Alert.alert('Cancelled', 'Booking has been cancelled.');
            fetchBookings();
          } catch (err: any) {
            Alert.alert('Error', err.message);
          }
        },
      },
    ]);
  };

  const renderFacility = ({ item }: { item: Facility }) => {
    const color = getColor(item.name);
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() =>
          router.push({
            pathname: '/(resident)/facilities/book' as any,
            params: { facilityId: item.id, facilityName: item.name },
          })
        }
        activeOpacity={0.7}
      >
        <View style={[styles.iconContainer, { backgroundColor: `${color}20` }]}>
          <Ionicons name={getIcon(item.name) as any} size={28} color={color} />
        </View>
        <View style={styles.cardContent}>
          <Text style={styles.facilityName}>{item.name}</Text>
          {item.description && (
            <Text style={styles.facilityDesc} numberOfLines={2}>{item.description}</Text>
          )}
          <View style={styles.cardMeta}>
            {item.max_capacity && (
              <View style={styles.metaItem}>
                <Ionicons name="people-outline" size={12} color={Colors.outline} />
                <Text style={styles.metaText}>Max {item.max_capacity}</Text>
              </View>
            )}
            <View style={styles.metaItem}>
              <Ionicons name="pricetag-outline" size={12} color={Colors.outline} />
              <Text style={styles.metaText}>
                {item.price_per_slot > 0 ? `₹${item.price_per_slot}/slot` : 'Free'}
              </Text>
            </View>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color={Colors.outline} />
      </TouchableOpacity>
    );
  };

  const renderBooking = ({ item }: { item: MyBooking }) => {
    const displayStatus = getDisplayStatus(item);
    const statusColor = BOOKING_STATUS_COLORS[displayStatus] || Colors.outline;
    const statusLabel = BOOKING_STATUS_LABELS[displayStatus] || item.status;
    const statusIcon = BOOKING_STATUS_ICONS[displayStatus] || 'help-circle';
    const facilityName = item.facilities?.name || 'Unknown';
    const color = getColor(facilityName);
    const isPaid = (item.facilities?.price_per_slot || 0) > 0;
    const canCancel = item.status === 'pending_admin';
    const needsPayment = item.status === 'pending_payment';

    return (
      <View style={styles.bookingCard}>
        <View style={[styles.iconContainer, { backgroundColor: `${color}20` }]}>
          <Ionicons name={getIcon(facilityName) as any} size={24} color={color} />
        </View>
        <View style={styles.bookingContent}>
          <View style={styles.bookingTop}>
            <Text style={styles.bookingFacility}>{facilityName}</Text>
            <View style={[styles.statusBadge, { backgroundColor: `${statusColor}20` }]}>
              <Ionicons name={statusIcon as any} size={10} color={statusColor} />
              <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
            </View>
          </View>
          <View style={styles.bookingMeta}>
            <Ionicons name="calendar-outline" size={12} color={Colors.outline} />
            <Text style={styles.metaText}>{formatDate(item.booking_date)}</Text>
            <Ionicons name="time-outline" size={12} color={Colors.outline} style={{ marginLeft: 8 }} />
            <Text style={styles.metaText}>{item.facility_slots?.slot_time || 'N/A'}</Text>
          </View>
          {isPaid && (
            <View style={styles.bookingMeta}>
              <Ionicons name="pricetag" size={12} color={Colors.accentAmber} />
              <Text style={[styles.metaText, { color: Colors.accentAmber, fontWeight: '600' }]}>
                ₹{item.facilities.price_per_slot}
              </Text>
            </View>
          )}

          {/* Action buttons */}
          {needsPayment && (
            <TouchableOpacity
              style={styles.payNowBtn}
              onPress={() =>
                router.push({
                  pathname: '/(resident)/payments/pay' as any,
                  params: {
                    amount: item.facilities.price_per_slot.toString(),
                    type: 'booking',
                    bookingId: item.id,
                  },
                })
              }
            >
              <Ionicons name="wallet" size={14} color="#fff" />
              <Text style={styles.payNowText}>Pay ₹{item.facilities.price_per_slot}</Text>
            </TouchableOpacity>
          )}
          {canCancel && (
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => handleCancelBooking(item.id, item.slot_id)}
            >
              <Ionicons name="close-circle-outline" size={14} color={Colors.error} />
              <Text style={styles.cancelBtnText}>Cancel Booking</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Facilities</Text>
        <Text style={styles.headerSubtitle}>Book amenities & view bookings</Text>
      </View>

      {/* Tab Toggle */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'facilities' && styles.tabBtnActive]}
          onPress={() => setTab('facilities')}
        >
          <Ionicons name="grid-outline" size={16} color={tab === 'facilities' ? Colors.onPrimary : Colors.onSurfaceVariant} />
          <Text style={[styles.tabText, tab === 'facilities' && styles.tabTextActive]}>Facilities</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'bookings' && styles.tabBtnActive]}
          onPress={() => setTab('bookings')}
        >
          <Ionicons name="receipt-outline" size={16} color={tab === 'bookings' ? Colors.onPrimary : Colors.onSurfaceVariant} />
          <Text style={[styles.tabText, tab === 'bookings' && styles.tabTextActive]}>
            My Bookings{bookings.length > 0 ? ` (${bookings.length})` : ''}
          </Text>
        </TouchableOpacity>
      </View>

      {tab === 'facilities' ? (
        <FlatList
          data={facilities}
          keyExtractor={(item) => item.id}
          renderItem={renderFacility}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primaryContainer} colors={[Colors.primaryContainer]} />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="calendar-outline" size={48} color={Colors.outline} />
              <Text style={styles.emptyTitle}>No facilities available</Text>
              <Text style={styles.emptySubtext}>Your society hasn't added any facilities yet</Text>
            </View>
          }
        />
      ) : (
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
              <Ionicons name="receipt-outline" size={48} color={Colors.outline} />
              <Text style={styles.emptyTitle}>No bookings yet</Text>
              <Text style={styles.emptySubtext}>Book a facility to see your reservations here</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: Spacing.lg, paddingTop: 56, paddingBottom: Spacing.sm },
  headerTitle: { fontSize: FontSize.xxl, fontWeight: '700', color: Colors.onSurface },
  headerSubtitle: { fontSize: FontSize.md, color: Colors.onSurfaceVariant, marginTop: 4 },
  tabRow: { flexDirection: 'row', paddingHorizontal: Spacing.lg, gap: 8, marginVertical: Spacing.md },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: BorderRadius.lg, backgroundColor: Colors.surfaceContainer, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  tabBtnActive: { backgroundColor: Colors.primaryContainer, borderColor: Colors.primaryContainer },
  tabText: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, fontWeight: '500' },
  tabTextActive: { color: Colors.onPrimary, fontWeight: '600' },
  listContent: { paddingHorizontal: Spacing.lg, paddingBottom: 100, paddingTop: Spacing.sm },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.xl, padding: Spacing.md, marginBottom: Spacing.sm, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  iconContainer: { width: 56, height: 56, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginRight: Spacing.md },
  cardContent: { flex: 1 },
  facilityName: { fontSize: FontSize.lg, fontWeight: '600', color: Colors.onSurface },
  facilityDesc: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, marginTop: 2, lineHeight: 18 },
  cardMeta: { flexDirection: 'row', gap: 12, marginTop: 6 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: FontSize.xs, color: Colors.outline },
  bookingCard: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.xl, padding: Spacing.md, marginBottom: Spacing.sm, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  bookingContent: { flex: 1 },
  bookingTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  bookingFacility: { fontSize: FontSize.md, fontWeight: '600', color: Colors.onSurface },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: BorderRadius.full },
  statusText: { fontSize: FontSize.xs, fontWeight: '600' },
  bookingMeta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  payNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
    backgroundColor: Colors.primaryContainer,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: BorderRadius.lg,
    alignSelf: 'flex-start',
  },
  payNowText: { color: Colors.onPrimary, fontSize: FontSize.sm, fontWeight: '700' },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.lg,
    backgroundColor: `${Colors.error}10`,
    alignSelf: 'flex-start',
  },
  cancelBtnText: { color: Colors.error, fontSize: FontSize.sm, fontWeight: '600' },
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  emptyTitle: { fontSize: FontSize.lg, color: Colors.onSurfaceVariant, fontWeight: '600', marginTop: Spacing.md },
  emptySubtext: { fontSize: FontSize.sm, color: Colors.outline, marginTop: 4 },
});
