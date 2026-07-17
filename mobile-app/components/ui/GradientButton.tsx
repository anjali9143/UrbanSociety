import { TouchableOpacity, Text, StyleSheet, ActivityIndicator, ViewStyle, TextStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, BorderRadius, FontSize, Spacing } from '../../utils/constants';

interface GradientButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'success' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

const GRADIENT_MAP = {
  primary: [Colors.gradientStart, Colors.gradientEnd] as const,
  success: ['#43A047', '#66BB6A'] as const,
  danger: ['#E53935', '#EF5350'] as const,
};

export default function GradientButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
  size = 'md',
  icon,
  style,
  textStyle,
}: GradientButtonProps) {
  const sizeStyles = {
    sm: { paddingVertical: 10, paddingHorizontal: Spacing.md },
    md: { paddingVertical: 14, paddingHorizontal: Spacing.lg },
    lg: { paddingVertical: 18, paddingHorizontal: Spacing.xl },
  };

  const fontSizes = {
    sm: FontSize.sm,
    md: FontSize.md,
    lg: FontSize.lg,
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={loading || disabled}
      activeOpacity={0.8}
    >
      <LinearGradient
        colors={disabled
          ? [Colors.surfaceContainerHighest, Colors.surfaceContainerHighest]
          : [...GRADIENT_MAP[variant]]
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.button, sizeStyles[size], style]}
      >
        {loading ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <>
            {icon}
            <Text
              style={[
                styles.text,
                { fontSize: fontSizes[size] },
                disabled && { color: Colors.outline },
                textStyle,
              ]}
            >
              {title}
            </Text>
          </>
        )}
      </LinearGradient>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  text: {
    color: '#ffffff',
    fontWeight: '700',
  },
});
