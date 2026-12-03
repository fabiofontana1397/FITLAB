// An AI app (ChatGPT, Claude, Gemini…) asking to connect to FitLab sends the person to /oauth/consent with an
// `authorization_id`. If they are not signed in, they go through login first: the id is kept here so the app can bring
// them back to the consent page afterwards. sessionStorage on web (it survives the full-page redirect of Google/Apple
// sign-in within the same tab), plain memory elsewhere.

const KEY = 'fitlab/oauth-authorization-id';
let memory: string | null = null;

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.sessionStorage ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function setPendingAuthorization(id: string): void {
  memory = id;
  try {
    storage()?.setItem(KEY, id);
  } catch {
    // Private mode or storage disabled: memory still holds it for this page.
  }
}

export function getPendingAuthorization(): string | null {
  try {
    return storage()?.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}

export function clearPendingAuthorization(): void {
  memory = null;
  try {
    storage()?.removeItem(KEY);
  } catch {
    // ignore
  }
}
