import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { useAuthStore } from '../../../store/authStore';
import { supabase } from '../../../lib/supabase';
import { Colors, Spacing, BorderRadius, FontSize } from '../../../utils/constants';

export default function PayScreen() {
  const router = useRouter();
  const { amount, type, bookingId } = useLocalSearchParams<{ amount: string; type: string; bookingId?: string }>();
  const { profile } = useAuthStore();
  const [showWebView, setShowWebView] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [orderId, setOrderId] = useState('');

  const handlePayment = async () => {
    if (!profile || !amount) return;

    setLoading(true);
    try {
      // Call Edge Function to create Razorpay order
      const { data, error } = await supabase.functions.invoke('create-payment', {
        body: {
          amount: parseFloat(amount),
          type: type || 'maintenance',
          user_id: profile.id,
        },
      });

      if (error) throw error;

      setOrderId(data.order_id);

      // Build Razorpay checkout HTML
      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
        </head>
        <body style="background: #12121d; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0;">
          <script>
            var options = {
              key: "${data.key}",
              amount: ${data.amount},
              currency: "INR",
              name: "Urban Community Hub",
              description: "${type || 'maintenance'} payment",
              order_id: "${data.order_id}",
              prefill: {
                name: "${profile.name}",
                email: "${profile.phone || ''}",
              },
              theme: { color: "#6C63FF" },
              handler: function(response) {
                window.ReactNativeWebView.postMessage(JSON.stringify({
                  status: 'success',
                  payment_id: response.razorpay_payment_id,
                  order_id: response.razorpay_order_id,
                  signature: response.razorpay_signature,
                }));
              },
              modal: {
                ondismiss: function() {
                  window.ReactNativeWebView.postMessage(JSON.stringify({ status: 'cancelled' }));
                }
              }
            };
            var rzp = new Razorpay(options);
            rzp.open();
          </script>
        </body>
        </html>
      `;

      setCheckoutUrl(html);
      setShowWebView(true);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to initiate payment');
    } finally {
      setLoading(false);
    }
  };

  const handleWebViewMessage = async (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);

      if (data.status === 'success') {
        // Verify payment via Edge Function
        await supabase.functions.invoke('verify-payment', {
          body: {
            payment_id: data.payment_id,
            order_id: data.order_id,
            signature: data.signature,
          },
        });

        // If this is a booking payment, update booking status to confirmed
        if (bookingId) {
          await supabase
            .from('bookings')
            .update({ status: 'confirmed' })
            .eq('id', bookingId);
        }

        setShowWebView(false);
        Alert.alert(
          'Payment Successful! ✅',
          bookingId
            ? 'Your payment is confirmed and your booking is now active!'
            : 'Your payment has been processed.',
          [{ text: 'OK', onPress: () => router.back() }]
        );
      } else if (data.status === 'cancelled') {
        setShowWebView(false);
      }
    } catch (error: any) {
      Alert.alert('Error', 'Payment verification failed');
      setShowWebView(false);
    }
  };

  if (showWebView) {
    return (
      <View style={styles.container}>
        <View style={styles.webViewHeader}>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={() => {
              Alert.alert('Cancel Payment?', 'Are you sure you want to cancel?', [
                { text: 'No' },
                { text: 'Yes', onPress: () => setShowWebView(false) },
              ]);
            }}
          >
            <Ionicons name="close" size={22} color={Colors.onSurface} />
          </TouchableOpacity>
          <Text style={styles.webViewTitle}>Razorpay Checkout</Text>
          <View style={{ width: 40 }} />
        </View>
        <WebView
          source={{ html: checkoutUrl }}
          onMessage={handleWebViewMessage}
          style={{ flex: 1, backgroundColor: Colors.background }}
          javaScriptEnabled
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={22} color={Colors.onSurface} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Make Payment</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Amount Card */}
        <View style={styles.amountCard}>
          <Text style={styles.amountLabel}>Amount to Pay</Text>
          <Text style={styles.amountValue}>
            ₹{parseFloat(amount || '0').toLocaleString('en-IN')}
          </Text>
          <Text style={styles.amountType}>
            {(type || 'maintenance').charAt(0).toUpperCase() + (type || 'maintenance').slice(1)} Payment
          </Text>
        </View>

        {/* Payment Options Info */}
        <Text style={styles.sectionLabel}>Available Payment Options</Text>
        <View style={styles.optionsCard}>
          {[
            { icon: 'phone-portrait-outline', label: 'UPI (GPay, PhonePe, Paytm)', color: Colors.accentGreen },
            { icon: 'card-outline', label: 'Debit / Credit Card', color: Colors.accentTeal },
            { icon: 'business-outline', label: 'Net Banking', color: Colors.accentAmber },
            { icon: 'wallet-outline', label: 'Wallets & Pay Later', color: '#AB47BC' },
          ].map((opt, i) => (
            <View key={i} style={styles.optionRow}>
              <Ionicons name={opt.icon as any} size={18} color={opt.color} />
              <Text style={styles.optionText}>{opt.label}</Text>
            </View>
          ))}
        </View>

        {/* Info Note */}
        <View style={styles.infoNote}>
          <Ionicons name="information-circle-outline" size={16} color={Colors.primary} />
          <Text style={styles.infoText}>
            All payment methods will be available on the next screen via Razorpay secure checkout.
          </Text>
        </View>

        {/* Security Note */}
        <View style={styles.securityNote}>
          <Ionicons name="shield-checkmark" size={16} color={Colors.accentGreen} />
          <Text style={styles.securityText}>
            Secured by Razorpay. Your payment info is encrypted.
          </Text>
        </View>
      </View>

      {/* Pay Button */}
      <View style={styles.bottomBar}>
        <TouchableOpacity onPress={handlePayment} disabled={loading} activeOpacity={0.8}>
          <LinearGradient
            colors={[Colors.gradientStart, Colors.gradientEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.payBtn}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="wallet" size={20} color="#fff" />
                <Text style={styles.payText}>
                  Proceed to Pay ₹{parseFloat(amount || '0').toLocaleString('en-IN')}
                </Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: 56,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xl,
  },
  backBtn: {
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
  amountCard: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: 'rgba(70, 69, 85, 0.15)',
  },
  amountLabel: {
    fontSize: FontSize.sm,
    color: Colors.onSurfaceVariant,
    fontWeight: '500',
  },
  amountValue: {
    fontSize: 42,
    fontWeight: '700',
    color: Colors.onSurface,
    marginVertical: 4,
  },
  amountType: {
    fontSize: FontSize.md,
    color: Colors.primary,
    fontWeight: '500',
  },
  sectionLabel: {
    fontSize: FontSize.sm,
    color: Colors.onSurfaceVariant,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.md,
  },
  optionsCard: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(70, 69, 85, 0.15)',
    gap: 12,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  optionText: {
    fontSize: FontSize.md,
    color: Colors.onSurface,
    fontWeight: '500',
  },
  infoNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: `${Colors.primary}10`,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  infoText: {
    fontSize: FontSize.sm,
    color: Colors.primary,
    flex: 1,
    lineHeight: 18,
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.md,
  },
  securityText: {
    fontSize: FontSize.sm,
    color: Colors.outline,
    flex: 1,
  },
  webViewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: 56,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.background,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceContainer,
    justifyContent: 'center',
    alignItems: 'center',
  },
  webViewTitle: {
    fontSize: FontSize.lg,
    fontWeight: '600',
    color: Colors.onSurface,
  },
  bottomBar: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    paddingBottom: 30,
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderTopColor: 'rgba(70, 69, 85, 0.2)',
  },
  payBtn: {
    borderRadius: BorderRadius.lg,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  payText: {
    color: '#ffffff',
    fontSize: FontSize.lg,
    fontWeight: '700',
  },
});
