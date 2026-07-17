import { useEffect } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontSize, ADMIN_PHONE } from '../../utils/constants';
import { View, StyleSheet, Platform, Text, ActivityIndicator } from 'react-native';
import { useAuthStore } from '../../store/authStore';

export default function AdminLayout() {
  const router = useRouter();
  const { session, profile } = useAuthStore();

  // ━━━ ADMIN GUARD ━━━
  // Double-check: even if someone deep-links to /(admin), 
  // kick them out unless their phone matches ADMIN_PHONE
  useEffect(() => {
    const userPhone = session?.user?.phone || profile?.phone || '';
    const isAdminPhone = userPhone === ADMIN_PHONE;

    if (!isAdminPhone || profile?.role !== 'admin') {
      // Not the admin — force back to resident
      router.replace('/(resident)');
    }
  }, [session, profile]);

  // Show loading while checking
  const userPhone = session?.user?.phone || profile?.phone || '';
  if (userPhone !== ADMIN_PHONE) {
    return (
      <View style={styles.guard}>
        <Ionicons name="shield-outline" size={48} color={Colors.error} />
        <Text style={styles.guardTitle}>Access Denied</Text>
        <Text style={styles.guardText}>Admin panel is restricted.</Text>
        <ActivityIndicator color={Colors.primaryContainer} style={{ marginTop: 16 }} />
      </View>
    );
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: Colors.primaryContainer,
        tabBarInactiveTintColor: Colors.outline,
        tabBarLabelStyle: styles.tabLabel,
        tabBarItemStyle: styles.tabItem,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? styles.activeIcon : undefined}>
              <Ionicons name={focused ? 'stats-chart' : 'stats-chart-outline'} size={22} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="complaints"
        options={{
          title: 'Complaints',
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? styles.activeIcon : undefined}>
              <Ionicons name={focused ? 'warning' : 'warning-outline'} size={22} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="users"
        options={{
          title: 'Users',
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? styles.activeIcon : undefined}>
              <Ionicons name={focused ? 'people' : 'people-outline'} size={22} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: 'Bookings',
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? styles.activeIcon : undefined}>
              <Ionicons name={focused ? 'calendar' : 'calendar-outline'} size={22} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="notices"
        options={{
          title: 'Notices',
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? styles.activeIcon : undefined}>
              <Ionicons name={focused ? 'megaphone' : 'megaphone-outline'} size={22} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? styles.activeIcon : undefined}>
              <Ionicons name={focused ? 'settings' : 'settings-outline'} size={22} color={color} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: Colors.surfaceContainer,
    borderTopWidth: 1,
    borderTopColor: 'rgba(70, 69, 85, 0.2)',
    height: Platform.OS === 'ios' ? 88 : 64,
    paddingBottom: Platform.OS === 'ios' ? 24 : 8,
    paddingTop: 8,
    elevation: 0,
  },
  tabLabel: {
    fontSize: FontSize.xs,
    fontWeight: '500',
    marginTop: 2,
  },
  tabItem: {
    gap: 2,
  },
  activeIcon: {
    backgroundColor: 'rgba(135, 129, 255, 0.15)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  guard: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  guardTitle: {
    fontSize: FontSize.xl,
    fontWeight: '700',
    color: Colors.error,
    marginTop: 16,
  },
  guardText: {
    fontSize: FontSize.md,
    color: Colors.onSurfaceVariant,
    marginTop: 8,
  },
});
