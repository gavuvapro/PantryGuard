/**
 * Tiny synchronous event bus used to invalidate data hooks after any mutation.
 * SQLite remains the single source of truth; this only tells UI "refetch".
 */

type Listener = () => void;

const listeners = new Set<Listener>();

export const dbEvents = {
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  emit(): void {
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch {
        // A broken UI listener must never break repository writes.
      }
    }
  },
};
