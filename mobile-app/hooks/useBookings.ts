import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/authStore';

export interface Booking {
  id: string;
  user_id: string;
  facility_id: string;
  slot_id: string;
  booking_date: string;
  status: string;
  created_at: string;
  facilities?: { name: string };
  facility_slots?: { slot_time: string };
}

export function useBookings() {
  const { profile } = useAuthStore();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchBookings = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
        .from('bookings')
        .select('*, facilities:facility_id(name), facility_slots:slot_id(slot_time)')
        .eq('user_id', profile.id)
        .order('booking_date', { ascending: false });

      if (fetchError) throw fetchError;
      setBookings((data || []) as Booking[]);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [profile]);

  const createBooking = async (data: {
    facility_id: string;
    slot_id: string;
    booking_date: string;
  }) => {
    if (!profile) throw new Error('Not authenticated');

    const { data: booking, error } = await supabase
      .from('bookings')
      .insert({
        user_id: profile.id,
        facility_id: data.facility_id,
        slot_id: data.slot_id,
        booking_date: data.booking_date,
        status: 'confirmed',
      })
      .select()
      .single();

    if (error) throw error;

    // Mark slot as unavailable
    await supabase
      .from('facility_slots')
      .update({ is_available: false })
      .eq('id', data.slot_id);

    await fetchBookings();
    return booking;
  };

  const cancelBooking = async (bookingId: string, slotId: string) => {
    const { error } = await supabase
      .from('bookings')
      .update({ status: 'cancelled' })
      .eq('id', bookingId);

    if (error) throw error;

    // Free up the slot
    await supabase
      .from('facility_slots')
      .update({ is_available: true })
      .eq('id', slotId);

    await fetchBookings();
  };

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  return { bookings, loading, error, fetchBookings, createBooking, cancelBooking };
}
