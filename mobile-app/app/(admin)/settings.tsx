import { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ScrollView, TextInput, Modal, Switch } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Colors, Spacing, BorderRadius, FontSize } from '../../utils/constants';

export default function AdminSettings() {
  const router = useRouter();
  const { profile, signOut } = useAuthStore();
  const [modalVisible, setModalVisible] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalContent, setModalContent] = useState('');

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: async () => {
        await signOut();
        router.replace('/(auth)/login');
      }},
    ]);
  };

  const showInfo = (title: string, content: string) => {
    setModalTitle(title);
    setModalContent(content);
    setModalVisible(true);
  };

  const GENERAL_ITEMS = [
    {
      icon: 'person-outline',
      label: 'Edit Profile',
      subtitle: 'Manage your admin profile details',
      action: () => showInfo('Edit Profile', `Name: ${profile?.name || 'Admin'}\nPhone: ${profile?.phone || 'N/A'}\nRole: Administrator\n\nProfile editing will be available in a future update. For now, contact the developer to update your profile details.`),
    },
    {
      icon: 'notifications-outline',
      label: 'Notifications',
      subtitle: 'Push notification preferences',
      action: () => showInfo('Notifications', '🔔 Notification Settings\n\nYou will receive push notifications for:\n\n✅ New resident complaints\n✅ Payment confirmations\n✅ Booking updates\n✅ System alerts\n\nNotification preferences will be customizable in a future update.'),
    },
    {
      icon: 'shield-checkmark-outline',
      label: 'Security',
      subtitle: 'Password and access controls',
      action: () => showInfo('Security', '🔒 Security Settings\n\nCurrent Security:\n• Email + Password authentication\n• Phone OTP verification (mock)\n• Row-Level Security (RLS) on all tables\n• Admin-only access via hardcoded phone\n\nFuture Enhancements:\n• Two-factor authentication\n• Session management\n• Activity logs'),
    },
  ];

  const SOCIETY_ITEMS = [
    {
      icon: 'business-outline',
      label: 'Society Settings',
      subtitle: 'Society name, address & info',
      action: () => showInfo('Society Settings', '🏘️ Society Information\n\nName: Urban Community Hub\nType: Residential Society\nAddress: Mumbai, Maharashtra\nTotal Flats: Configurable\nPincode: 400001\n\nSociety settings management will be available in a future update.'),
    },
    {
      icon: 'calendar-outline',
      label: 'Manage Facilities',
      subtitle: 'Add, edit or disable facilities',
      action: async () => {
        try {
          const { data, error } = await supabase
            .from('facilities')
            .select('id, name, is_active, price_per_slot, max_capacity')
            .order('name');
          if (error) throw error;
          
          if (!data || data.length === 0) {
            Alert.alert('Manage Facilities', 'No facilities found. Run the seed SQL to add facilities (Gym, Pool, Hall, etc.).');
            return;
          }
          
          const list = data.map((f: any) =>
            `${f.is_active ? '🟢' : '🔴'} ${f.name} — ${f.price_per_slot > 0 ? `₹${f.price_per_slot}/slot` : 'Free'} (Max: ${f.max_capacity || 'N/A'})`
          ).join('\n');
          
          showInfo('Manage Facilities', `📋 Current Facilities\n\n${list}\n\n🟢 = Active  🔴 = Inactive\n\nFacility CRUD management will be available in a future update.`);
        } catch (e: any) {
          Alert.alert('Error', e.message);
        }
      },
    },
    {
      icon: 'people-outline',
      label: 'Manage Providers',
      subtitle: 'View registered service providers',
      action: async () => {
        try {
          const { data, error } = await supabase
            .from('service_providers')
            .select('*, profiles:user_id(name, phone)')
            .order('service_type');
          if (error) throw error;
          
          if (!data || data.length === 0) {
            showInfo('Manage Providers', '👷 No service providers registered yet.\n\nProviders will appear here when users sign up as "Service Provider" and complete their profile.');
            return;
          }
          
          const list = data.map((p: any) =>
            `🔧 ${p.profiles?.name || 'Unknown'}\n   Type: ${p.service_type} | Rating: ${p.avg_rating?.toFixed(1) || '0.0'} ⭐ | ${p.is_available ? 'Available' : 'Busy'}`
          ).join('\n\n');
          
          showInfo('Manage Providers', `👷 Registered Providers\n\n${list}`);
        } catch (e: any) {
          Alert.alert('Error', e.message);
        }
      },
    },
  ];

  const SUPPORT_ITEMS = [
    {
      icon: 'help-circle-outline',
      label: 'Help Center',
      subtitle: 'FAQs and support',
      action: () => showInfo('Help Center', '❓ Frequently Asked Questions\n\nQ: How do I assign a complaint to a provider?\nA: Go to Complaints → tap a complaint → Assign Provider.\n\nQ: How do residents book facilities?\nA: Residents go to Facilities → pick a facility → select a slot → confirm.\n\nQ: How does AI categorization work?\nA: Complaints are automatically classified by category (plumbing, electrical, etc.) and priority using AI.\n\nQ: How do tenant complaints work?\nA: Tenant complaints require flat owner approval before reaching admin.\n\n📧 Support: support@urbancommunity.app\n📞 Phone: +91-9322462776'),
    },
    {
      icon: 'document-text-outline',
      label: 'Terms & Conditions',
      subtitle: 'Usage policies',
      action: () => showInfo('Terms & Conditions', '📄 Terms of Service\nLast Updated: June 2026 | Version 1.0.0\n\n1. ACCEPTANCE\nBy using Urban Community Hub, you agree to these terms.\n\n2. USER ACCOUNTS\n• Provide accurate registration information\n• You are responsible for account security\n• One account per person\n\n3. ACCEPTABLE USE\n• Use the platform for legitimate society management\n• Do not submit false complaints\n• Respect other residents\' privacy\n• Do not misuse payment systems\n\n4. COMPLAINTS\n• Complaints must be genuine and descriptive\n• AI categorization is advisory, admin makes final decisions\n• Tenant complaints require owner approval\n\n5. PAYMENTS\n• All payments are processed securely\n• Refunds are subject to admin approval\n\n6. PRIVACY\n• We collect minimal personal data\n• Data is stored securely with Supabase\n• We do not share data with third parties\n\n7. MODIFICATIONS\nWe reserve the right to modify these terms at any time.'),
    },
    {
      icon: 'information-circle-outline',
      label: 'About',
      subtitle: 'App info and credits',
      action: () => showInfo('About Urban Community Hub', '🏗️ Urban Community Hub\nVersion 1.0.0\n\n📱 A smart residential society management application designed to digitize and automate everyday community operations.\n\n🔧 Tech Stack:\n• React Native + Expo\n• Supabase (PostgreSQL + Auth)\n• AI-powered complaint classification\n• Edge Functions for OTP\n\n✨ Features:\n• Role-based access (Admin, Resident, Provider)\n• AI complaint categorization & prioritization\n• Facility booking system\n• Payment tracking\n• Owner-tenant approval workflow\n• Push notifications\n\n👨‍💻 Developed as a capstone project\n\n© 2026 Urban Community Hub. All rights reserved.'),
    },
  ];

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.headerTitle}>Settings</Text>

        {/* Profile Card */}
        <View style={styles.profileCard}>
          <LinearGradient colors={[Colors.gradientStart, Colors.gradientEnd]} style={styles.avatar}>
            <Ionicons name="shield" size={24} color="#fff" />
          </LinearGradient>
          <Text style={styles.profileName}>{profile?.name}</Text>
          <Text style={styles.profileRole}>Administrator</Text>
          <Text style={styles.profilePhone}>{profile?.phone || 'No phone'}</Text>
        </View>

        {/* General */}
        <Text style={styles.sectionLabel}>General</Text>
        <View style={styles.settingsGroup}>
          {GENERAL_ITEMS.map((item, i) => (
            <TouchableOpacity key={i} style={styles.settingsItem} onPress={item.action} activeOpacity={0.6}>
              <View style={[styles.iconWrap, { backgroundColor: `${Colors.primary}15` }]}>
                <Ionicons name={item.icon as any} size={20} color={Colors.primary} />
              </View>
              <View style={styles.itemContent}>
                <Text style={styles.settingsLabel}>{item.label}</Text>
                <Text style={styles.settingsSubtitle}>{item.subtitle}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.outline} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Society */}
        <Text style={styles.sectionLabel}>Society</Text>
        <View style={styles.settingsGroup}>
          {SOCIETY_ITEMS.map((item, i) => (
            <TouchableOpacity key={i} style={styles.settingsItem} onPress={item.action} activeOpacity={0.6}>
              <View style={[styles.iconWrap, { backgroundColor: `${Colors.accentTeal}15` }]}>
                <Ionicons name={item.icon as any} size={20} color={Colors.accentTeal} />
              </View>
              <View style={styles.itemContent}>
                <Text style={styles.settingsLabel}>{item.label}</Text>
                <Text style={styles.settingsSubtitle}>{item.subtitle}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.outline} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Support */}
        <Text style={styles.sectionLabel}>Support</Text>
        <View style={styles.settingsGroup}>
          {SUPPORT_ITEMS.map((item, i) => (
            <TouchableOpacity key={i} style={styles.settingsItem} onPress={item.action} activeOpacity={0.6}>
              <View style={[styles.iconWrap, { backgroundColor: `${Colors.accentAmber}15` }]}>
                <Ionicons name={item.icon as any} size={20} color={Colors.accentAmber} />
              </View>
              <View style={styles.itemContent}>
                <Text style={styles.settingsLabel}>{item.label}</Text>
                <Text style={styles.settingsSubtitle}>{item.subtitle}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.outline} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Switch to Resident View */}
        <TouchableOpacity
          style={styles.switchBtn}
          onPress={() => router.push('/(resident)')}
          activeOpacity={0.7}
        >
          <Ionicons name="home-outline" size={20} color={Colors.primary} />
          <Text style={styles.switchText}>Switch to Resident View</Text>
        </TouchableOpacity>

        {/* Sign Out */}
        <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
          <Ionicons name="log-out-outline" size={20} color={Colors.error} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>

        <Text style={styles.version}>Urban Community Hub v1.0.0</Text>
      </ScrollView>

      {/* Info Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{modalTitle}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close-circle" size={28} color={Colors.outline} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <Text style={styles.modalText}>{modalContent}</Text>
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
  avatar: { width: 64, height: 64, borderRadius: 32, justifyContent: 'center', alignItems: 'center', marginBottom: Spacing.md },
  profileName: { fontSize: FontSize.xl, fontWeight: '700', color: Colors.onSurface },
  profileRole: { fontSize: FontSize.md, color: Colors.onSurfaceVariant, marginTop: 2 },
  profilePhone: { fontSize: FontSize.sm, color: Colors.outline, marginTop: 4 },
  sectionLabel: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: Spacing.sm, marginTop: Spacing.md },
  settingsGroup: { backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.xl, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)', marginBottom: Spacing.sm },
  settingsItem: { flexDirection: 'row', alignItems: 'center', padding: Spacing.md, gap: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(70, 69, 85, 0.1)' },
  iconWrap: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  itemContent: { flex: 1 },
  settingsLabel: { fontSize: FontSize.md, color: Colors.onSurface, fontWeight: '500' },
  settingsSubtitle: { fontSize: FontSize.xs, color: Colors.outline, marginTop: 1 },
  switchBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: Spacing.md, backgroundColor: `${Colors.primary}10`, borderRadius: BorderRadius.xl, marginTop: Spacing.lg },
  switchText: { fontSize: FontSize.md, color: Colors.primary, fontWeight: '600' },
  signOutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: Spacing.md, backgroundColor: `${Colors.error}10`, borderRadius: BorderRadius.xl, marginTop: Spacing.sm },
  signOutText: { fontSize: FontSize.md, color: Colors.error, fontWeight: '600' },
  version: { textAlign: 'center', fontSize: FontSize.xs, color: Colors.outline, marginTop: Spacing.lg },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: Spacing.lg },
  modalContent: { backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.xl, width: '100%', maxHeight: '80%', borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.2)' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.lg, borderBottomWidth: 1, borderBottomColor: 'rgba(70, 69, 85, 0.15)' },
  modalTitle: { fontSize: FontSize.lg, fontWeight: '700', color: Colors.onSurface, flex: 1 },
  modalBody: { padding: Spacing.lg },
  modalText: { fontSize: FontSize.md, color: Colors.onSurfaceVariant, lineHeight: 22 },
});
