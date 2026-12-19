/**
 * Where to go after signing in, when the sign-in interrupted a page that is not the app's Home.
 *
 * The admin console is saved as its own Home Screen icon. On iPhone each Home Screen web app has its own storage,
 * so the console's icon opens signed out: the gate sends it to /welcome, and after login it used to land on the
 * app's Home. The gate remembers /admin here and sends the person back to it once they are in.
 * Only console paths are remembered: every other page keeps the usual flow (Home or onboarding).
 */
const KEY = 'fitlab.returnTo';
let memory: string | null = null;

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function rememberReturnTo(pathname: string) {
  if (!pathname.startsWith('/admin')) return;
  memory = pathname;
  try {
    storage()?.setItem(KEY, pathname);
  } catch {
    // Private mode or storage off: the in-memory copy still covers a login in the same session.
  }
}

export function peekReturnTo(): string | null {
  try {
    return storage()?.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}

export function clearReturnTo() {
  memory = null;
  try {
    storage()?.removeItem(KEY);
  } catch {
    // ignore
  }
}
