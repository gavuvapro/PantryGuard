/**
 * Barcode scanner: camera preview + scanning frame + torch + manual entry.
 * Supports EAN-13, EAN-8, UPC-A/E, Code 128. Duplicate scans are debounced.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useRouter, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { Sheet } from '@/components/ui/Sheet';
import { isValidBarcode, normalizeBarcode } from '@/services/barcode/validate';

const BARCODE_TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128'] as const;

export default function BarcodeScannerScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);
  const lockRef = useRef(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const navigate = useCallback(
    (code: string) => {
      router.replace(`/product/lookup?barcode=${encodeURIComponent(code)}` as Href);
    },
    [router],
  );

  const onScanned = useCallback(
    (event: BarcodeScanningResult) => {
      if (lockRef.current) return; // prevent duplicate handling of the same frame
      const code = normalizeBarcode(String(event.data ?? ''));
      if (!isValidBarcode(code)) {
        lockRef.current = true;
        setFeedback('Unrecognized barcode — try a product barcode (EAN/UPC).');
        setTimeout(() => {
          lockRef.current = false;
          setFeedback(null);
        }, 1600);
        return;
      }
      lockRef.current = true;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      navigate(code);
    },
    [navigate],
  );

  useEffect(() => () => {
    lockRef.current = true;
  }, []);

  const submitManual = () => {
    const code = normalizeBarcode(manualCode);
    if (!isValidBarcode(code)) {
      setManualError('Enter a valid EAN-13, EAN-8, UPC or Code 128 barcode.');
      return;
    }
    setManualOpen(false);
    setManualCode('');
    setManualError(null);
    navigate(code);
  };

  const changeManualCode = (text: string) => {
    setManualCode(text);
    setManualError(null); // clear the validation message as soon as the user retypes
  };

  // --- Permission states -----------------------------------------------------
  if (!permission) {
    return <View style={[styles.fill, styles.black]} />;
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
          PantryGuard uses your camera only to scan product barcodes. Photos and videos are never uploaded anywhere.
        </Text>
        {blocked ? (
          <>
            <Text style={styles.permissionHint}>
              Camera access was denied permanently. Enable it in your device settings to use the scanner — or enter
              barcodes manually instead.
            </Text>
            <AppButton title="Open system settings" icon="settings-outline" onPress={() => void Linking.openSettings()} />
          </>
        ) : (
          <AppButton title="Allow camera access" icon="camera-outline" onPress={() => void requestPermission()} />
        )}
        <AppButton
          title="Enter barcode manually"
          variant="secondary"
          icon="keypad-outline"
          onPress={() => setManualOpen(true)}
          style={styles.permissionAction}
        />
        <AppButton title="Cancel" variant="ghost" onPress={() => router.back()} style={styles.permissionAction} />
        <ManualEntrySheet
          visible={manualOpen}
          code={manualCode}
          error={manualError}
          onChange={changeManualCode}
          onClose={() => setManualOpen(false)}
          onSubmit={submitManual}
        />
      </View>
    );
  }

  // --- Scanner ---------------------------------------------------------------
  return (
    <View style={styles.fill}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: [...BARCODE_TYPES] }}
        onBarcodeScanned={onScanned}
        accessibilityLabel="Camera preview for barcode scanning"
      />

      <View style={styles.overlay} pointerEvents="box-none">
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Cancel scanning"
            style={styles.circleButton}
            hitSlop={8}
          >
            <Ionicons name="close" size={22} color="#fff" />
          </Pressable>
          <Pressable
            onPress={() => setTorch((t) => !t)}
            accessibilityRole="button"
            accessibilityLabel={torch ? 'Turn flash off' : 'Turn flash on'}
            style={[styles.circleButton, torch && styles.circleButtonActive]}
            hitSlop={8}
          >
            <Ionicons name={torch ? 'flash' : 'flash-off'} size={20} color="#fff" />
          </Pressable>
        </View>

        <View style={styles.frameWrap} pointerEvents="none">
          <View style={styles.frame}>
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />
          </View>
          <Text style={styles.hint}>{feedback ?? 'Align the barcode inside the frame'}</Text>
        </View>

        <View style={styles.bottomBar}>
          <AppButton title="Enter manually" icon="keypad-outline" variant="secondary" onPress={() => setManualOpen(true)} />
        </View>
      </View>

      <ManualEntrySheet
        visible={manualOpen}
        code={manualCode}
        error={manualError}
        onChange={changeManualCode}
        onClose={() => setManualOpen(false)}
        onSubmit={submitManual}
      />
    </View>
  );
}

function ManualEntrySheet({
  visible,
  code,
  error,
  onChange,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  code: string;
  error: string | null;
  onChange: (text: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Enter barcode manually">
      <AppInput
        label="Barcode number"
        value={code}
        onChangeText={onChange}
        placeholder="e.g. 5449000000996"
        keyboardType="number-pad"
        autoCapitalize="none"
        autoFocus
        error={error}
      />
      <AppButton title="Look up" icon="search" onPress={onSubmit} disabled={code.trim().length === 0} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  black: { backgroundColor: '#000' },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'space-between' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', padding: 20, paddingTop: 54 },
  circleButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleButtonActive: { backgroundColor: 'rgba(46,158,91,0.75)' },
  frameWrap: { alignItems: 'center' },
  frame: { width: 260, height: 150, position: 'relative' },
  corner: { position: 'absolute', width: 34, height: 34, borderColor: '#2E9E5B', borderWidth: 4 },
  cornerTL: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 14 },
  cornerTR: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 14 },
  cornerBL: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 14 },
  cornerBR: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 14 },
  hint: {
    marginTop: 18,
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  bottomBar: { paddingHorizontal: 40, paddingBottom: 54 },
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
  permissionHint: { fontSize: 13, lineHeight: 19, color: '#B97B1E', textAlign: 'center', marginBottom: 16 },
  permissionAction: { marginTop: 10, alignSelf: 'stretch' },
});
