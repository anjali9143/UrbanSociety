import { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert,
  Modal, TextInput, Switch, FlatList,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Colors, Spacing, BorderRadius, FontSize } from '../../utils/constants';

interface Review {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  profiles: { name: string };
}

interface EarningJob {
  id: string;
  quoted_price: number;
  completed_at: string;
  complaints: { title: string } | null;
}

export default function ProviderProfile() {
  const { profile, signOut, fetchProfile } = useAuthStore();
  const router = useRouter();
  const [providerId, setProviderId] = useState<string | null>(null);
  const [providerData, setProviderData] = useState<any>(null);

  // Modal states
  const [editModal, setEditModal] = useState(false);
  const [reviewsModal, setReviewsModal] = useState(false);
  const [earningsModal, setEarningsModal] = useState(false);
  const [helpModal, setHelpModal] = useState(false);

  // Edit form
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editAvailable, setEditAvailable] = useState(true);

  // Data
  const [reviews, setReviews] = useState<Review[]>([]);
  const [earnings, setEarnings] = useState<EarningJob[]>([]);
  const [totalEarnings, setTotalEarnings] = useState(0);

  const fetchProviderData = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('service_providers')
      .select('*')
      .eq('user_id', profile.id)
      .single();
    if (data) {
      setProviderId(data.id);
      setProviderData(data);
    }
  }, [profile]);

  useEffect(() => { fetchProviderData(); }, [fetchProviderData]);

  const openEditProfile = () => {
    setEditName(profile?.name || '');
    setEditDesc(providerData?.description || '');
    setEditAvailable(providerData?.is_available ?? true);
    setEditModal(true);
  };

  const saveProfile = async () => {
    try {
      if (editName.trim()) {
        await supabase.from('profiles').update({ name: editName.trim() }).eq('id', profile!.id);
      }
      if (providerId) {
        await supabase.from('service_providers').update({
          description: editDesc.trim() || null,
          is_available: editAvailable,
        }).eq('id', providerId);
      }
      await fetchProfile();
      await fetchProviderData();
      setEditModal(false);
      Alert.alert('Saved ✅', 'Profile updated');
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  };

  const openReviews = async () => {
    if (!providerId) return;
    const { data } = await supabase
      .from('reviews')
      .select('*, profiles:user_id(name)')
      .eq('provider_id', providerId)
      .order('created_at', { ascending: false });
    setReviews((data || []) as Review[]);
    setReviewsModal(true);
  };

  const openEarnings = async () => {
    if (!providerId) return;
    const { data } = await supabase
      .from('jobs')
      .select('id, quoted_price, completed_at, complaints:complaint_id(title)')
      .eq('provider_id', providerId)
      .in('status', ['completed', 'verified'])
      .order('completed_at', { ascending: false });
    
    const jobs = (data || []) as EarningJob[];
    setEarnings(jobs);
    setTotalEarnings(jobs.reduce((sum, j) => sum + (j.quoted_price || 0), 0));
    setEarningsModal(true);
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out', style: 'destructive', onPress: async () => {
          try {
            await signOut();
            // Small delay to let state clear, then go to login
            setTimeout(() => {
              router.replace('/(auth)/login' as any);
            }, 300);
          } catch (e) {
            console.error('Sign out error:', e);
          }
        },
      },
    ]);
  };

  const renderStars = (rating: number) => (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Ionicons key={i} name={i <= rating ? 'star' : 'star-outline'} size={14} color={Colors.accentAmber} />
      ))}
    </View>
  );

  const formatDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  const menuItems = [
    { icon: 'person-outline', label: 'Edit Profile', color: Colors.primary, onPress: openEditProfile },
    { icon: 'star-outline', label: 'My Reviews', color: Colors.accentAmber, onPress: openReviews },
    { icon: 'cash-outline', label: 'Earnings', color: Colors.accentGreen, onPress: openEarnings },
    { icon: 'notifications-outline', label: 'Notifications', color: Colors.accentTeal, onPress: () => Alert.alert('Coming Soon', 'Push notifications will be available in the next update.') },
    { icon: 'help-circle-outline', label: 'Help & Support', color: '#AB47BC', onPress: () => setHelpModal(true) },
  ];

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.headerTitle}>Profile</Text>

        <View style={styles.profileCard}>
          <LinearGradient colors={[Colors.accentAmber, '#FFA726']} style={styles.avatar}>
            <Ionicons name="construct" size={28} color="#fff" />
          </LinearGradient>
          <Text style={styles.name}>{profile?.name}</Text>
          <Text style={styles.role}>Service Provider</Text>
          {profile?.phone && <Text style={styles.phone}>{profile.phone}</Text>}
          {providerData && (
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>⭐ {providerData.avg_rating?.toFixed(1) || '0.0'}</Text>
                <Text style={styles.statLabel}>Rating</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{providerData.total_jobs || 0}</Text>
                <Text style={styles.statLabel}>Jobs</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <View style={[styles.availDot, { backgroundColor: providerData.is_available ? Colors.accentGreen : Colors.error }]} />
                <Text style={styles.statLabel}>{providerData.is_available ? 'Available' : 'Busy'}</Text>
              </View>
            </View>
          )}
        </View>

        <View style={styles.settingsGroup}>
          {menuItems.map((item, i) => (
            <TouchableOpacity key={i} style={styles.settingsItem} onPress={item.onPress}>
              <View style={[styles.menuIcon, { backgroundColor: `${item.color}15` }]}>
                <Ionicons name={item.icon as any} size={20} color={item.color} />
              </View>
              <Text style={styles.settingsLabel}>{item.label}</Text>
              <Ionicons name="chevron-forward" size={18} color={Colors.outline} />
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
          <Ionicons name="log-out-outline" size={20} color={Colors.error} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>

        <Text style={styles.version}>Urban Community Hub v1.0.0</Text>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal visible={editModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Profile</Text>
              <TouchableOpacity onPress={() => setEditModal(false)}>
                <Ionicons name="close" size={24} color={Colors.onSurface} />
              </TouchableOpacity>
            </View>
            <Text style={styles.inputLabel}>Name</Text>
            <TextInput style={styles.input} value={editName} onChangeText={setEditName} placeholder="Your name" placeholderTextColor={Colors.outline} />
            <Text style={styles.inputLabel}>Description</Text>
            <TextInput style={[styles.input, { height: 80, textAlignVertical: 'top' }]} value={editDesc} onChangeText={setEditDesc} placeholder="e.g. 5 years experience in plumbing" placeholderTextColor={Colors.outline} multiline />
            <View style={styles.switchRow}>
              <Text style={styles.inputLabel}>Available for work</Text>
              <Switch value={editAvailable} onValueChange={setEditAvailable} trackColor={{ true: Colors.accentGreen, false: Colors.outline }} />
            </View>
            <TouchableOpacity style={styles.saveBtn} onPress={saveProfile}>
              <Text style={styles.saveBtnText}>Save Changes</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Reviews Modal */}
      <Modal visible={reviewsModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>My Reviews ({reviews.length})</Text>
              <TouchableOpacity onPress={() => setReviewsModal(false)}>
                <Ionicons name="close" size={24} color={Colors.onSurface} />
              </TouchableOpacity>
            </View>
            <FlatList
              data={reviews}
              keyExtractor={(item) => item.id}
              style={{ maxHeight: 400 }}
              renderItem={({ item }) => (
                <View style={styles.reviewCard}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <Text style={styles.reviewName}>{item.profiles?.name || 'Resident'}</Text>
                    {renderStars(item.rating)}
                  </View>
                  {item.comment && <Text style={styles.reviewComment}>{item.comment}</Text>}
                  <Text style={styles.reviewDate}>{formatDate(item.created_at)}</Text>
                </View>
              )}
              ListEmptyComponent={
                <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                  <Ionicons name="star-outline" size={40} color={Colors.outline} />
                  <Text style={{ color: Colors.outline, marginTop: 8 }}>No reviews yet</Text>
                </View>
              }
            />
          </View>
        </View>
      </Modal>

      {/* Earnings Modal */}
      <Modal visible={earningsModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Earnings</Text>
              <TouchableOpacity onPress={() => setEarningsModal(false)}>
                <Ionicons name="close" size={24} color={Colors.onSurface} />
              </TouchableOpacity>
            </View>
            <View style={styles.earningsCard}>
              <Text style={styles.earningsLabel}>Total Earnings</Text>
              <Text style={styles.earningsAmount}>₹{totalEarnings.toLocaleString('en-IN')}</Text>
              <Text style={styles.earningsJobs}>{earnings.length} completed jobs</Text>
            </View>
            <FlatList
              data={earnings}
              keyExtractor={(item) => item.id}
              style={{ maxHeight: 300 }}
              renderItem={({ item }) => (
                <View style={styles.earningRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.earningTitle}>{item.complaints?.title || 'Job'}</Text>
                    {item.completed_at && <Text style={styles.earningDate}>{formatDate(item.completed_at)}</Text>}
                  </View>
                  <Text style={styles.earningPrice}>₹{item.quoted_price || 0}</Text>
                </View>
              )}
              ListEmptyComponent={
                <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                  <Ionicons name="cash-outline" size={40} color={Colors.outline} />
                  <Text style={{ color: Colors.outline, marginTop: 8 }}>No earnings yet</Text>
                </View>
              }
            />
          </View>
        </View>
      </Modal>

      {/* Help Modal */}
      <Modal visible={helpModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Help & Support</Text>
              <TouchableOpacity onPress={() => setHelpModal(false)}>
                <Ionicons name="close" size={24} color={Colors.onSurface} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 400 }}>
              {[
                { q: 'How do I accept a job?', a: 'Go to the Jobs tab. When a new job is offered, tap "Accept" to take it on or "Decline" to pass.' },
                { q: 'How do I get paid?', a: 'After completing work, the admin verifies it. The resident then pays through the app. Earnings appear in your Earnings section.' },
                { q: 'Can I set my own prices?', a: 'Prices are set by the admin when assigning work. The quoted price is shown on each job card.' },
                { q: 'How do ratings work?', a: 'After a job is completed and verified, residents can rate your work from 1-5 stars. Higher ratings get more job offers!' },
                { q: 'Contact support', a: 'Email: support@urbancommunity.com\nPhone: +91 9876543210' },
              ].map((faq, i) => (
                <View key={i} style={styles.faqItem}>
                  <Text style={styles.faqQuestion}>{faq.q}</Text>
                  <Text style={styles.faqAnswer}>{faq.a}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { paddingHorizontal: Spacing.lg, paddingTop: 56, paddingBottom: 100 },
  headerTitle: { fontSize: FontSize.xxl, fontWeight: '700', color: Colors.onSurface, marginBottom: Spacing.lg },
  profileCard: { alignItems: 'center', marginBottom: Spacing.xl },
  avatar: { width: 72, height: 72, borderRadius: 36, justifyContent: 'center', alignItems: 'center', marginBottom: Spacing.md },
  name: { fontSize: FontSize.xl, fontWeight: '700', color: Colors.onSurface },
  role: { fontSize: FontSize.md, color: Colors.onSurfaceVariant, marginTop: 2 },
  phone: { fontSize: FontSize.sm, color: Colors.outline, marginTop: 4 },
  statsRow: { flexDirection: 'row', alignItems: 'center', marginTop: Spacing.md, gap: 20 },
  statItem: { alignItems: 'center', gap: 4 },
  statValue: { fontSize: FontSize.md, fontWeight: '700', color: Colors.onSurface },
  statLabel: { fontSize: FontSize.xs, color: Colors.outline },
  statDivider: { width: 1, height: 24, backgroundColor: 'rgba(70,69,85,0.2)' },
  availDot: { width: 10, height: 10, borderRadius: 5 },
  settingsGroup: { backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.xl, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)', marginBottom: Spacing.lg },
  settingsItem: { flexDirection: 'row', alignItems: 'center', padding: Spacing.md, gap: Spacing.md, borderBottomWidth: 1, borderBottomColor: 'rgba(70, 69, 85, 0.1)' },
  menuIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  settingsLabel: { flex: 1, fontSize: FontSize.md, color: Colors.onSurface },
  signOutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: Spacing.md, backgroundColor: `${Colors.error}10`, borderRadius: BorderRadius.xl },
  signOutText: { fontSize: FontSize.md, color: Colors.error, fontWeight: '600' },
  version: { textAlign: 'center', fontSize: FontSize.xs, color: Colors.outline, marginTop: Spacing.lg },

  // Modals
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: Colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: Spacing.lg, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg },
  modalTitle: { fontSize: FontSize.xl, fontWeight: '700', color: Colors.onSurface },
  inputLabel: { fontSize: FontSize.sm, fontWeight: '600', color: Colors.onSurfaceVariant, marginBottom: 6, marginTop: Spacing.md },
  input: { backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.lg, padding: Spacing.md, fontSize: FontSize.md, color: Colors.onSurface, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: Spacing.md },
  saveBtn: { backgroundColor: Colors.primaryContainer, borderRadius: BorderRadius.lg, paddingVertical: 14, alignItems: 'center', marginTop: Spacing.lg },
  saveBtnText: { color: Colors.onPrimary, fontSize: FontSize.md, fontWeight: '700' },

  // Reviews
  reviewCard: { backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.lg, padding: Spacing.md, marginBottom: 8, borderWidth: 1, borderColor: 'rgba(70,69,85,0.15)' },
  reviewName: { fontSize: FontSize.md, fontWeight: '600', color: Colors.onSurface },
  reviewComment: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, marginTop: 4, lineHeight: 18 },
  reviewDate: { fontSize: FontSize.xs, color: Colors.outline, marginTop: 6 },

  // Earnings
  earningsCard: { alignItems: 'center', backgroundColor: `${Colors.accentGreen}10`, borderRadius: BorderRadius.xl, padding: Spacing.lg, marginBottom: Spacing.lg },
  earningsLabel: { fontSize: FontSize.sm, color: Colors.accentGreen, fontWeight: '500' },
  earningsAmount: { fontSize: 36, fontWeight: '700', color: Colors.accentGreen, marginVertical: 4 },
  earningsJobs: { fontSize: FontSize.sm, color: Colors.outline },
  earningRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(70,69,85,0.1)' },
  earningTitle: { fontSize: FontSize.md, fontWeight: '500', color: Colors.onSurface },
  earningDate: { fontSize: FontSize.xs, color: Colors.outline, marginTop: 2 },
  earningPrice: { fontSize: FontSize.md, fontWeight: '700', color: Colors.accentGreen },

  // FAQ
  faqItem: { marginBottom: Spacing.md, paddingBottom: Spacing.md, borderBottomWidth: 1, borderBottomColor: 'rgba(70,69,85,0.1)' },
  faqQuestion: { fontSize: FontSize.md, fontWeight: '600', color: Colors.onSurface, marginBottom: 6 },
  faqAnswer: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, lineHeight: 20 },
});
