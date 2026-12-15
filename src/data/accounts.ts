import { request } from './api';
export type Account = { name: string; email: string };

export function currentId() {
  return sessionStorage.getItem('puku-token') ? sessionStorage.getItem('puku-user') : null;
}

export function userKey(key: string) {
  return key + ':' + currentId();
}

export async function saveAccount(account: Account) {
  await request('me', 'PUT', account);
}

export async function signIn(register: boolean, account: Account, password: string) {
  const { token, user } = await request<{token: string; user: Account & {id: string}}>(
    register ? 'register' : 'login', 'POST', {...account, password});
  return { token, id: user.id };
}

export async function logout() {
  try { await request('logout', 'POST', {}); }
  finally { sessionStorage.removeItem('puku-token'); }
}
