// Lightweight pub/sub event bus replacing window.dispatchEvent(CustomEvent) in React Native.

const listeners = new Map();

export function addAppEventListener(eventName, handler) {
  if (!eventName || typeof handler !== 'function') return () => {};
  if (!listeners.has(eventName)) {
    listeners.set(eventName, new Set());
  }
  const set = listeners.get(eventName);
  set.add(handler);
  return () => {
    set.delete(handler);
    if (set.size === 0) {
      listeners.delete(eventName);
    }
  };
}

export function emitAppEvent(eventName, detail = undefined) {
  const set = listeners.get(eventName);
  if (!set || set.size === 0) return;
  Array.from(set).forEach((fn) => {
    try {
      fn({ type: eventName, detail });
    } catch {
      // Isolate listener errors
    }
  });
}
