import { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Image,
  ActivityIndicator, Alert, Modal, TextInput,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../../store/authStore';
import { supabase } from '../../../lib/supabase';
import {
  Colors, Spacing, BorderRadius, FontSize,
  STATUS_COLORS, PRIORITY_COLORS, ComplaintStatus, ComplaintPriority,
} from '../../../utils/constants';

interface ComplaintDetail {
  id: string;
  title: string;
  description: string;
  status: ComplaintStatus;
  ai_category: string | null;
  ai_priority: ComplaintPriority | null;
  ai_confidence: number | null;
  ai_image_label: string | null;
  image_url: string | null;
  admin_notes: string | null;
  repair_type: string | null;
  repair_cost: number | null;
  assigned_provider_id: string | null;
  created_at: string;
  resolved_at: string | null;
  profiles: { name: string } | null;
}

interface ProviderInfo {
  id: string;
  avg_rating: number;
  profiles: { name: string };
}

export default function ComplaintDetail() {
  const router = useRouter();
  const { profile } = useAuthStore();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [complaint, setComplaint] = useState<ComplaintDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [providerInfo, setProviderInfo] = useState<ProviderInfo | null>(null);
  const [existingReview, setExistingReview] = useState<any>(null);

  // Rating modal
  const [ratingModal, setRatingModal] = useState(false);
  const [rating, setRating] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchComplaint();
  }, [id]);

  const fetchComplaint = async () => {
    try {
      const { data, error } = await supabase
        .from('complaints')
        .select('*')
        .eq('id', id)
        .single();

      if (error) throw error;
      setComplaint(data as any);

      // Fetch provider info if assigned
      if (data?.assigned_provider_id) {
        const { data: prov } = await supabase
          .from('service_providers')
          .select('id, avg_rating, profiles:user_id(name)')
          .eq('user_id', data.assigned_provider_id)
          .single();
        if (prov) setProviderInfo(prov as any);

        // Check if user already reviewed
        if (profile && prov) {
          const { data: job } = await supabase
            .from('jobs')
            .select('id')
            .eq('complaint_id', id)
            .eq('provider_id', prov.id)
            .maybeSingle();

          if (job) {
            const { data: review } = await supabase
              .from('reviews')
              .select('*')
              .eq('job_id', job.id)
              .eq('user_id', profile.id)
              .maybeSingle();
            if (review) setExistingReview(review);
          }
        }
      }
    } catch (error) {
      console.error('Error fetching complaint:', error);
    } finally {
      setLoading(false);
    }
  };

  const submitReview = async () => {
    if (rating === 0) { Alert.alert('Rating required', 'Please select 1-5 stars'); return; }
    if (!profile || !providerInfo || !complaint) return;

    setSubmitting(true);
    try {
      // Get job ID
      const { data: job } = await supabase
        .from('jobs')
        .select('id')
        .eq('complaint_id', complaint.id)
        .eq('provider_id', providerInfo.id)
        .maybeSingle();

      // Insert review
      const { error } = await supabase.from('reviews').insert({
        user_id: profile.id,
        provider_id: providerInfo.id,
        job_id: job?.id || null,
        rating,
        comment: reviewComment.trim() || null,
      });
      if (error) throw error;

      // Update provider avg_rating
      const { data: allReviews } = await supabase
        .from('reviews')
        .select('rating')
        .eq('provider_id', providerInfo.id);
      
      if (allReviews && allReviews.length > 0) {
        const avg = allReviews.reduce((s, r) => s + r.rating, 0) / allReviews.length;
        await supabase.from('service_providers').update({ avg_rating: parseFloat(avg.toFixed(1)) }).eq('id', providerInfo.id);
      }

      setRatingModal(false);
      Alert.alert('Thank you! ⭐', 'Your review has been submitted');
      fetchComplaint();
    } catch (error: any) {
      Alert.alert('Error', error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });

  const renderStars = (count: number, interactive = false) => (
    <View style={{ flexDirection: 'row', gap: interactive ? 8 : 2 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <TouchableOpacity
          key={i}
          onPress={interactive ? () => setRating(i) : undefined}
          disabled={!interactive}
        >
          <Ionicons
            name={i <= count ? 'star' : 'star-outline'}
            size={interactive ? 36 : 16}
            color={Colors.accentAmber}
          />
        </TouchableOpacity>
      ))}
    </View>
  );

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={Colors.primaryContainer} />
      </View>
    );
  }

  if (!complaint) {
    return (
      <View style={[styles.container, styles.center]}>
        <Ionicons name="alert-circle-outline" size={48} color={Colors.outline} />
        <Text style={styles.errorText}>Complaint not found</Text>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.goBackText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const canRate = complaint.status === 'resolved' && providerInfo && !existingReview;

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={22} color={Colors.onSurface} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Complaint Details</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Status Banner */}
        <View style={[styles.statusBanner, { backgroundColor: `${STATUS_COLORS[complaint.status]}15` }]}>
          <View style={[styles.statusDot, { backgroundColor: STATUS_COLORS[complaint.status] }]} />
          <Text style={[styles.statusLabel, { color: STATUS_COLORS[complaint.status] }]}>
            {complaint.status.toUpperCase()}
          </Text>
          <Text style={styles.dateText}>Filed {formatDate(complaint.created_at)}</Text>
        </View>

        {/* Title & Description */}
        <View style={styles.section}>
          <Text style={styles.complaintTitle}>{complaint.title}</Text>
          <Text style={styles.complaintDesc}>{complaint.description}</Text>
        </View>

        {/* Image */}
        {complaint.image_url && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Attached Photo</Text>
            <Image source={{ uri: complaint.image_url }} style={styles.image} resizeMode="cover" />
          </View>
        )}

        {/* Repair Info */}
        {complaint.repair_type && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Repair Details</Text>
            <View style={styles.repairCard}>
              <View style={styles.repairRow}>
                <Ionicons name="construct" size={16} color={Colors.accentAmber} />
                <Text style={styles.repairType}>{complaint.repair_type}</Text>
              </View>
              {(complaint.repair_cost || 0) > 0 && (
                <Text style={styles.repairCost}>₹{complaint.repair_cost}</Text>
              )}
            </View>
          </View>
        )}

        {/* AI Analysis */}
        {(complaint.ai_category || complaint.ai_priority) && (
          <View style={styles.section}>
            <View style={styles.aiHeader}>
              <Ionicons name="sparkles" size={16} color={Colors.tertiary} />
              <Text style={styles.sectionLabel}>AI Analysis</Text>
            </View>
            <View style={styles.aiGrid}>
              {complaint.ai_category && (
                <View style={styles.aiItem}>
                  <Text style={styles.aiLabel}>Category</Text>
                  <Text style={styles.aiValue}>{complaint.ai_category}</Text>
                </View>
              )}
              {complaint.ai_priority && (
                <View style={styles.aiItem}>
                  <Text style={styles.aiLabel}>Priority</Text>
                  <View style={styles.priorityRow}>
                    <View style={[styles.priorityIndicator, { backgroundColor: PRIORITY_COLORS[complaint.ai_priority] }]} />
                    <Text style={[styles.aiValue, { color: PRIORITY_COLORS[complaint.ai_priority] }]}>
                      {complaint.ai_priority.toUpperCase()}
                    </Text>
                  </View>
                </View>
              )}
              {complaint.ai_confidence != null && (
                <View style={styles.aiItem}>
                  <Text style={styles.aiLabel}>Confidence</Text>
                  <Text style={styles.aiValue}>{Math.round(complaint.ai_confidence * 100)}%</Text>
                </View>
              )}
              {complaint.ai_image_label && (
                <View style={styles.aiItem}>
                  <Text style={styles.aiLabel}>Image Detection</Text>
                  <Text style={styles.aiValue}>{complaint.ai_image_label}</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Provider Info */}
        {providerInfo && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Service Provider</Text>
            <View style={styles.providerCard}>
              <View style={styles.providerAvatar}>
                <Ionicons name="construct" size={20} color={Colors.accentAmber} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.providerName}>{providerInfo.profiles?.name}</Text>
                <Text style={styles.providerRating}>⭐ {providerInfo.avg_rating?.toFixed(1) || '0.0'} rating</Text>
              </View>
              {canRate && (
                <TouchableOpacity style={styles.rateBtn} onPress={() => { setRating(0); setReviewComment(''); setRatingModal(true); }}>
                  <Ionicons name="star" size={14} color={Colors.accentAmber} />
                  <Text style={styles.rateBtnText}>Rate</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* Existing Review */}
        {existingReview && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Your Review</Text>
            <View style={styles.reviewCard}>
              {renderStars(existingReview.rating)}
              {existingReview.comment && (
                <Text style={styles.reviewComment}>{existingReview.comment}</Text>
              )}
            </View>
          </View>
        )}

        {/* Admin Notes */}
        {complaint.admin_notes && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Admin Notes</Text>
            <View style={styles.notesCard}>
              <Text style={styles.notesText}>{complaint.admin_notes}</Text>
            </View>
          </View>
        )}

        {/* Resolved Date */}
        {complaint.resolved_at && (
          <View style={styles.resolvedBanner}>
            <Ionicons name="checkmark-circle" size={18} color={Colors.statusResolved} />
            <Text style={styles.resolvedText}>Resolved on {formatDate(complaint.resolved_at)}</Text>
          </View>
        )}

        {/* Rate Provider CTA */}
        {canRate && (
          <TouchableOpacity
            style={styles.rateCTA}
            onPress={() => { setRating(0); setReviewComment(''); setRatingModal(true); }}
          >
            <Ionicons name="star" size={20} color={Colors.accentAmber} />
            <Text style={styles.rateCTAText}>Rate your service provider</Text>
            <Ionicons name="chevron-forward" size={18} color={Colors.outline} />
          </TouchableOpacity>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Rating Modal */}
      <Modal visible={ratingModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Rate Provider</Text>
              <TouchableOpacity onPress={() => setRatingModal(false)}>
                <Ionicons name="close" size={24} color={Colors.onSurface} />
              </TouchableOpacity>
            </View>

            <View style={{ alignItems: 'center', marginBottom: 20 }}>
              <View style={styles.rateProviderAvatar}>
                <Ionicons name="construct" size={28} color={Colors.accentAmber} />
              </View>
              <Text style={styles.rateProviderName}>{providerInfo?.profiles?.name}</Text>
              <Text style={{ color: Colors.outline, fontSize: FontSize.sm, marginTop: 4 }}>
                How was the service?
              </Text>
            </View>

            <View style={{ alignItems: 'center', marginBottom: 20 }}>
              {renderStars(rating, true)}
              <Text style={{ color: Colors.outline, fontSize: FontSize.sm, marginTop: 8 }}>
                {rating === 0 ? 'Tap to rate' : ['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent'][rating]}
              </Text>
            </View>

            <TextInput
              style={styles.reviewInput}
              placeholder="Add a comment (optional)"
              placeholderTextColor={Colors.outline}
              value={reviewComment}
              onChangeText={setReviewComment}
              multiline
            />

            <TouchableOpacity
              style={[styles.submitBtn, rating === 0 && { opacity: 0.5 }]}
              onPress={submitReview}
              disabled={rating === 0 || submitting}
            >
              <Text style={styles.submitBtnText}>{submitting ? 'Submitting...' : 'Submit Review'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { justifyContent: 'center', alignItems: 'center' },
  scrollContent: { paddingHorizontal: Spacing.lg, paddingTop: 56, paddingBottom: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Spacing.lg },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.surfaceContainer, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: FontSize.xl, fontWeight: '700', color: Colors.onSurface },
  errorText: { color: Colors.onSurfaceVariant, fontSize: FontSize.lg, marginTop: Spacing.md },
  goBackText: { color: Colors.primary, fontSize: FontSize.md, marginTop: Spacing.sm, fontWeight: '600' },
  statusBanner: { flexDirection: 'row', alignItems: 'center', padding: Spacing.md, borderRadius: BorderRadius.lg, marginBottom: Spacing.lg, gap: 8 },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  statusLabel: { fontSize: FontSize.sm, fontWeight: '700', flex: 1 },
  dateText: { fontSize: FontSize.xs, color: Colors.outline },
  section: { marginBottom: Spacing.lg },
  sectionLabel: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, fontWeight: '600', marginBottom: Spacing.sm, textTransform: 'uppercase', letterSpacing: 0.5 },
  complaintTitle: { fontSize: FontSize.xxl, fontWeight: '700', color: Colors.onSurface, marginBottom: Spacing.sm },
  complaintDesc: { fontSize: FontSize.md, color: Colors.onSurfaceVariant, lineHeight: 22 },
  image: { width: '100%', height: 220, borderRadius: BorderRadius.lg },
  repairCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.lg, padding: Spacing.md, borderWidth: 1, borderColor: 'rgba(70,69,85,0.15)' },
  repairRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  repairType: { fontSize: FontSize.md, fontWeight: '600', color: Colors.onSurface },
  repairCost: { fontSize: FontSize.lg, fontWeight: '700', color: Colors.accentAmber },
  aiHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: Spacing.sm },
  aiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  aiItem: { backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.lg, padding: Spacing.md, minWidth: '47%', flex: 1, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  aiLabel: { fontSize: FontSize.xs, color: Colors.outline, marginBottom: 4 },
  aiValue: { fontSize: FontSize.md, fontWeight: '600', color: Colors.onSurface, textTransform: 'capitalize' },
  priorityRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  priorityIndicator: { width: 8, height: 8, borderRadius: 4 },
  providerCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.lg, padding: Spacing.md, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  providerAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: `${Colors.accentAmber}20`, justifyContent: 'center', alignItems: 'center' },
  providerName: { fontSize: FontSize.md, fontWeight: '600', color: Colors.onSurface },
  providerRating: { fontSize: FontSize.xs, color: Colors.outline, marginTop: 2 },
  rateBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: `${Colors.accentAmber}15`, paddingHorizontal: 12, paddingVertical: 6, borderRadius: BorderRadius.full },
  rateBtnText: { fontSize: FontSize.sm, fontWeight: '600', color: Colors.accentAmber },
  reviewCard: { backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.lg, padding: Spacing.md, borderWidth: 1, borderColor: 'rgba(70,69,85,0.15)', gap: 8 },
  reviewComment: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, lineHeight: 18, marginTop: 4 },
  notesCard: { backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.lg, padding: Spacing.md, borderLeftWidth: 3, borderLeftColor: Colors.primaryContainer },
  notesText: { fontSize: FontSize.md, color: Colors.onSurfaceVariant, lineHeight: 20 },
  resolvedBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(129, 199, 132, 0.1)', padding: Spacing.md, borderRadius: BorderRadius.lg },
  resolvedText: { fontSize: FontSize.sm, color: Colors.statusResolved, fontWeight: '500' },
  rateCTA: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: `${Colors.accentAmber}10`, padding: Spacing.md, borderRadius: BorderRadius.xl, marginTop: Spacing.md, borderWidth: 1, borderColor: `${Colors.accentAmber}30` },
  rateCTAText: { flex: 1, fontSize: FontSize.md, fontWeight: '600', color: Colors.accentAmber },

  // Rating Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: Colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: Spacing.lg },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg },
  modalTitle: { fontSize: FontSize.xl, fontWeight: '700', color: Colors.onSurface },
  rateProviderAvatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: `${Colors.accentAmber}20`, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  rateProviderName: { fontSize: FontSize.lg, fontWeight: '700', color: Colors.onSurface },
  reviewInput: { backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.lg, padding: Spacing.md, fontSize: FontSize.md, color: Colors.onSurface, height: 80, textAlignVertical: 'top', borderWidth: 1, borderColor: 'rgba(70,69,85,0.15)' },
  submitBtn: { backgroundColor: Colors.primaryContainer, borderRadius: BorderRadius.lg, paddingVertical: 14, alignItems: 'center', marginTop: Spacing.md },
  submitBtnText: { color: Colors.onPrimary, fontSize: FontSize.md, fontWeight: '700' },
});
