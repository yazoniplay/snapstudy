let loading = true;
const listeners = new Set<(value: boolean) => void>();

export function setHomeLoading(value: boolean) {
  loading = value;
  listeners.forEach(listener => listener(value));
}

export function getHomeLoading() {
  return loading;
}

export function subscribeHomeLoading(listener: (value: boolean) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
