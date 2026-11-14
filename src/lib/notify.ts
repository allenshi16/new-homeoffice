export type NotifyState = 'unsupported' | 'default' | 'granted' | 'denied';

export function notifyState(): NotifyState {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission as NotifyState;
}

/**
 * iOS/iPadOS Safari only exposes working web notifications to installed PWAs
 * (Add to Home Screen). A granted permission there can still fail to display,
 * so callers must keep the in-page reminder as the real fallback.
 */
export async function requestNotify(): Promise<NotifyState> {
  if (notifyState() === 'unsupported') return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    const result = await Notification.requestPermission();
    return result as NotifyState;
  } catch {
    return 'unsupported';
  }
}

export function showNotification(title: string, body: string): boolean {
  if (notifyState() !== 'granted') return false;
  try {
    new Notification(title, { body, tag: 'homeoffice-break', silent: true });
    return true;
  } catch {
    return false;
  }
}

export const IOS_INSTALL_HINT =
  'On iPhone/iPad, notifications only work after Add to Home Screen. The on-screen reminder and sound work either way.';