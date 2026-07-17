import { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, Alert,
  Modal, ScrollView, TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { Colors, Spacing, BorderRadius, FontSize, STATUS_COLORS, PRIORITY_COLORS, ComplaintStatus, ComplaintPriority } from '../../utils/constants';

interface Complaint {
  id: string;
  title: string;
  description: string;
  status: ComplaintStatus;
  ai_category: string | null;
  ai_priority: ComplaintPriority | null;
  repair_type: string | null;
  repair_cost: number | null;
  assigned_provider_id: string | null;
  created_at: string;
  profiles: { name: string; flat_number: string | null } | null;
  user_id: string;
}

interface Provider {
  id: string;
  user_id: string;
  description: string | null;
  avg_rating: number;
  total_jobs: number;
  is_available: boolean;
  profiles: { name: string; phone: string | null };
}

interface Job {
  id: string;
  status: string;
  provider_id: string;
}

const REPAIR_TYPES = [
  { type: 'Plumbing', icon: 'water', price: 300, color: '#42A5F5' },
  { type: 'Electrical', icon: 'flash', price: 350, color: '#FFA726' },
  { type: 'Carpentry', icon: 'construct', price: 400, color: '#8D6E63' },
  { type: 'Painting', icon: 'color-palette', price: 500, color: '#AB47BC' },
  { type: 'Cleaning', icon: 'sparkles', price: 200, color: '#66BB6A' },
  { type: 'Pest Control', icon: 'bug', price: 450, color: '#EF5350' },
  { type: 'AC/Appliance', icon: 'snow', price: 400, color: '#26C6DA' },
  { type: 'General', icon: 'hammer', price: 250, color: '#78909C' },
];

const STATUSES: ComplaintStatus[] = ['pending', 'in-progress', 'resolved', 'rejected'];

export default function AdminComplaints() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<ComplaintStatus | 'all'>('all');

  // Assignment modal state
  const [assignModal, setAssignModal] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<Provider | null>(null);
  const [selectedRepairType, setSelectedRepairType] = useState<typeof REPAIR_TYPES[0] | null>(null);
  const [customPrice, setCustomPrice] = useState('');
  const [complaintJobs, setComplaintJobs] = useState<Record<string, Job>>({});

  const fetchComplaints = useCallback(async () => {
    try {
      let query = supabase
        .from('complaints')
        .select('*, profiles:user_id(name, flat_number)')
        .neq('status', 'pending_owner')
        .order('created_at', { ascending: false });

      if (filter !== 'all') query = query.eq('status', filter);
      const { data, error } = await query;
      if (error) throw error;
      const complaintsData = (data || []) as Complaint[];
      setComplaints(complaintsData);

      // Fetch jobs for in-progress/resolved complaints
      const ids = complaintsData.filter(c => c.status !== 'pending' && c.status !== 'rejected').map(c => c.id);
      if (ids.length > 0) {
        const { data: jobsData } = await supabase
          .from('jobs')
          .select('id, status, provider_id, complaint_id')
          .in('complaint_id', ids);
        
        if (jobsData) {
          const jobMap: Record<string, Job> = {};
          jobsData.forEach((j: any) => { jobMap[j.complaint_id] = j; });
          setComplaintJobs(jobMap);
        }
      }
    } catch (error) {
      console.error('Error:', error);
    }
  }, [filter]);

  useEffect(() => { fetchComplaints(); }, [fetchComplaints]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchComplaints();
    setRefreshing(false);
  }, [fetchComplaints]);

  const fetchProviders = async () => {
    const { data, error } = await supabase
      .from('service_providers')
      .select('id, user_id, description, avg_rating, total_jobs, is_available, profiles:user_id(name, phone)');
    if (error) console.error('Provider fetch error:', error);
    setProviders((data || []) as Provider[]);
  };

  const openAssignModal = (complaint: Complaint) => {
    setSelectedComplaint(complaint);
    setSelectedProvider(null);
    setSelectedRepairType(null);
    setCustomPrice('');
    fetchProviders();
    setAssignModal(true);
  };

  const handleAssign = async () => {
    if (!selectedComplaint || !selectedProvider || !selectedRepairType) {
      Alert.alert('Missing', 'Select a repair type and provider');
      return;
    }

    const price = customPrice ? parseFloat(customPrice) : selectedRepairType.price;

    try {
      // Guard: check if a job already exists for this complaint
      const { data: existingJob } = await supabase
        .from('jobs')
        .select('id')
        .eq('complaint_id', selectedComplaint.id)
        .not('status', 'eq', 'rejected')
        .maybeSingle();

      if (existingJob) {
        Alert.alert('Already Assigned', 'A provider is already assigned to this complaint.');
        setAssignModal(false);
        return;
      }

      // 1. Create job
      const { error: jobErr } = await supabase.from('jobs').insert({
        provider_id: selectedProvider.id,
        complaint_id: selectedComplaint.id,
        quoted_price: price,
        status: 'offered',
      });
      if (jobErr) throw jobErr;

      // 2. Update complaint
      const { error: compErr } = await supabase
        .from('complaints')
        .update({
          status: 'in-progress',
          repair_type: selectedRepairType.type,
          repair_cost: price,
          assigned_provider_id: selectedProvider.user_id,
        })
        .eq('id', selectedComplaint.id);
      if (compErr) throw compErr;

      setAssignModal(false);
      Alert.alert('Assigned ✅', `Work assigned to ${selectedProvider.profiles?.name}. Provider will be notified.`);
      fetchComplaints();
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  };

  const handleVerifyComplete = async (complaint: Complaint, job: Job) => {
    try {
      // 1. Mark job as verified
      await supabase.from('jobs').update({ status: 'verified', admin_verified: true }).eq('id', job.id);

      // 2. Resolve complaint
      await supabase.from('complaints').update({ status: 'resolved', resolved_at: new Date().toISOString() }).eq('id', complaint.id);

      // 3. Create payment for resident if there's a repair cost
      if ((complaint.repair_cost || 0) > 0) {
        await supabase.from('payments').insert({
          user_id: complaint.user_id,
          type: 'repair',
          amount: complaint.repair_cost,
          status: 'pending',
        });
      }

      // 4. Update provider stats
      if (complaint.assigned_provider_id) {
        const { data: provData } = await supabase
          .from('service_providers')
          .select('id, total_jobs')
          .eq('user_id', complaint.assigned_provider_id)
          .single();
        if (provData) {
          await supabase
            .from('service_providers')
            .update({ total_jobs: (provData.total_jobs || 0) + 1 })
            .eq('id', provData.id);
        }
      }

      Alert.alert('Verified ✅', 'Work verified. Complaint resolved and payment created for resident.');
      fetchComplaints();
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  };

  const updateStatus = async (id: string, newStatus: ComplaintStatus) => {
    try {
      const updateData: any = { status: newStatus };
      if (newStatus === 'resolved') updateData.resolved_at = new Date().toISOString();
      const { error } = await supabase.from('complaints').update(updateData).eq('id', id);
      if (error) throw error;
      fetchComplaints();
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  };

  const getTimeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h`;
    return `${Math.floor(hours / 24)}d`;
  };

  const renderComplaint = ({ item }: { item: Complaint }) => {
    const job = complaintJobs[item.id];
    const providerCompleted = job?.status === 'completed';

    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
            <Text style={styles.cardResident}>
              {item.profiles?.name || 'Unknown'} {item.profiles?.flat_number ? `• ${item.profiles.flat_number}` : ''}
            </Text>
          </View>
          <View style={styles.cardMeta}>
            {item.ai_priority && (
              <View style={[styles.priorityBadge, { backgroundColor: `${PRIORITY_COLORS[item.ai_priority]}20` }]}>
                <Text style={[styles.priorityText, { color: PRIORITY_COLORS[item.ai_priority] }]}>
                  {item.ai_priority}
                </Text>
              </View>
            )}
            <Text style={styles.timeText}>{getTimeAgo(item.created_at)}</Text>
          </View>
        </View>

        <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text>

        {/* Repair info */}
        {item.repair_type && (
          <View style={styles.repairInfo}>
            <View style={styles.aiTag}>
              <Ionicons name="construct" size={10} color={Colors.accentAmber} />
              <Text style={[styles.aiTagText, { color: Colors.accentAmber }]}>{item.repair_type}</Text>
            </View>
            {(item.repair_cost || 0) > 0 && (
              <Text style={styles.repairCost}>₹{item.repair_cost}</Text>
            )}
          </View>
        )}

        {item.ai_category && !item.repair_type && (
          <View style={styles.aiTag}>
            <Ionicons name="sparkles" size={10} color={Colors.tertiary} />
            <Text style={styles.aiTagText}>{item.ai_category}</Text>
          </View>
        )}

        {/* Provider completed banner */}
        {providerCompleted && item.status === 'in-progress' && (
          <View style={styles.completeBanner}>
            <Ionicons name="checkmark-done" size={16} color={Colors.accentGreen} />
            <Text style={styles.completeBannerText}>Provider marked work as complete</Text>
          </View>
        )}

        {/* Status Actions */}
        <View style={styles.statusActions}>
          <View style={[styles.currentStatus, { backgroundColor: `${STATUS_COLORS[item.status]}20` }]}>
            <Text style={[styles.currentStatusText, { color: STATUS_COLORS[item.status] }]}>
              {item.status}
            </Text>
          </View>
          <View style={styles.actionButtons}>
            {item.status === 'pending' && (
              <>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: `${Colors.statusInProgress}20` }]}
                  onPress={() => openAssignModal(item)}
                >
                  <Ionicons name="person-add" size={13} color={Colors.statusInProgress} />
                  <Text style={[styles.actionBtnText, { color: Colors.statusInProgress }]}>Assign</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: `${Colors.statusRejected}20` }]}
                  onPress={() => updateStatus(item.id, 'rejected')}
                >
                  <Text style={[styles.actionBtnText, { color: Colors.statusRejected }]}>Reject</Text>
                </TouchableOpacity>
              </>
            )}
            {item.status === 'in-progress' && providerCompleted && (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: `${Colors.statusResolved}20` }]}
                onPress={() => handleVerifyComplete(item, job)}
              >
                <Ionicons name="shield-checkmark" size={13} color={Colors.statusResolved} />
                <Text style={[styles.actionBtnText, { color: Colors.statusResolved }]}>Verify</Text>
              </TouchableOpacity>
            )}
            {item.status === 'in-progress' && !providerCompleted && !job && (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: `${Colors.statusInProgress}20` }]}
                onPress={() => openAssignModal(item)}
              >
                <Ionicons name="person-add" size={13} color={Colors.statusInProgress} />
                <Text style={[styles.actionBtnText, { color: Colors.statusInProgress }]}>Assign</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Manage Complaints</Text>
        <Text style={styles.headerCount}>{complaints.length} total</Text>
      </View>

      {/* Filter */}
      <FlatList
        horizontal
        data={['all', ...STATUSES] as (ComplaintStatus | 'all')[]}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
        keyExtractor={(item) => item}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.filterChip, filter === item && styles.filterChipActive]}
            onPress={() => setFilter(item)}
          >
            <Text style={[styles.filterText, filter === item && styles.filterTextActive]}>
              {item === 'all' ? 'All' : item.charAt(0).toUpperCase() + item.slice(1)}
            </Text>
          </TouchableOpacity>
        )}
      />

      <FlatList
        data={complaints}
        keyExtractor={(item) => item.id}
        renderItem={renderComplaint}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primaryContainer} colors={[Colors.primaryContainer]} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="checkmark-done-outline" size={48} color={Colors.outline} />
            <Text style={styles.emptyTitle}>All clear!</Text>
          </View>
        }
      />

      {/* Assign Provider Modal */}
      <Modal visible={assignModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Assign Provider</Text>
              <TouchableOpacity onPress={() => setAssignModal(false)}>
                <Ionicons name="close" size={24} color={Colors.onSurface} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 500 }}>
              {/* Repair Type */}
              <Text style={styles.modalLabel}>Repair Type</Text>
              <View style={styles.repairGrid}>
                {REPAIR_TYPES.map((rt) => (
                  <TouchableOpacity
                    key={rt.type}
                    style={[styles.repairChip, selectedRepairType?.type === rt.type && { backgroundColor: `${rt.color}25`, borderColor: rt.color }]}
                    onPress={() => { setSelectedRepairType(rt); setCustomPrice(rt.price.toString()); }}
                  >
                    <Ionicons name={rt.icon as any} size={18} color={selectedRepairType?.type === rt.type ? rt.color : Colors.outline} />
                    <Text style={[styles.repairChipText, selectedRepairType?.type === rt.type && { color: rt.color }]}>{rt.type}</Text>
                    <Text style={styles.repairChipPrice}>₹{rt.price}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Custom Price */}
              {selectedRepairType && (
                <View style={styles.priceRow}>
                  <Text style={styles.modalLabel}>Price (₹)</Text>
                  <TextInput
                    style={styles.priceInput}
                    value={customPrice}
                    onChangeText={setCustomPrice}
                    keyboardType="numeric"
                    placeholder={selectedRepairType.price.toString()}
                    placeholderTextColor={Colors.outline}
                  />
                </View>
              )}

              {/* Provider List */}
              <Text style={styles.modalLabel}>Select Provider</Text>
              {providers.length === 0 ? (
                <Text style={styles.noProviders}>No providers available</Text>
              ) : (
                providers.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    style={[styles.providerCard, selectedProvider?.id === p.id && styles.providerCardActive]}
                    onPress={() => setSelectedProvider(p)}
                  >
                    <View style={styles.providerIcon}>
                      <Ionicons name="construct" size={20} color={Colors.accentAmber} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.providerName}>{p.profiles?.name || 'Unknown'}</Text>
                      <Text style={styles.providerMeta}>
                        ⭐ {p.avg_rating.toFixed(1)} • {p.total_jobs} jobs
                        {p.description ? ` • ${p.description}` : ''}
                      </Text>
                    </View>
                    {selectedProvider?.id === p.id && (
                      <Ionicons name="checkmark-circle" size={22} color={Colors.accentGreen} />
                    )}
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>

            {/* Assign Button */}
            <TouchableOpacity
              style={[styles.assignBtn, (!selectedProvider || !selectedRepairType) && { opacity: 0.5 }]}
              onPress={handleAssign}
              disabled={!selectedProvider || !selectedRepairType}
            >
              <Ionicons name="send" size={18} color="#fff" />
              <Text style={styles.assignBtnText}>
                Assign {selectedProvider ? `to ${selectedProvider.profiles?.name}` : ''}
                {customPrice ? ` • ₹${customPrice}` : ''}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.lg, paddingTop: 56, paddingBottom: Spacing.md },
  headerTitle: { fontSize: FontSize.xxl, fontWeight: '700', color: Colors.onSurface },
  headerCount: { fontSize: FontSize.sm, color: Colors.outline },
  filterRow: { paddingHorizontal: Spacing.lg, marginBottom: Spacing.md, gap: 8 },
  filterChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: BorderRadius.full, backgroundColor: Colors.surfaceContainer, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  filterChipActive: { backgroundColor: Colors.primaryContainer, borderColor: Colors.primaryContainer },
  filterText: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, fontWeight: '500' },
  filterTextActive: { color: Colors.onPrimary, fontWeight: '600' },
  listContent: { paddingHorizontal: Spacing.lg, paddingBottom: 100 },
  card: { backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.xl, padding: Spacing.md, marginBottom: Spacing.sm, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  cardTitle: { fontSize: FontSize.md, fontWeight: '600', color: Colors.onSurface },
  cardResident: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, marginTop: 2 },
  cardMeta: { alignItems: 'flex-end', gap: 4 },
  priorityBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: BorderRadius.full },
  priorityText: { fontSize: FontSize.xs, fontWeight: '600', textTransform: 'uppercase' },
  timeText: { fontSize: FontSize.xs, color: Colors.outline },
  cardDesc: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, lineHeight: 18, marginBottom: 8 },
  repairInfo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  repairCost: { fontSize: FontSize.sm, fontWeight: '700', color: Colors.accentAmber },
  aiTag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255, 183, 133, 0.1)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: BorderRadius.full, alignSelf: 'flex-start', marginBottom: 10 },
  aiTagText: { fontSize: FontSize.xs, color: Colors.tertiary, fontWeight: '500' },
  completeBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: `${Colors.accentGreen}10`, padding: 10, borderRadius: BorderRadius.lg, marginBottom: 10 },
  completeBannerText: { fontSize: FontSize.sm, color: Colors.accentGreen, fontWeight: '600', flex: 1 },
  statusActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(70, 69, 85, 0.1)', paddingTop: 10 },
  currentStatus: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: BorderRadius.full },
  currentStatusText: { fontSize: FontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  actionButtons: { flexDirection: 'row', gap: 8 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 6, borderRadius: BorderRadius.full },
  actionBtnText: { fontSize: FontSize.sm, fontWeight: '600' },
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyTitle: { fontSize: FontSize.lg, color: Colors.onSurfaceVariant, fontWeight: '600', marginTop: Spacing.md },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: Colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: Spacing.lg, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg },
  modalTitle: { fontSize: FontSize.xl, fontWeight: '700', color: Colors.onSurface },
  modalLabel: { fontSize: FontSize.sm, fontWeight: '600', color: Colors.onSurfaceVariant, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10, marginTop: Spacing.md },
  repairGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  repairChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: BorderRadius.lg, backgroundColor: Colors.surfaceContainer, borderWidth: 1.5, borderColor: 'rgba(70, 69, 85, 0.15)', minWidth: '47%' },
  repairChipText: { fontSize: FontSize.sm, fontWeight: '600', color: Colors.onSurfaceVariant, flex: 1 },
  repairChipPrice: { fontSize: FontSize.xs, color: Colors.outline },
  priceRow: { marginTop: 4 },
  priceInput: { backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.lg, padding: Spacing.md, fontSize: FontSize.lg, fontWeight: '700', color: Colors.onSurface, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  providerCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.xl, padding: Spacing.md, marginBottom: 8, borderWidth: 1.5, borderColor: 'rgba(70, 69, 85, 0.15)' },
  providerCardActive: { borderColor: Colors.accentGreen, backgroundColor: `${Colors.accentGreen}08` },
  providerIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: `${Colors.accentAmber}20`, justifyContent: 'center', alignItems: 'center' },
  providerName: { fontSize: FontSize.md, fontWeight: '600', color: Colors.onSurface },
  providerMeta: { fontSize: FontSize.xs, color: Colors.outline, marginTop: 2 },
  noProviders: { fontSize: FontSize.sm, color: Colors.outline, textAlign: 'center', paddingVertical: 20 },
  assignBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: Colors.primaryContainer, borderRadius: BorderRadius.lg, paddingVertical: 14, marginTop: Spacing.lg },
  assignBtnText: { color: Colors.onPrimary, fontSize: FontSize.md, fontWeight: '700' },
});
