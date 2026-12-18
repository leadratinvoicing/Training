// Calls the server logic in api/_lib/core.js through the Vercel function at /api/rpc.
export const STORAGE_EVENT = 'lr:storage-missing';

export async function api(fn, ...args) {
  let res;
  try {
    res = await fetch('/api/rpc', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fn, args }),
    });
  } catch (e) {
    throw { code: 'unavailable', message: String((e && e.message) || e) };
  }
  let data;
  try {
    data = await res.json();
  } catch (e) {
    throw { code: 'unavailable', message: 'Bad response from server (' + res.status + ')' };
  }
  if (!data || !data.ok) {
    const message = (data && data.error) || 'Request failed';
    if (message === 'Storage not connected') window.dispatchEvent(new Event(STORAGE_EVENT));
    throw { code: 'unavailable', message };
  }
  return data.result;
}
