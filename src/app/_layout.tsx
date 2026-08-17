/**
 * Root layout: database bootstrap → providers → navigation stack.
 * Also performs startup notification reconciliation (repair pass).
 */

import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { DbProvider, useDb } from '@/database/dbContext';
import { getDb } from '@/database/client';
import type { Db } from '@/database/types';
import { SettingsProvider, useSettings } from '@/hooks/settingsContext';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/hooks/useToast';
import {
  configureAndroidChannel,
  configureNotificationHandler,
  reconcile,
} from '@/services/notifications/notificationService';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);
configureNotificationHandler();

/** Runs the notification repair pass once settings are loaded. */
function StartupReconciler() {
  const db = useDb();
  const { settings, loaded } = useSettings();
  useEffect(() => {
    if (!loaded) return;
    void configureAndroidChannel().catch(() => undefined);
    void reconcile(db, settings).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, db]);
  return null;
}

function ThemedStack() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.text,
        headerTitleStyle: { fontWeight: '800' },
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
      <Stack.Screen name="product/add" options={{ title: 'Add Product', presentation: 'modal' }} />
      <Stack.Screen name="product/edit" options={{ title: 'Edit Product', presentation: 'modal' }} />
      <Stack.Screen name="product/[id]" options={{ title: 'Product' }} />
      <Stack.Screen name="product/lookup" options={{ title: 'Scanned Product' }} />
      <Stack.Screen name="scanner/barcode" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
      <Stack.Screen name="scanner/receipt" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
      <Stack.Screen name="receipt/review" options={{ title: 'Review Receipt' }} />
      <Stack.Screen name="settings/about" options={{ title: 'About PantryGuard' }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [db, setDb] = useState<Db | null>(null);
  const [initError, setInitError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getDb()
      .then((instance) => {
        if (!cancelled) setDb(instance);
      })
      .catch(() => {
        if (!cancelled) setInitError('The local database could not be opened. Please restart the app.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (db || initError) void SplashScreen.hideAsync().catch(() => undefined);
  }, [db, initError]);

  if (initError) {
    return (
      <View style={styles.boot}>
        <Text style={styles.bootTitle}>PantryGuard couldn’t start</Text>
        <Text style={styles.bootText}>{initError}</Text>
      </View>
    );
  }

  if (!db) {
    return (
      <View style={[styles.boot, { backgroundColor: '#2E9E5B' }]}>
        <ActivityIndicator size="large" color="#FFFFFF" />
        <Text style={[styles.bootText, { color: '#FFFFFF' }]}>Opening your pantry…</Text>
      </View>
    );
  }

  return (
    <DbProvider db={db}>
      <SettingsProvider>
        <ThemeProvider>
          <ToastProvider>
            <StartupReconciler />
            <ThemedStack />
          </ToastProvider>
        </ThemeProvider>
      </SettingsProvider>
    </DbProvider>
  );
}

const styles = StyleSheet.create({
  boot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12, backgroundColor: '#F4F7F4' },
  bootTitle: { fontSize: 20, fontWeight: '800', color: '#1B251E' },
  bootText: { fontSize: 14, textAlign: 'center', color: '#55645B' },
});
