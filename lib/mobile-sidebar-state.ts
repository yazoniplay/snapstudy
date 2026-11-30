type Listener = () => void;
const listeners = new Set<Listener>();
export function requestMobileSidebarOpen() {
  listeners.forEach(listener => listener());
}
export function subscribeMobileSidebarOpen(listener: Listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
