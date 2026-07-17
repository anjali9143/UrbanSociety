import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../lib/supabase';
import { Colors, Spacing, BorderRadius, FontSize } from '../../utils/constants';

interface Notice {
  id: string;
  title: string;
  body: string;
  priority: string;
  created_at: string;
}

interface ServiceProvider {
  id: string;
  service_type: string;
  description: string | null;
  avg_rating: number;
  is_available: boolean;
  profiles: { name: string; phone: string | null };
}

const SERVICE_ICONS: Record<string, string> = {
  plumber: 'water',
  electrician: 'flash',
  maid: 'sparkles',
  carpenter: 'hammer',
  painter: 'color-palette',
  cleaner: 'leaf',
};

export default function MoreScreen() {
  const router = useRouter();
  const { profile, signOut } = useAuthStore();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [activeSection, setActiveSection] = useState<'notices' | 'services' | 'profile'>('notices');

  const fetchData = useCallback(async () => {
    try {
      const [noticesRes, providersRes] = await Promise.all([
        supabase
          .from('notices')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(20),
        supabase
          .from('service_providers')
          .select('*, profiles:user_id(name, phone)')
          .eq('is_available', true),
      ]);

      if (noticesRes.data) setNotices(noticesRes.data as Notice[]);
      if (providersRes.data) setProviders(providersRes.data as ServiceProvider[]);
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [fetchData]);

  const getTimeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: async () => {
        await signOut();
        router.replace('/(auth)/login');
      }},
    ]);
  };

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Ionicons
        key={i}
        name={i < Math.round(rating) ? 'star' : 'star-outline'}
        size={12}
        color={i < Math.round(rating) ? Colors.accentAmber : Colors.outline}
      />
    ));
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primaryContainer}
            colors={[Colors.primaryContainer]}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>More</Text>
        </View>

        {/* Section Tabs */}
        <View style={styles.sectionTabs}>
          {(['notices', 'services', 'profile'] as const).map((section) => (
            <TouchableOpacity
              key={section}
              style={[styles.sectionTab, activeSection === section && styles.sectionTabActive]}
              onPress={() => setActiveSection(section)}
            >
              <Ionicons
                name={
                  section === 'notices'
                    ? 'megaphone-outline'
                    : section === 'services'
                    ? 'construct-outline'
                    : 'person-outline'
                }
                size={16}
                color={activeSection === section ? Colors.onPrimary : Colors.onSurfaceVariant}
              />
              <Text
                style={[
                  styles.sectionTabText,
                  activeSection === section && styles.sectionTabTextActive,
                ]}
              >
                {section.charAt(0).toUpperCase() + section.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Notices Section */}
        {activeSection === 'notices' && (
          <View>
            {notices.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="newspaper-outline" size={48} color={Colors.outline} />
                <Text style={styles.emptyTitle}>No notices yet</Text>
              </View>
            ) : (
              notices.map((notice) => (
                <View key={notice.id} style={styles.noticeCard}>
                  <View style={styles.noticeHeader}>
                    {notice.priority === 'urgent' && (
                      <View style={styles.urgentBadge}>
                        <Ionicons name="alert-circle" size={12} color={Colors.accentCoral} />
                        <Text style={styles.urgentText}>URGENT</Text>
                      </View>
                    )}
                    <Text style={styles.noticeTime}>{getTimeAgo(notice.created_at)}</Text>
                  </View>
                  <Text style={styles.noticeTitle}>{notice.title}</Text>
                  <Text style={styles.noticeBody}>{notice.body}</Text>
                </View>
              ))
            )}
          </View>
        )}

        {/* Services Section */}
        {activeSection === 'services' && (
          <View>
            {providers.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="construct-outline" size={48} color={Colors.outline} />
                <Text style={styles.emptyTitle}>No service providers</Text>
                <Text style={styles.emptySubtext}>Providers will be listed here</Text>
              </View>
            ) : (
              providers.map((provider) => (
                <View key={provider.id} style={styles.providerCard}>
                  <View style={[styles.providerIcon, { backgroundColor: `${Colors.accentTeal}20` }]}>
                    <Ionicons
                      name={(SERVICE_ICONS[provider.service_type] || 'person') as any}
                      size={24}
                      color={Colors.accentTeal}
                    />
                  </View>
                  <View style={styles.providerInfo}>
                    <Text style={styles.providerName}>{provider.profiles?.name}</Text>
                    <Text style={styles.providerType}>
                      {provider.service_type.charAt(0).toUpperCase() + provider.service_type.slice(1)}
                    </Text>
                    <View style={styles.ratingRow}>
                      {renderStars(provider.avg_rating)}
                      <Text style={styles.ratingText}>({provider.avg_rating.toFixed(1)})</Text>
                    </View>
                  </View>
                  <TouchableOpacity style={styles.callBtn}>
                    <Ionicons name="call" size={18} color={Colors.accentGreen} />
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>
        )}

        {/* Profile Section */}
        {activeSection === 'profile' && (
          <View>
            {/* Profile Card */}
            <View style={styles.profileCard}>
              <LinearGradient
                colors={[Colors.gradientStart, Colors.gradientEnd]}
                style={styles.profileAvatar}
              >
                <Text style={styles.profileAvatarText}>
                  {(profile?.name || 'U').charAt(0).toUpperCase()}
                </Text>
              </LinearGradient>
              <Text style={styles.profileName}>{profile?.name}</Text>
              <Text style={styles.profileRole}>
                {profile?.role === 'resident'
                  ? `${profile.account_type?.charAt(0).toUpperCase()}${profile.account_type?.slice(1) || ''} • Flat ${profile.flat_number || 'N/A'}`
                  : profile?.role}
              </Text>
            </View>

            {/* Settings Items */}
            <View style={styles.settingsGroup}>
              {[
                { icon: 'notifications-outline', label: 'Notifications', action: () => {
                  Alert.alert('Notifications', 'Push notifications are enabled. You will receive alerts for:\n\n• New notices from admin\n• Complaint status updates\n• Payment confirmations\n• Booking reminders', [{ text: 'OK' }]);
                }},
                { icon: 'help-circle-outline', label: 'Help & Support', action: () => {
                  Alert.alert('Help & Support', 'For assistance, contact:\n\n📧 support@urbancommunity.app\n📞 +91-9322462776\n\n• Report bugs via the Complaints tab\n• FAQs available at urbancommunity.app/help', [{ text: 'OK' }]);
                }},
                { icon: 'document-text-outline', label: 'Terms & Conditions', action: () => {
                  Alert.alert('Terms & Conditions', 'By using Urban Community Hub, you agree to:\n\n1. Provide accurate registration info\n2. Use the platform for legitimate society management\n3. Not misuse complaint or payment systems\n4. Respect other residents\' privacy\n\nLast updated: May 2026\nVersion 1.0.0', [{ text: 'I Agree' }]);
                }},
              ].map((item, i) => (
                <TouchableOpacity key={i} style={styles.settingsItem} onPress={item.action}>
                  <Ionicons name={item.icon as any} size={20} color={Colors.onSurfaceVariant} />
                  <Text style={styles.settingsLabel}>{item.label}</Text>
                  <Ionicons name="chevron-forward" size={18} color={Colors.outline} />
                </TouchableOpacity>
              ))}
            </View>

            {/* Sign Out */}
            <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
              <Ionicons name="log-out-outline" size={20} color={Colors.error} />
              <Text style={styles.signOutText}>Sign Out</Text>
            </TouchableOpacity>

            <Text style={styles.version}>Urban Community Hub v1.0.0</Text>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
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
    paddingBottom: 100,
  },
  header: {
    marginBottom: Spacing.lg,
  },
  headerTitle: {
    fontSize: FontSize.xxl,
    fontWeight: '700',
    color: Colors.onSurface,
  },
  sectionTabs: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: BorderRadius.lg,
    padding: 4,
    marginBottom: Spacing.xl,
  },
  sectionTab: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: BorderRadius.md,
    gap: 6,
  },
  sectionTabActive: {
    backgroundColor: Colors.primaryContainer,
  },
  sectionTabText: {
    fontSize: FontSize.sm,
    color: Colors.onSurfaceVariant,
    fontWeight: '500',
  },
  sectionTabTextActive: {
    color: Colors.onPrimary,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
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
  noticeCard: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(70, 69, 85, 0.15)',
  },
  noticeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  urgentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: `${Colors.accentCoral}20`,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  urgentText: {
    fontSize: FontSize.xs,
    color: Colors.accentCoral,
    fontWeight: '700',
  },
  noticeTime: {
    fontSize: FontSize.xs,
    color: Colors.outline,
  },
  noticeTitle: {
    fontSize: FontSize.lg,
    fontWeight: '600',
    color: Colors.onSurface,
    marginBottom: 4,
  },
  noticeBody: {
    fontSize: FontSize.md,
    color: Colors.onSurfaceVariant,
    lineHeight: 20,
  },
  providerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(70, 69, 85, 0.15)',
  },
  providerIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  providerInfo: {
    flex: 1,
  },
  providerName: {
    fontSize: FontSize.md,
    fontWeight: '600',
    color: Colors.onSurface,
  },
  providerType: {
    fontSize: FontSize.sm,
    color: Colors.onSurfaceVariant,
    marginTop: 1,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 4,
  },
  ratingText: {
    fontSize: FontSize.xs,
    color: Colors.outline,
    marginLeft: 4,
  },
  callBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: `${Colors.accentGreen}15`,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileCard: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  profileAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  profileAvatarText: {
    fontSize: FontSize.xxl,
    fontWeight: '700',
    color: '#fff',
  },
  profileName: {
    fontSize: FontSize.xl,
    fontWeight: '700',
    color: Colors.onSurface,
  },
  profileRole: {
    fontSize: FontSize.md,
    color: Colors.onSurfaceVariant,
    marginTop: 4,
  },
  settingsGroup: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(70, 69, 85, 0.15)',
    marginBottom: Spacing.lg,
  },
  settingsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    gap: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(70, 69, 85, 0.1)',
  },
  settingsLabel: {
    flex: 1,
    fontSize: FontSize.md,
    color: Colors.onSurface,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: Spacing.md,
    backgroundColor: `${Colors.error}10`,
    borderRadius: BorderRadius.xl,
  },
  signOutText: {
    fontSize: FontSize.md,
    color: Colors.error,
    fontWeight: '600',
  },
  version: {
    textAlign: 'center',
    fontSize: FontSize.xs,
    color: Colors.outline,
    marginTop: Spacing.lg,
  },
});
