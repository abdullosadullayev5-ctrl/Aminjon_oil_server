const AUTH_KEY = 'aminjon-oil-servis:admin-session';

const ADMIN_LOGIN = 'Aminjon';
const ADMIN_PASSWORD = 'Aminjon0929';

/** Serverga katalog yozish uchun kalit (admin paroli bilan bir xil). */
export const adminKey = () => ADMIN_PASSWORD;

export function isSignedIn(): boolean {
  try {
    return window.sessionStorage.getItem(AUTH_KEY) === '1';
  } catch {
    return false;
  }
}

export function signIn(login: string, password: string): boolean {
  const loginOk = login.trim().toLowerCase() === ADMIN_LOGIN.toLowerCase();
  const passwordOk = password === ADMIN_PASSWORD;
  if (loginOk && passwordOk) {
    try {
      window.sessionStorage.setItem(AUTH_KEY, '1');
    } catch {
      /* sessionStorage mavjud bo'lmasa ham panel ochiladi */
    }
    return true;
  }
  return false;
}

export function signOut(): void {
  try {
    window.sessionStorage.removeItem(AUTH_KEY);
  } catch {
    /* hech narsa qilmaymiz */
  }
}
