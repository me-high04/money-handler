import { api } from './api.js';

export const VAPID_PUBLIC = 'BHlkS8u-_g1Ga1EGOOjn9DeatUNo-SeDP8t7am6BFd6V2IoIhxxFxb-TQgJDJ-IHejgomXtwal72aymsduI6Bdk';
const b64ToBytes = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };

export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export async function currentSub() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

// Cere voie și înregistrează telefonul. Întoarce 'ok' | 'denied' | 'unsupported' | 'install'
export async function enablePush() {
  if (!pushSupported()) return isIOS() && !isStandalone() ? 'install' : 'unsupported';
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return 'denied';
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID_PUBLIC) }));
  await api.savePushSub(sub);
  return 'ok';
}
export async function disablePush() {
  const sub = await currentSub();
  if (sub) { try { await api.deletePushSub(sub.endpoint); } catch { /* nimic */ } await sub.unsubscribe(); }
}
