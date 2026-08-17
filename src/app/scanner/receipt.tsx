/**
 * Receipt capture screen: photographs a receipt, runs the OCR pipeline,
 * then hands off to the review screen. Nothing is saved without review.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useRouter, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { AppButton } from '@/components/ui/AppButton';
import { processReceiptImage } from '@/services/receipt/receiptService';
import type { RawReceiptItem } from '@/types/receipt';

export default function ReceiptScannerScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );

  const capture = useCallback(async () => {
    if (processing || !cameraRef.current) return;
    setProcessing(true);
    setError(null);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8, skipProcessing: false });
      if (!photo?.uri) throw new Error('no-photo');
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);

      const outcome = await processReceiptImage(photo.uri);
      if (!mounted.current) return;

      const items: RawReceiptItem[] = outcome.kind === 'ok' ? outcome.parsed.items : [];
      const reason = outcome.kind === 'ok' ? '' : outcome.reason;
      const params = new URLSearchParams({
        imageUri: photo.uri,
        status: outcome.kind,
        reason,
        items: JSON.stringify(items),
      });
      router.replace(`/receipt/review?${params.toString()}` as Href);
    } catch {
      if (mounted.current) {
        setError("We couldn't read the receipt. Please try again or enter the items manually.");
        setProcessing(false);
      }
    }
  }, [processing, router]);

  if (!permission) {
    return <View style={[styles.fill, { backgroundColor: '#000' }]} />;
  }

  if (!permission.granted) {
    const blocked = permission.canAskAgain === false;
    return (
      <View style={[styles.fill, styles.permissionScreen]}>
        <View style={styles.permissionIcon}>
          <Ionicons name="camera-outline" size={40} color="#2E9E5B" />
        </View>
        <Text style={styles.permissionTitle}>Camera access needed</Text>
        <Text style={styles.permissionBody}>
          PantryGuard uses your camera to photograph receipts. Images are processed on your device and never uploaded.
        </Text>
        {blocked ? (
          <AppButton title="Open system settings" icon="settings-outline" onPress={() => void Linking.openSettings()} />
        ) : (
          <AppButton title="Allow camera access" icon="camera-outline" onPress={() => void requestPermission()} />
        )}
        <AppButton
          title="Enter items manually"
          variant="secondary"
          icon="list-outline"
          style={styles.permissionAction}
          onPress={() =>
            router.replace(
              `/receipt/review?${new URLSearchParams({
                imageUri: '',
                status: 'unavailable',
                reason: 'Enter each receipt line below.',
                items: '[]',
              }).toString()}` as Href,
            )
          }
        />
        <AppButton title="Cancel" variant="ghost" onPress={() => router.back()} style={styles.permissionAction} />
      </View>
    );
  }

  return (
    <View style={styles.fill}>
      <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" accessibilityLabel="Camera preview for receipt capture" />
      <View style={styles.overlay} pointerEvents="box-none">
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Cancel" style={styles.circleButton} hitSlop={8}>
            <Ionicons name="close" size={22} color="#fff" />
          </Pressable>
        </View>

        <View style={styles.hintWrap} pointerEvents="none">
          <Text style={styles.hint}>Place the receipt flat and fill the frame</Text>
          {error ? <Text style={styles.errorHint}>{error}</Text> : null}
        </View>

        <View style={styles.bottomBar}>
          {processing ? (
            <View style={styles.processing}>
              <ActivityIndicator color="#fff" />
              <Text style={styles.processingText}>Reading receipt…</Text>
            </View>
          ) : (
            <Pressable
              onPress={() => void capture()}
              accessibilityRole="button"
              accessibilityLabel="Capture receipt photo"
              style={({ pressed }) => [styles.shutter, pressed && { opacity: 0.8 }]}
            >
              <View style={styles.shutterInner} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#000' },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'space-between' },
  topBar: { padding: 20, paddingTop: 54, alignItems: 'flex-start' },
  circleButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintWrap: { alignItems: 'center', paddingHorizontal: 24 },
  hint: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  errorHint: {
    marginTop: 10,
    color: '#FFD9D6',
    fontSize: 13,
    backgroundColor: 'rgba(120,20,16,0.7)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    overflow: 'hidden',
    textAlign: 'center',
  },
  bottomBar: { alignItems: 'center', paddingBottom: 54 },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 5,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#fff' },
  processing: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 20, paddingVertical: 14, borderRadius: 999 },
  processingText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  permissionScreen: { backgroundColor: '#F4F7F4', alignItems: 'center', justifyContent: 'center', padding: 28 },
  permissionIcon: {
    width: 88,
    height: 88,
    borderRadius: 26,
    backgroundColor: '#E0F2E7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  permissionTitle: { fontSize: 20, fontWeight: '800', color: '#1B251E' },
  permissionBody: { fontSize: 14, lineHeight: 20, color: '#55645B', textAlign: 'center', marginTop: 10, marginBottom: 20 },
  permissionAction: { marginTop: 10, alignSelf: 'stretch' },
});
