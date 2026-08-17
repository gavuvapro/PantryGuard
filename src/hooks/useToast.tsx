/**
 * Global toast feedback with optional undo action.
 * Usage: const { showToast } = useToast();
 */

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/theme/ThemeProvider';

/** Tab routes render a bottom tab bar; toasts must float above it. */
const TAB_ROUTES = new Set(['/', '/pantry', '/scan', '/analytics', '/settings']);

export interface ToastOptions {
  type?: 'success' | 'info' | 'error';
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

interface ToastState extends Required<Omit<ToastOptions, 'onAction' | 'durationMs'>> {
  message: string;
  onAction?: () => void;
}

interface ToastContextValue {
  showToast: (message: string, options?: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const [toast, setToast] = useState<ToastState | null>(null);
  const [opacity] = useState(() => new Animated.Value(0));
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => setToast(null));
  }, [opacity]);

  const showToast = useCallback(
    (message: string, options?: ToastOptions) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setToast({
        message,
        type: options?.type ?? 'success',
        actionLabel: options?.actionLabel ?? '',
        onAction: options?.onAction,
      });
      opacity.setValue(0);
      Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }).start();
      timerRef.current = setTimeout(hide, options?.durationMs ?? 3500);
    },
    [hide, opacity],
  );

  const contextValue = useMemo(() => ({ showToast }), [showToast]);

  const accent =
    toast?.type === 'error' ? theme.colors.danger : toast?.type === 'info' ? theme.colors.info : theme.colors.success;
  const icon =
    toast?.type === 'error'
      ? 'alert-circle'
      : toast?.type === 'info'
        ? 'information-circle'
        : 'checkmark-circle';

  // Clear the tab bar (and home-indicator safe area) on tab screens so the
  // toast never covers navigation; sit closer to the edge everywhere else.
  const bottomOffset = TAB_ROUTES.has(pathname) ? insets.bottom + (Platform.OS === 'ios' ? 84 : 78) : insets.bottom + 16;

  return (
    <ToastContext.Provider value={contextValue}>
      <View style={styles.flex}>{children}</View>
      {toast ? (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.container,
            {
              opacity,
              bottom: bottomOffset,
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
            theme.cardShadow,
          ]}
          accessibilityLiveRegion="polite"
        >
          <Ionicons name={icon} size={20} color={accent} />
          <Text style={[styles.message, { color: theme.colors.text }]} numberOfLines={2}>
            {toast.message}
          </Text>
          {toast.actionLabel.length > 0 ? (
            <Pressable
              onPress={() => {
                toast.onAction?.();
                hide();
              }}
              accessibilityRole="button"
              accessibilityLabel={toast.actionLabel}
              hitSlop={8}
            >
              <Text style={[styles.action, { color: theme.colors.primary }]}>{toast.actionLabel}</Text>
            </Pressable>
          ) : null}
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  message: { flex: 1, fontSize: 14, lineHeight: 18, fontWeight: '500' },
  action: { fontSize: 14, fontWeight: '700' },
});
