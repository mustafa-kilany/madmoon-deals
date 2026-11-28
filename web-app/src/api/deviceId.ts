// A random id for this browser, made once and kept in localStorage: the website's X-Device-Id, as
// the app's is per install (docs/API.md → Conventions). The API counts listing views per device
// and spots many accounts made on one; it says nothing about the person or the computer.

const KEY = 'madmoon-device-id';

const randomId = () => {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
};

export function deviceId(): string {
  try {
    let id = localStorage.getItem(KEY);
    if (!id || !/^[0-9a-f]{32}$/.test(id)) {
      id = randomId();
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    // Storage switched off (private mode, strict settings): a fresh id per page still works.
    return randomId();
  }
}
