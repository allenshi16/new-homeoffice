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

export function showNotification(enabled: boolean, title: string, body: string): boolean {
  if (!enabled || notifyState() !== 'granted') return false;
  try {
    new Notification(title, { body, tag: 'homeoffice-break', silent: true });
    return true;
  } catch {
    return false;
  }
}

export const IOS_INSTALL_HINT =
  'Browser notifications are not reliable on all mobile browsers, including iPhone/iPad. Adding this page to your Home Screen does not guarantee notifications. Keep the page visible for the on-screen reminder; sound requires interaction and may be blocked or muted.';