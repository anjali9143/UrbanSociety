/**
 * Urban Community Hub — Design System Tokens
 * Based on Stitch "Obsidian Metro" design system
 */

export const Colors = {
  // Core backgrounds
  background: '#12121d',
  surface: '#12121d',
  surfaceDim: '#12121d',
  surfaceBright: '#383845',
  surfaceContainer: '#1f1e2a',
  surfaceContainerLow: '#1b1a26',
  surfaceContainerHigh: '#292935',
  surfaceContainerHighest: '#343440',
  surfaceContainerLowest: '#0d0d18',
  surfaceVariant: '#343440',

  // Primary (purple)
  primary: '#c4c0ff',
  primaryContainer: '#8781ff',
  primaryFixed: '#e3dfff',
  primaryFixedDim: '#c4c0ff',
  onPrimary: '#2000a4',
  onPrimaryContainer: '#1b0091',
  inversePrimary: '#4f44e2',

  // Secondary
  secondary: '#d0bcff',
  secondaryContainer: '#571bc1',
  onSecondary: '#3c0091',
  onSecondaryContainer: '#c4abff',

  // Tertiary (warm amber)
  tertiary: '#ffb785',
  tertiaryContainer: '#db761f',
  onTertiary: '#502500',
  onTertiaryContainer: '#461f00',

  // Text
  onBackground: '#e3e0f1',
  onSurface: '#e3e0f1',
  onSurfaceVariant: '#c7c4d8',
  inverseSurface: '#e3e0f1',
  inverseOnSurface: '#302f3b',

  // Utility
  outline: '#918fa1',
  outlineVariant: '#464555',
  surfaceTint: '#c4c0ff',

  // Error
  error: '#ffb4ab',
  errorContainer: '#93000a',
  onError: '#690005',
  onErrorContainer: '#ffdad6',

  // Gradients
  gradientStart: '#6C63FF',
  gradientEnd: '#8B5CF6',

  // Status colors
  statusPending: '#FFB74D',
  statusPendingOwner: '#CE93D8',
  statusInProgress: '#64B5F6',
  statusResolved: '#81C784',
  statusRejected: '#EF5350',
  statusCritical: '#FF1744',

  // Accent colors for Quick Action cards
  accentCoral: '#FF6B6B',
  accentTeal: '#4DD0E1',
  accentGreen: '#66BB6A',
  accentAmber: '#FFB74D',
} as const;

export const Gradients = {
  primary: ['#6C63FF', '#8B5CF6'] as const,
  success: ['#43A047', '#66BB6A'] as const,
  danger: ['#E53935', '#EF5350'] as const,
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const BorderRadius = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  xxl: 24,
  full: 999,
} as const;

export const FontSize = {
  xs: 10,
  sm: 12,
  md: 14,
  lg: 16,
  xl: 20,
  xxl: 24,
  display: 32,
  displayLg: 40,
} as const;

export const FontWeight = {
  regular: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
};

// User roles
export type UserRole = 'resident' | 'admin' | 'provider';
export type AccountType = 'owner' | 'tenant';
export type ComplaintStatus = 'pending' | 'pending_owner' | 'in-progress' | 'resolved' | 'rejected';
export type ComplaintPriority = 'low' | 'medium' | 'high' | 'critical';
export type PaymentStatus = 'pending' | 'completed' | 'failed';
export type BookingStatus = 'pending_admin' | 'confirmed' | 'pending_payment' | 'cancelled' | 'completed';
export type NoticePriority = 'normal' | 'urgent';
export type ServiceType = 'plumber' | 'electrician' | 'maid' | 'carpenter' | 'painter' | 'cleaner';
export type JobStatus = 'offered' | 'accepted' | 'in-progress' | 'completed' | 'rejected';
export type RepairStatus = 'pending-approval' | 'approved' | 'rejected' | 'completed';

export const BOOKING_STATUS_COLORS: Record<BookingStatus, string> = {
  pending_admin: '#FFB74D',     // amber — awaiting admin review
  pending_payment: '#CE93D8',   // purple — awaiting payment
  confirmed: '#66BB6A',         // green — approved / upcoming
  completed: '#42A5F5',         // blue — service delivered
  cancelled: '#EF5350',         // red — rejected / cancelled
};

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  pending_admin: 'Awaiting Approval',
  pending_payment: 'Pending Payment',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  resident: 'Resident',
  admin: 'Admin',
  provider: 'Service Provider',
};

export const STATUS_COLORS: Record<ComplaintStatus, string> = {
  pending: Colors.statusPending,
  pending_owner: Colors.statusPendingOwner,
  'in-progress': Colors.statusInProgress,
  resolved: Colors.statusResolved,
  rejected: Colors.statusRejected,
};

export const PRIORITY_COLORS: Record<ComplaintPriority, string> = {
  low: Colors.accentGreen,
  medium: Colors.accentAmber,
  high: Colors.accentCoral,
  critical: Colors.statusCritical,
};

export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  plumber: 'Plumber',
  electrician: 'Electrician',
  maid: 'Maid',
  carpenter: 'Carpenter',
  painter: 'Painter',
  cleaner: 'Cleaner',
};

// ⚠️ ADMIN ACCESS — Only this phone number can access the Admin Panel
// Replace with the actual admin's phone number (include country code)
export const ADMIN_PHONE = '+919322462776'; // ← PUT YOUR ADMIN'S NUMBER HERE

// Supabase config (replace with your actual values)
export const SUPABASE_URL = 'https://naxixvisnbxsjeffrhwa.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5heGl4dmlzbmJ4c2plZmZyaHdhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzcyMDMyNzQsImV4cCI6MjA5Mjc3OTI3NH0.raSxm5vkrlghuO9Vb-cHp-4Osdq3z5x7qcY0K8IbIiU';
