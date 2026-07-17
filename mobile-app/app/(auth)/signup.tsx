import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import {
  Colors,
  Spacing,
  BorderRadius,
  FontSize,
  UserRole,
  AccountType,
  ROLE_LABELS,
} from '../../utils/constants';

const ROLES: { key: UserRole; icon: string; desc: string }[] = [
  { key: 'resident', icon: 'people', desc: 'Society member (owner/tenant)' },
  { key: 'provider', icon: 'construct', desc: 'Plumber, electrician, etc.' },
];

const ACCOUNT_TYPES: { key: AccountType; icon: string; desc: string }[] = [
  { key: 'owner', icon: 'key', desc: 'You own the flat' },
  { key: 'tenant', icon: 'home', desc: 'You are renting' },
];

export default function SignupScreen() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1); // 1=role, 2=account type (if resident), 3=details
  const [role, setRole] = useState<UserRole | null>(null);
  const [accountType, setAccountType] = useState<AccountType | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [flatNumber, setFlatNumber] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleRoleSelect = (selectedRole: UserRole) => {
    setRole(selectedRole);
    if (selectedRole === 'resident') {
      setStep(2);
    } else {
      setAccountType(null);
      setStep(3);
    }
  };

  const handleAccountTypeSelect = (type: AccountType) => {
    setAccountType(type);
    setStep(3);
  };

  const handleSignup = async () => {
    if (!name || !email || !password || !phone) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    if (phone.length < 10) {
      Alert.alert('Error', 'Please enter a valid 10-digit phone number');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    try {
      // 1. Create auth user
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            name,
            role,
            account_type: accountType,
          },
        },
      });

      if (authError) throw authError;

      if (!authData.user) {
        Alert.alert('Error', 'Signup failed. Please try again.');
        return;
      }

      // 2. Auto-link tenant to owner by flat number
      let linkedOwnerId: string | null = null;
      if (accountType === 'tenant' && flatNumber) {
        const { data: ownerProfile } = await supabase
          .from('profiles')
          .select('id')
          .eq('flat_number', flatNumber.trim().toUpperCase())
          .eq('account_type', 'owner')
          .maybeSingle();

        if (ownerProfile) {
          linkedOwnerId = ownerProfile.id;
        }
      }

      // 3. Create profile
      const { error: profileError } = await supabase.from('profiles').insert({
        id: authData.user.id,
        name,
        phone: phone ? `+91${phone}` : null,
        role: role!,
        account_type: accountType,
        flat_number: flatNumber ? flatNumber.trim().toUpperCase() : null,
        linked_owner_id: linkedOwnerId,
      });

      if (profileError) throw profileError;

      const successMsg = linkedOwnerId
        ? 'Your account has been created and linked to your flat owner. Please sign in to continue.'
        : 'Your account has been created successfully. Please sign in to continue.';

      Alert.alert(
        'Account Created! 🎉',
        successMsg,
        [{ text: 'Sign In', onPress: () => router.replace('/(auth)/login') }]
      );
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  const renderStepIndicator = () => {
    const totalSteps = role === 'resident' ? 3 : 2;
    const currentStep = role === 'resident' ? step : step === 1 ? 1 : 2;

    return (
      <View style={styles.stepIndicator}>
        {Array.from({ length: totalSteps }, (_, i) => (
          <View key={i} style={styles.stepRow}>
            <View
              style={[
                styles.stepDot,
                i + 1 <= currentStep && styles.stepDotActive,
              ]}
            />
            {i < totalSteps - 1 && (
              <View
                style={[
                  styles.stepLine,
                  i + 1 < currentStep && styles.stepLineActive,
                ]}
              />
            )}
          </View>
        ))}
      </View>
    );
  };

  const renderRoleSelection = () => (
    <View style={styles.selectionContainer}>
      <Text style={styles.stepTitle}>Select Your Role</Text>
      <Text style={styles.stepSubtitle}>Choose how you'll use Urban Community Hub</Text>

      {ROLES.map((r) => (
        <TouchableOpacity
          key={r.key}
          style={[styles.roleCard, role === r.key && styles.roleCardActive]}
          onPress={() => handleRoleSelect(r.key)}
          activeOpacity={0.7}
        >
          <View style={[styles.roleIcon, role === r.key && styles.roleIconActive]}>
            <Ionicons
              name={r.icon as any}
              size={24}
              color={role === r.key ? Colors.onPrimary : Colors.primary}
            />
          </View>
          <View style={styles.roleInfo}>
            <Text style={[styles.roleName, role === r.key && styles.roleNameActive]}>
              {ROLE_LABELS[r.key]}
            </Text>
            <Text style={styles.roleDesc}>{r.desc}</Text>
          </View>
          <Ionicons
            name={role === r.key ? 'checkmark-circle' : 'chevron-forward'}
            size={22}
            color={role === r.key ? Colors.primaryContainer : Colors.outline}
          />
        </TouchableOpacity>
      ))}
    </View>
  );

  const renderAccountTypeSelection = () => (
    <View style={styles.selectionContainer}>
      <Text style={styles.stepTitle}>Account Type</Text>
      <Text style={styles.stepSubtitle}>Are you an owner or tenant?</Text>

      {ACCOUNT_TYPES.map((t) => (
        <TouchableOpacity
          key={t.key}
          style={[styles.roleCard, accountType === t.key && styles.roleCardActive]}
          onPress={() => handleAccountTypeSelect(t.key)}
          activeOpacity={0.7}
        >
          <View style={[styles.roleIcon, accountType === t.key && styles.roleIconActive]}>
            <Ionicons
              name={t.icon as any}
              size={24}
              color={accountType === t.key ? Colors.onPrimary : Colors.primary}
            />
          </View>
          <View style={styles.roleInfo}>
            <Text style={[styles.roleName, accountType === t.key && styles.roleNameActive]}>
              {t.key.charAt(0).toUpperCase() + t.key.slice(1)}
            </Text>
            <Text style={styles.roleDesc}>{t.desc}</Text>
          </View>
          <Ionicons
            name={accountType === t.key ? 'checkmark-circle' : 'chevron-forward'}
            size={22}
            color={accountType === t.key ? Colors.primaryContainer : Colors.outline}
          />
        </TouchableOpacity>
      ))}

      <TouchableOpacity
        style={styles.backButton}
        onPress={() => { setStep(1); setRole(null); }}
      >
        <Ionicons name="arrow-back" size={18} color={Colors.primary} />
        <Text style={styles.backText}>Change role</Text>
      </TouchableOpacity>
    </View>
  );

  const renderDetailsForm = () => (
    <View style={styles.selectionContainer}>
      <Text style={styles.stepTitle}>Your Details</Text>
      <Text style={styles.stepSubtitle}>
        Signing up as {ROLE_LABELS[role!]}
        {accountType ? ` (${accountType})` : ''}
      </Text>

      {/* Name */}
      <Text style={styles.label}>Full Name *</Text>
      <View style={styles.inputContainer}>
        <Ionicons name="person-outline" size={18} color={Colors.outline} />
        <TextInput
          style={styles.input}
          placeholder="Enter your full name"
          placeholderTextColor={Colors.outline}
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
        />
      </View>

      {/* Email */}
      <Text style={styles.label}>Email *</Text>
      <View style={styles.inputContainer}>
        <Ionicons name="mail-outline" size={18} color={Colors.outline} />
        <TextInput
          style={styles.input}
          placeholder="Enter your email"
          placeholderTextColor={Colors.outline}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
      </View>

      {/* Password */}
      <Text style={styles.label}>Password *</Text>
      <View style={styles.inputContainer}>
        <Ionicons name="lock-closed-outline" size={18} color={Colors.outline} />
        <TextInput
          style={styles.input}
          placeholder="Min 6 characters"
          placeholderTextColor={Colors.outline}
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
        />
        <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
          <Ionicons
            name={showPassword ? 'eye-outline' : 'eye-off-outline'}
            size={18}
            color={Colors.outline}
          />
        </TouchableOpacity>
      </View>

      {/* Phone (required) */}
      <Text style={styles.label}>Phone Number *</Text>
      <View style={styles.phoneInputContainer}>
        <View style={styles.countryCode}>
          <Text style={styles.countryCodeText}>+91</Text>
        </View>
        <View style={styles.phoneDivider} />
        <TextInput
          style={styles.phoneInput}
          placeholder="Enter your phone number"
          placeholderTextColor={Colors.outline}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          maxLength={10}
        />
      </View>

      {/* Flat Number (for residents) */}
      {role === 'resident' && (
        <>
          <Text style={styles.label}>Flat / Unit Number</Text>
          <View style={styles.inputContainer}>
            <Ionicons name="business-outline" size={18} color={Colors.outline} />
            <TextInput
              style={styles.input}
              placeholder="e.g. A-101, B-202"
              placeholderTextColor={Colors.outline}
              value={flatNumber}
              onChangeText={setFlatNumber}
              autoCapitalize="characters"
            />
          </View>
        </>
      )}

      {/* Sign Up Button */}
      <TouchableOpacity
        onPress={handleSignup}
        disabled={loading}
        activeOpacity={0.8}
        style={{ marginTop: Spacing.md }}
      >
        <LinearGradient
          colors={[Colors.gradientStart, Colors.gradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.signUpButton}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.signUpButtonText}>Create Account</Text>
          )}
        </LinearGradient>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.backButton}
        onPress={() => {
          if (role === 'resident') {
            setStep(2);
          } else {
            setStep(1);
            setRole(null);
          }
        }}
      >
        <Ionicons name="arrow-back" size={18} color={Colors.primary} />
        <Text style={styles.backText}>Go back</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Purple gradient glow */}
        <View style={styles.glowContainer}>
          <View style={styles.glow} />
        </View>

        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerBack}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={22} color={Colors.onSurface} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Create Account</Text>
          <View style={{ width: 40 }} />
        </View>

        {renderStepIndicator()}

        {/* Step Content */}
        <View style={styles.formCard}>
          {step === 1 && renderRoleSelection()}
          {step === 2 && renderAccountTypeSelection()}
          {step === 3 && renderDetailsForm()}
        </View>

        {/* Login Link */}
        <View style={styles.loginContainer}>
          <Text style={styles.loginText}>Already have an account? </Text>
          <TouchableOpacity onPress={() => router.replace('/(auth)/login')}>
            <Text style={styles.loginLink}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: 50,
    paddingBottom: 40,
  },
  glowContainer: {
    position: 'absolute',
    top: -100,
    left: -100,
    width: 300,
    height: 300,
  },
  glow: {
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: Colors.gradientEnd,
    opacity: 0.06,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  headerBack: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceContainer,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: FontSize.xl,
    fontWeight: '700',
    color: Colors.onSurface,
  },
  stepIndicator: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.surfaceContainerHighest,
  },
  stepDotActive: {
    backgroundColor: Colors.primaryContainer,
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  stepLine: {
    width: 40,
    height: 2,
    backgroundColor: Colors.surfaceContainerHighest,
    marginHorizontal: 4,
  },
  stepLineActive: {
    backgroundColor: Colors.primaryContainer,
  },
  formCard: {
    backgroundColor: 'rgba(31, 30, 42, 0.8)',
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(70, 69, 85, 0.15)',
  },
  selectionContainer: {
    gap: Spacing.sm,
  },
  stepTitle: {
    fontSize: FontSize.xl,
    fontWeight: '700',
    color: Colors.onSurface,
    marginBottom: 2,
  },
  stepSubtitle: {
    fontSize: FontSize.md,
    color: Colors.onSurfaceVariant,
    marginBottom: Spacing.md,
  },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    marginBottom: Spacing.sm,
  },
  roleCardActive: {
    borderColor: Colors.primaryContainer,
    backgroundColor: 'rgba(135, 129, 255, 0.1)',
  },
  roleIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(135, 129, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  roleIconActive: {
    backgroundColor: Colors.primaryContainer,
  },
  roleInfo: {
    flex: 1,
  },
  roleName: {
    fontSize: FontSize.lg,
    fontWeight: '600',
    color: Colors.onSurface,
  },
  roleNameActive: {
    color: Colors.primary,
  },
  roleDesc: {
    fontSize: FontSize.sm,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  label: {
    fontSize: FontSize.sm,
    color: Colors.onSurfaceVariant,
    marginBottom: Spacing.sm,
    fontWeight: '500',
    marginTop: Spacing.sm,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    paddingHorizontal: Spacing.md,
    gap: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    color: Colors.onSurface,
    fontSize: FontSize.md,
  },
  phoneInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    overflow: 'hidden',
  },
  countryCode: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
  },
  countryCodeText: {
    color: Colors.onSurface,
    fontSize: FontSize.lg,
    fontWeight: '600',
  },
  phoneDivider: {
    width: 1,
    height: 24,
    backgroundColor: Colors.outlineVariant,
  },
  phoneInput: {
    flex: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
    color: Colors.onSurface,
    fontSize: FontSize.lg,
  },
  signUpButton: {
    borderRadius: BorderRadius.lg,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signUpButtonText: {
    color: '#ffffff',
    fontSize: FontSize.lg,
    fontWeight: '700',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  backText: {
    color: Colors.primary,
    fontSize: FontSize.md,
    fontWeight: '500',
  },
  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: Spacing.xl,
  },
  loginText: {
    color: Colors.onSurfaceVariant,
    fontSize: FontSize.md,
  },
  loginLink: {
    color: Colors.primary,
    fontSize: FontSize.md,
    fontWeight: '600',
  },
});
