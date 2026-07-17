import { useEffect, useRef } from 'react';
import { useRouter } from 'expo-router';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useAuthStore } from '../store/authStore';
import { Colors, ADMIN_PHONE } from '../utils/constants';

/**
 * Index / Splash screen — redirects based on auth state and user role.
 * ADMIN ACCESS is restricted to a single hardcoded phone number.
 */
export default function Index() {
  const router = useRouter();
  const { session, profile, isLoading } = useAuthStore();
  const hasNavigated = useRef(false);

  // Reset navigation flag when user signs out
  useEffect(() => {
    if (!session && !isLoading) {
      hasNavigated.current = false;
    }
  }, [session, isLoading]);

  useEffect(() => {
    if (isLoading || hasNavigated.current) return;

    if (!session) {
      hasNavigated.current = true;
      router.replace('/(auth)/login');
      return;
    }

    if (!profile) {
      const timer = setTimeout(() => {
        if (!hasNavigated.current) {
          hasNavigated.current = true;
          router.replace('/(resident)');
        }
      }, 3000);
      return () => clearTimeout(timer);
    }

    hasNavigated.current = true;

    // ━━━ ADMIN GATE ━━━
    const userPhone = session.user?.phone || profile.phone || '';
    const isAdminPhone = userPhone === ADMIN_PHONE;

    if (isAdminPhone && profile.role === 'admin') {
      router.replace('/(admin)');
    } else if (profile.role === 'provider') {
      router.replace('/(provider)');
    } else {
      router.replace('/(resident)');
    }
  }, [session, profile, isLoading]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={Colors.primaryContainer} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
});
