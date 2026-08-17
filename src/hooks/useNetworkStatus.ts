/** Live connectivity hook (expo-network listener + AppState re-check). */

import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import * as Network from 'expo-network';

import { isOnline } from '@/services/network/networkService';

export function useNetworkStatus(): { online: boolean } {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    let mounted = true;
    const check = async () => {
      const result = await isOnline();
      if (mounted) setOnline(result);
    };
    void check();

    const subscription = Network.addNetworkStateListener?.((state) => {
      const next = !(state.isConnected === false || state.isInternetReachable === false);
      setOnline(next);
    });
    const appStateSub = AppState.addEventListener('change', (status) => {
      if (status === 'active') void check();
    });
    return () => {
      mounted = false;
      subscription?.remove?.();
      appStateSub.remove();
    };
  }, []);

  return { online };
}
