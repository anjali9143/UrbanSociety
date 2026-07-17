import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/authStore';
import { ComplaintStatus } from '../utils/constants';

export interface Complaint {
  id: string;
  user_id: string;
  title: string;
  description: string;
  image_url: string | null;
  status: ComplaintStatus;
  ai_category: string | null;
  ai_priority: string | null;
  ai_confidence: number | null;
  ai_image_label: string | null;
  assigned_provider_id: string | null;
  owner_id: string | null;
  admin_notes: string | null;
  created_at: string;
  resolved_at: string | null;
}

export function useComplaints() {
  const { profile } = useAuthStore();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchComplaints = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
        .from('complaints')
        .select('*')
        .eq('user_id', profile.id)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;
      setComplaints((data || []) as Complaint[]);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [profile]);

  const createComplaint = async (data: {
    title: string;
    description: string;
    image_url?: string | null;
    owner_id?: string | null;
    status?: ComplaintStatus;
  }) => {
    if (!profile) throw new Error('Not authenticated');

    const { data: complaint, error } = await supabase
      .from('complaints')
      .insert({
        user_id: profile.id,
        title: data.title,
        description: data.description,
        image_url: data.image_url || null,
        status: data.status || 'pending',
        owner_id: data.owner_id || null,
      })
      .select()
      .single();

    if (error) throw error;

    // Trigger AI classification
    if (complaint) {
      supabase.functions.invoke('classify-complaint', {
        body: {
          complaint_id: complaint.id,
          text: `${data.title} ${data.description}`,
          image_url: data.image_url,
        },
      }).catch(() => {});
    }

    await fetchComplaints();
    return complaint;
  };

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints]);

  // Realtime subscription
  useEffect(() => {
    if (!profile) return;

    const channel = supabase
      .channel('complaints-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'complaints',
          filter: `user_id=eq.${profile.id}`,
        },
        () => {
          fetchComplaints();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile, fetchComplaints]);

  return { complaints, loading, error, fetchComplaints, createComplaint };
}
