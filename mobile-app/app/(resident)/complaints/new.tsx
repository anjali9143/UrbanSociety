import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuthStore } from '../../../store/authStore';
import { supabase } from '../../../lib/supabase';
import { Colors, Spacing, BorderRadius, FontSize } from '../../../utils/constants';

export default function NewComplaint() {
  const router = useRouter();
  const { profile } = useAuthStore();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const pickImage = async () => {
    const permResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permResult.granted) {
      Alert.alert('Permission needed', 'Please allow access to your photo library.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.7,
      aspect: [4, 3],
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri);
    }
  };

  const takePhoto = async () => {
    const permResult = await ImagePicker.requestCameraPermissionsAsync();
    if (!permResult.granted) {
      Alert.alert('Permission needed', 'Please allow access to your camera.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      quality: 0.7,
      aspect: [4, 3],
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri);
    }
  };

  const uploadImage = async (): Promise<string | null> => {
    if (!image || !profile) return null;

    try {
      const ext = image.split('.').pop() || 'jpg';
      const fileName = `${profile.id}/${Date.now()}.${ext}`;
      const response = await fetch(image);
      const blob = await response.blob();

      const { data, error } = await supabase.storage
        .from('complaint-images')
        .upload(fileName, blob, { contentType: `image/${ext}` });

      if (error) throw error;

      const { data: urlData } = supabase.storage
        .from('complaint-images')
        .getPublicUrl(data.path);

      return urlData.publicUrl;
    } catch (error) {
      console.log('Image upload skipped:', error);
      return null;
    }
  };

  const handleSubmit = async () => {
    if (!title.trim()) {
      Alert.alert('Error', 'Please enter a complaint title');
      return;
    }
    if (!description.trim()) {
      Alert.alert('Error', 'Please describe your complaint');
      return;
    }
    if (!profile) {
      Alert.alert('Error', 'User profile not loaded. Please restart the app.');
      return;
    }

    setLoading(true);
    try {
      // Upload image if present (non-blocking — failure won't stop submission)
      let imageUrl = null;
      if (image) {
        try {
          imageUrl = await uploadImage();
        } catch (imgErr) {
          console.log('Image upload skipped, continuing without image');
        }
      }

      // Determine status based on account type
      const isTenantWithOwner = profile.account_type === 'tenant' && profile.linked_owner_id;
      const complaintStatus = isTenantWithOwner ? 'pending_owner' : 'pending';

      // Build insert payload
      const insertPayload: any = {
        user_id: profile.id,
        title: title.trim(),
        description: description.trim(),
        image_url: imageUrl,
        status: complaintStatus,
      };

      // If tenant, attach the owner who needs to approve
      if (isTenantWithOwner) {
        insertPayload.owner_id = profile.linked_owner_id;
      }

      console.log('Submitting complaint:', JSON.stringify(insertPayload));

      // Create complaint
      const { data, error } = await supabase
        .from('complaints')
        .insert(insertPayload)
        .select()
        .single();

      if (error) {
        console.error('Complaint insert error details:', JSON.stringify(error));
        // Show specific DB error to help debug
        const errMsg = error.message || 'Unknown error';
        const hint = error.hint ? `\nHint: ${error.hint}` : '';
        const detail = error.details ? `\nDetail: ${error.details}` : '';
        throw new Error(`${errMsg}${hint}${detail}`);
      }

      // Call AI classification (non-blocking)
      if (data) {
        supabase.functions
          .invoke('classify-complaint', {
            body: {
              complaint_id: data.id,
              text: `${title} ${description}`,
              image_url: imageUrl,
            },
          })
          .catch((err) => console.log('AI classification pending:', err));
      }

      const successMsg = isTenantWithOwner
        ? 'Your complaint has been sent to your flat owner for approval.'
        : 'Your complaint has been submitted!';

      Alert.alert('Success', successMsg, [
        { text: 'OK', onPress: () => {
          // Clear form before navigating back
          setTitle('');
          setDescription('');
          setImage(null);
          router.back();
        }},
      ]);
    } catch (error: any) {
      console.error('Complaint submit error:', error);
      Alert.alert('Error', error.message || 'Failed to submit complaint');
    } finally {
      setLoading(false);
    }
  };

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
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={22} color={Colors.onSurface} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Raise Complaint</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Form */}
        <View style={styles.formCard}>
          {/* Title */}
          <Text style={styles.label}>Complaint Title *</Text>
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="e.g. Water leak in bathroom"
              placeholderTextColor={Colors.outline}
              value={title}
              onChangeText={setTitle}
              maxLength={100}
            />
          </View>

          {/* Description */}
          <Text style={styles.label}>Description *</Text>
          <View style={[styles.inputContainer, styles.textAreaContainer]}>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Describe the issue in detail..."
              placeholderTextColor={Colors.outline}
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={5}
              textAlignVertical="top"
              maxLength={500}
            />
          </View>
          <Text style={styles.charCount}>{description.length}/500</Text>

          {/* Image Upload */}
          <Text style={styles.label}>Attach Photo (Optional)</Text>
          {image ? (
            <View style={styles.imagePreview}>
              <Image source={{ uri: image }} style={styles.previewImage} />
              <TouchableOpacity
                style={styles.removeImage}
                onPress={() => setImage(null)}
              >
                <Ionicons name="close-circle" size={26} color={Colors.error} />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.imageButtons}>
              <TouchableOpacity style={styles.imageBtn} onPress={takePhoto}>
                <Ionicons name="camera-outline" size={24} color={Colors.primary} />
                <Text style={styles.imageBtnText}>Camera</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.imageBtn} onPress={pickImage}>
                <Ionicons name="images-outline" size={24} color={Colors.primary} />
                <Text style={styles.imageBtnText}>Gallery</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* AI Notice */}
          <View style={styles.aiNotice}>
            <Ionicons name="sparkles" size={16} color={Colors.tertiary} />
            <Text style={styles.aiNoticeText}>
              AI will automatically categorize and prioritize your complaint
            </Text>
          </View>
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          onPress={handleSubmit}
          disabled={loading}
          activeOpacity={0.8}
          style={{ marginTop: Spacing.lg }}
        >
          <LinearGradient
            colors={[Colors.gradientStart, Colors.gradientEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.submitBtn}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="send" size={18} color="#fff" />
                <Text style={styles.submitText}>Submit Complaint</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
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
    paddingHorizontal: Spacing.lg,
    paddingTop: 56,
    paddingBottom: 40,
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
  formCard: {
    backgroundColor: 'rgba(31, 30, 42, 0.8)',
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(70, 69, 85, 0.15)',
  },
  label: {
    fontSize: FontSize.sm,
    color: Colors.onSurfaceVariant,
    marginBottom: Spacing.sm,
    fontWeight: '500',
    marginTop: Spacing.md,
  },
  inputContainer: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    paddingHorizontal: Spacing.md,
  },
  input: {
    paddingVertical: 14,
    color: Colors.onSurface,
    fontSize: FontSize.md,
  },
  textAreaContainer: {
    minHeight: 120,
  },
  textArea: {
    minHeight: 100,
  },
  charCount: {
    fontSize: FontSize.xs,
    color: Colors.outline,
    alignSelf: 'flex-end',
    marginTop: 4,
  },
  imagePreview: {
    position: 'relative',
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
  },
  previewImage: {
    width: '100%',
    height: 200,
    borderRadius: BorderRadius.lg,
  },
  removeImage: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 15,
  },
  imageButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  imageBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    backgroundColor: 'rgba(135, 129, 255, 0.08)',
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    borderStyle: 'dashed',
  },
  imageBtnText: {
    fontSize: FontSize.md,
    color: Colors.primary,
    fontWeight: '500',
  },
  aiNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: Spacing.lg,
    backgroundColor: 'rgba(255, 183, 133, 0.08)',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
  },
  aiNoticeText: {
    flex: 1,
    fontSize: FontSize.sm,
    color: Colors.tertiary,
    lineHeight: 18,
  },
  submitBtn: {
    borderRadius: BorderRadius.lg,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  submitText: {
    color: '#ffffff',
    fontSize: FontSize.lg,
    fontWeight: '700',
  },
});
