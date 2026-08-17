/** Subscribe to database mutations; returns a tick that increments on change. */

import { useEffect, useState } from 'react';

import { dbEvents } from '@/database/events';

export function useDbRefresh(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => dbEvents.subscribe(() => setTick((t) => t + 1)), []);
  return tick;
}
