// Blocare cu Face ID / Touch ID / amprentă (WebAuthn, autentificatorul telefonului).
// E o „perdea” locală pe acest dispozitiv: ascunde aplicația până confirmi că ești tu. Nu criptează datele.
const KEY = 'mh-lock';
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));

export const lockState = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
export const lockEnabled = () => Boolean(lockState()?.id);

export async function lockAvailable() {
  try { return Boolean(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); }
  catch { return false; }
}

export async function enableLock(email) {
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge: rnd(32),
      rp: { name: 'Money Handler', id: window.location.hostname },
      user: { id: rnd(16), name: email || 'eu', displayName: email || 'eu' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      timeout: 60000
    }
  });
  localStorage.setItem(KEY, JSON.stringify({ id: b64(cred.rawId), since: new Date().toISOString() }));
}

export async function unlock() {
  const s = lockState();
  if (!s) return true;
  await navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: 'public-key', id: unb64(s.id) }], userVerification: 'required', timeout: 60000 } });
  return true;
}

export const disableLock = () => localStorage.removeItem(KEY);
