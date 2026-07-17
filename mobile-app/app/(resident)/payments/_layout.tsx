import { Stack } from 'expo-router';
import { Colors } from '../../../utils/constants';

export default function PaymentsLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.background },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="pay" />
    </Stack>
  );
}
