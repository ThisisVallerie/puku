export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = sessionStorage.getItem('puku-token');
  const response = await fetch('/api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
    body: JSON.stringify(body)
  });
  const data = await response.json();
  if (response.status === 401 && token && token === sessionStorage.getItem('puku-token')
    && path !== 'login' && path !== 'register') {
    sessionStorage.removeItem('puku-token');
    window.dispatchEvent(new Event('puku-expired'));
  }
  if (!response.ok) throw new ApiError(data.error, response.status);
  return data;
}

export function message(error: unknown) {
  return error instanceof ApiError ? error.message : 'Cannot reach PUKU. Check your connection and try again.';
}
