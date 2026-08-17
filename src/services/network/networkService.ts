/** Connectivity checks via expo-network (unknown states fail open to "online"). */

import * as Network from 'expo-network';

export async function isOnline(): Promise<boolean> {
  try {
    const state = await Network.getNetworkStateAsync();
    if (state.isConnected === false) return false;
    if (state.isInternetReachable === false) return false;
    return true;
  } catch {
    return true; // If we can't tell, let the request attempt decide.
  }
}
