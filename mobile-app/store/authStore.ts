import { create } from 'zustand';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { UserRole, AccountType } from '../utils/constants';

export interface Profile {
  id: string;
  name: string;
  phone: string | null;
  role: UserRole;
  account_type: AccountType | null;
  flat_number: string | null;
  linked_owner_id: string | null;
  permission_level: string;
  fcm_token: string | null;
  avatar_url: string | null;
  created_at: string;
}

interface AuthState {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  isLoading: boolean;
  isInitialized: boolean;

  setSession: (session: Session | null) => void;
  setProfile: (profile: Profile | null) => void;
  setLoading: (loading: boolean) => void;
  setInitialized: (initialized: boolean) => void;
  fetchProfile: () => Promise<void>;
  signOut: () => Promise<void>;
  initialize: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  user: null,
  profile: null,
  isLoading: true,
  isInitialized: false,

  setSession: (session) =>
    set({ session, user: session?.user ?? null }),

  setProfile: (profile) => set({ profile }),
  setLoading: (isLoading) => set({ isLoading }),
  setInitialized: (isInitialized) => set({ isInitialized }),

  fetchProfile: async () => {
    const { user } = get();
    if (!user) return;

    try {
      // 1. Try to find profile by auth user ID (normal case: email login)
      const { data: profileById, error: errById } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (errById) throw errById;

      if (profileById) {
        set({ profile: profileById as Profile });
        return;
      }

      // 2. If no profile by ID, try by phone number (phone OTP login case)
      //    This links phone OTP users to their email signup profile
      const userPhone = user.phone || null;
      if (userPhone) {
        const { data: profileByPhone, error: errByPhone } = await supabase
          .from('profiles')
          .select('*')
          .eq('phone', userPhone)
          .maybeSingle();

        if (errByPhone) throw errByPhone;

        if (profileByPhone) {
          // Found existing profile by phone — use it
          set({ profile: profileByPhone as Profile });
          return;
        }
      }

      // 3. No profile found at all
      set({ profile: null });
    } catch (error) {
      console.error('Error fetching profile:', error);
    }
  },

  signOut: async () => {
    try {
      await supabase.auth.signOut();
      set({ session: null, user: null, profile: null });
    } catch (error) {
      console.error('Error signing out:', error);
    }
  },

  initialize: async () => {
    try {
      set({ isLoading: true });

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Auth timeout')), 10000)
      );

      try {
        const sessionResult = await Promise.race([
          supabase.auth.getSession(),
          timeoutPromise,
        ]) as any;

        const session = sessionResult?.data?.session;

        if (session) {
          set({ session, user: session.user });
          await get().fetchProfile();
        }
      } catch (err) {
        console.warn('Auth init timeout or error, proceeding to login:', err);
      }

      // Listen for auth changes
      supabase.auth.onAuthStateChange(async (_event, session) => {
        set({ session, user: session?.user ?? null });
        if (session?.user) {
          await get().fetchProfile();
        } else {
          set({ profile: null });
        }
      });
    } catch (error) {
      console.error('Error initializing auth:', error);
    } finally {
      set({ isLoading: false, isInitialized: true });
    }
  },
}));
