import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../../store/authStore';
import { supabase } from '../../../lib/supabase';
import { Colors, Spacing, BorderRadius, FontSize } from '../../../utils/constants';

interface FacilityInfo {
  price_per_slot: number;
}

interface Slot {
  id: string;
  slot_date: string;
  slot_time: string;
  is_available: boolean;
  _isPastTime?: boolean; // client-side flag for past time display
}

export default function BookFacility() {
  const router = useRouter();
  const { facilityId, facilityName } = useLocalSearchParams<{
    facilityId: string;
    facilityName: string;
  }>();
  const { profile } = useAuthStore();
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchingSlots, setFetchingSlots] = useState(true);
  const [facilityInfo, setFacilityInfo] = useState<FacilityInfo | null>(null);

  // Fetch facility price info
  useEffect(() => {
    if (!facilityId) return;
    supabase
      .from('facilities')
      .select('price_per_slot')
      .eq('id', facilityId)
      .single()
      .then(({ data }) => {
        if (data) setFacilityInfo(data as FacilityInfo);
      });
  }, [facilityId]);

  // Generate next 90 days (3 months)
  const dates = Array.from({ length: 90 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return {
      date: d.toISOString().split('T')[0],
      day: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      dayNum: d.getDate(),
      month: d.toLocaleDateString('en-IN', { month: 'short' }),
      isToday: i === 0,
    };
  });

  useEffect(() => {
    if (!selectedDate && dates.length > 0) {
      setSelectedDate(dates[0].date);
    }
  }, []);

  // Parse slot_time string into 24h hour number
  const parseSlotHour = (timeStr: string): number => {
    const t = timeStr.trim();
    // Match "14:00-15:00" or "14:00" (24h range or single)
    const matchRange = t.match(/^(\d{1,2}):(\d{2})/);
    if (matchRange) {
      const h = parseInt(matchRange[1]);
      // Check if it also has AM/PM
      const ampm = t.match(/(AM|PM)$/i);
      if (ampm) {
        const period = ampm[1].toUpperCase();
        if (period === 'PM' && h !== 12) return h + 12;
        if (period === 'AM' && h === 12) return 0;
      }
      return h;
    }
    return 0;
  };

  const fetchSlots = useCallback(async () => {
    if (!facilityId || !selectedDate) return;
    setFetchingSlots(true);
    try {
      let { data, error } = await supabase
        .from('facility_slots')
        .select('*')
        .eq('facility_id', facilityId)
        .eq('slot_date', selectedDate)
        .order('slot_time');

      if (error) throw error;
      let fetchedSlots = (data || []) as Slot[];

      // Auto-generate slots for future dates if none exist
      if (fetchedSlots.length === 0) {
        const { data: templateSlots } = await supabase
          .from('facility_slots')
          .select('slot_time, facility_id')
          .eq('facility_id', facilityId)
          .order('slot_date', { ascending: false })
          .limit(20);

        if (templateSlots && templateSlots.length > 0) {
          const uniqueTimes = [...new Set(templateSlots.map((s: any) => s.slot_time))];

          // Insert one by one, skip if already exists
          for (const time of uniqueTimes) {
            await supabase
              .from('facility_slots')
              .insert({
                facility_id: facilityId,
                slot_date: selectedDate,
                slot_time: time,
                is_available: true,
              })
              .select()
              .maybeSingle()
              .catch(() => {}); // ignore duplicates
          }

          // Always re-fetch to get the actual data (never trust insert return)
          const { data: refetched } = await supabase
            .from('facility_slots')
            .select('*')
            .eq('facility_id', facilityId)
            .eq('slot_date', selectedDate)
            .order('slot_time');
          if (refetched) fetchedSlots = refetched as Slot[];
        }
      }

      // If selected date is today, mark past time slots
      const today = new Date().toISOString().split('T')[0];
      if (selectedDate === today) {
        const nowHour = new Date().getHours();
        fetchedSlots = fetchedSlots.map((slot) => {
          const slotHour = parseSlotHour(slot.slot_time);
          // Only block if the slot start hour has fully passed
          if (slotHour < nowHour) {
            return { ...slot, is_available: false, _isPastTime: true };
          }
          return slot;
        });
      }

      // Sort by time
      fetchedSlots.sort((a, b) => parseSlotHour(a.slot_time) - parseSlotHour(b.slot_time));
      setSlots(fetchedSlots);
      setSelectedSlot(null);
    } catch (error) {
      console.error('Error fetching slots:', error);
    } finally {
      setFetchingSlots(false);
    }
  }, [facilityId, selectedDate]);

  useEffect(() => {
    fetchSlots();
  }, [fetchSlots]);

  const handleBook = async () => {
    if (!selectedSlot || !profile || !facilityId) return;

    setLoading(true);
    try {
      // Check for existing booking to prevent duplicates
      const { data: existingBooking } = await supabase
        .from('bookings')
        .select('id')
        .eq('user_id', profile.id)
        .eq('slot_id', selectedSlot.id)
        .eq('booking_date', selectedDate)
        .neq('status', 'cancelled')
        .maybeSingle();

      if (existingBooking) {
        Alert.alert('Already Booked', 'You already have a booking for this slot.');
        setLoading(false);
        return;
      }

      const { error } = await supabase.from('bookings').insert({
        user_id: profile.id,
        facility_id: facilityId,
        slot_id: selectedSlot.id,
        booking_date: selectedDate,
        status: 'pending_admin',
      });

      if (error) throw error;

      // Mark slot as unavailable
      await supabase
        .from('facility_slots')
        .update({ is_available: false })
        .eq('id', selectedSlot.id);

      const isPaid = (facilityInfo?.price_per_slot || 0) > 0;
      const msg = isPaid
        ? `Booking request sent for ${facilityName} on ${selectedDate} at ${selectedSlot.slot_time}. Admin will review it. Payment of ₹${facilityInfo!.price_per_slot} will be required after approval.`
        : `Booking request sent for ${facilityName} on ${selectedDate} at ${selectedSlot.slot_time}. Admin will review and approve it.`;

      Alert.alert('Booking Submitted ✅', msg, [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Booking failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={22} color={Colors.onSurface} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Book {facilityName}</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Date Picker */}
        <Text style={styles.sectionLabel}>Select Date</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dateRow}
        >
          {dates.map((d) => (
            <TouchableOpacity
              key={d.date}
              style={[styles.dateCard, selectedDate === d.date && styles.dateCardActive]}
              onPress={() => setSelectedDate(d.date)}
            >
              <Text style={[styles.dateDay, selectedDate === d.date && styles.dateDayActive]}>
                {d.day}
              </Text>
              <Text style={[styles.dateNum, selectedDate === d.date && styles.dateNumActive]}>
                {d.dayNum}
              </Text>
              <Text style={[styles.dateMonth, selectedDate === d.date && styles.dateMonthActive]}>
                {d.month}
              </Text>
              {d.isToday && <View style={styles.todayDot} />}
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Time Slots */}
        <Text style={styles.sectionLabel}>Available Slots</Text>

        {fetchingSlots ? (
          <View style={styles.loadingSlots}>
            <ActivityIndicator size="small" color={Colors.primaryContainer} />
            <Text style={styles.loadingText}>Checking availability...</Text>
          </View>
        ) : slots.length === 0 ? (
          <View style={styles.emptySlots}>
            <Ionicons name="time-outline" size={36} color={Colors.outline} />
            <Text style={styles.emptyText}>No slots available for this date</Text>
          </View>
        ) : (
          <View style={styles.slotsGrid}>
            {slots.map((slot) => {
              const isPast = !!(slot as any)._isPastTime;
              const isBooked = !slot.is_available && !isPast;
              const isUnavailable = !slot.is_available;
              return (
                <TouchableOpacity
                  key={slot.id}
                  style={[
                    styles.slotCard,
                    isUnavailable && styles.slotUnavailable,
                    isPast && styles.slotPastTime,
                    selectedSlot?.id === slot.id && styles.slotSelected,
                  ]}
                  disabled={isUnavailable}
                  onPress={() => setSelectedSlot(slot)}
                >
                  <Text
                    style={[
                      styles.slotTime,
                      isBooked && styles.slotTimeBooked,
                      isPast && styles.slotTimePast,
                      selectedSlot?.id === slot.id && styles.slotTimeSelected,
                    ]}
                  >
                    {slot.slot_time}
                  </Text>
                  {isBooked && (
                    <Text style={styles.bookedLabel}>Booked</Text>
                  )}
                  {isPast && (
                    <Text style={styles.pastLabel}>Not Available</Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Booking Summary */}
        {selectedSlot && (
          <View style={styles.summary}>
            <Text style={styles.summaryTitle}>Booking Summary</Text>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Facility</Text>
              <Text style={styles.summaryValue}>{facilityName}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Date</Text>
              <Text style={styles.summaryValue}>{selectedDate}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Time</Text>
              <Text style={styles.summaryValue}>{selectedSlot.slot_time}</Text>
            </View>
            {(facilityInfo?.price_per_slot || 0) > 0 && (
              <View style={[styles.summaryRow, { borderTopWidth: 1, borderTopColor: 'rgba(70,69,85,0.15)', paddingTop: 10, marginTop: 4 }]}>
                <Text style={[styles.summaryLabel, { fontWeight: '600' }]}>Charges</Text>
                <Text style={[styles.summaryValue, { color: Colors.accentAmber }]}>₹{facilityInfo!.price_per_slot}</Text>
              </View>
            )}
            <View style={styles.pendingNotice}>
              <Ionicons name="information-circle" size={16} color={Colors.statusPending} />
              <Text style={styles.pendingNoticeText}>Booking will be sent to admin for approval</Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Book Button */}
      {selectedSlot && (
        <View style={styles.bottomBar}>
          <TouchableOpacity onPress={handleBook} disabled={loading} activeOpacity={0.8}>
            <LinearGradient
              colors={[Colors.gradientStart, Colors.gradientEnd]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.bookBtn}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="send" size={20} color="#fff" />
                  <Text style={styles.bookText}>Submit Booking</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}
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
    paddingBottom: 120,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xl,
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
    fontSize: FontSize.xl,
    fontWeight: '700',
    color: Colors.onSurface,
  },
  sectionLabel: {
    fontSize: FontSize.sm,
    color: Colors.onSurfaceVariant,
    fontWeight: '600',
    marginBottom: Spacing.md,
    marginTop: Spacing.lg,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dateRow: {
    gap: 10,
    paddingBottom: 4,
  },
  dateCard: {
    width: 68,
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.xl,
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: 'rgba(70, 69, 85, 0.15)',
  },
  dateCardActive: {
    backgroundColor: Colors.primaryContainer,
    borderColor: Colors.primaryContainer,
  },
  dateDay: {
    fontSize: FontSize.xs,
    color: Colors.outline,
    fontWeight: '500',
  },
  dateDayActive: {
    color: Colors.onPrimary,
  },
  dateNum: {
    fontSize: FontSize.xxl,
    fontWeight: '700',
    color: Colors.onSurface,
    marginVertical: 2,
  },
  dateNumActive: {
    color: Colors.onPrimary,
  },
  dateMonth: {
    fontSize: FontSize.xs,
    color: Colors.outline,
  },
  dateMonthActive: {
    color: Colors.onPrimary,
  },
  todayDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: Colors.primaryContainer,
    marginTop: 4,
  },
  loadingSlots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 30,
  },
  loadingText: {
    fontSize: FontSize.sm,
    color: Colors.onSurfaceVariant,
  },
  emptySlots: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: FontSize.md,
    color: Colors.onSurfaceVariant,
    marginTop: Spacing.sm,
  },
  slotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  slotCard: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: 'rgba(70, 69, 85, 0.15)',
    minWidth: '30%',
    alignItems: 'center',
  },
  slotUnavailable: {
    opacity: 0.5,
  },
  slotPastTime: {
    opacity: 0.3,
    backgroundColor: 'rgba(70, 69, 85, 0.1)',
  },
  slotSelected: {
    backgroundColor: 'rgba(135, 129, 255, 0.15)',
    borderColor: Colors.primaryContainer,
  },
  slotTime: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.onSurface,
  },
  slotTimeBooked: {
    textDecorationLine: 'line-through',
    color: Colors.outline,
  },
  slotTimePast: {
    color: Colors.outline,
  },
  slotTimeSelected: {
    color: Colors.primary,
  },
  bookedLabel: {
    fontSize: FontSize.xs,
    color: Colors.accentCoral,
    marginTop: 2,
    fontWeight: '600',
  },
  pastLabel: {
    fontSize: FontSize.xs,
    color: Colors.outline,
    marginTop: 2,
  },
  summary: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    marginTop: Spacing.xl,
    borderWidth: 1,
    borderColor: 'rgba(70, 69, 85, 0.15)',
  },
  summaryTitle: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.onSurface,
    marginBottom: Spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: FontSize.md,
    color: Colors.onSurfaceVariant,
  },
  summaryValue: {
    fontSize: FontSize.md,
    fontWeight: '600',
    color: Colors.onSurface,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    paddingBottom: 30,
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderTopColor: 'rgba(70, 69, 85, 0.2)',
  },
  bookBtn: {
    borderRadius: BorderRadius.lg,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  bookText: {
    color: '#ffffff',
    fontSize: FontSize.lg,
    fontWeight: '700',
  },
  pendingNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: Spacing.md,
    backgroundColor: 'rgba(255, 183, 77, 0.1)',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
  },
  pendingNoticeText: {
    flex: 1,
    fontSize: FontSize.sm,
    color: Colors.statusPending,
    lineHeight: 18,
  },
});
