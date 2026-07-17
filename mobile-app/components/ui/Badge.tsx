import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { Colors, BorderRadius, FontSize, Spacing } from '../../utils/constants';

interface BadgeProps {
  label: string;
  color?: string;
  backgroundColor?: string;
  size?: 'sm' | 'md';
  style?: ViewStyle;
  icon?: React.ReactNode;
}

export default function Badge({
  label,
  color,
  backgroundColor,
  size = 'sm',
  style,
  icon,
}: BadgeProps) {
  const bgColor = backgroundColor || 'rgba(135, 129, 255, 0.15)';
  const textColor = color || Colors.primary;

  return (
    <View style={[styles.badge, { backgroundColor: bgColor }, size === 'md' && styles.badgeMd, style]}>
      {icon}
      <Text
        style={[
          styles.text,
          { color: textColor },
          size === 'md' && styles.textMd,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
    gap: 4,
    alignSelf: 'flex-start',
  },
  badgeMd: {
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  text: {
    fontSize: FontSize.xs,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  textMd: {
    fontSize: FontSize.sm,
  },
});
