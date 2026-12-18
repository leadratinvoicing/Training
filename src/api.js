import { API_URL } from './config.js';

// Calls one of the Apps Script API functions (api_state, api_login, api_book, api_admin) through doPost.
// text/plain keeps it a "simple" request, so the browser sends no CORS preflight.
export async function api(fn, ...args) {
  if (!API_URL) throw { code: 'unavailable', message: 'Backend not connected yet' };
  let res;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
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
  if (!data || !data.ok) throw { code: 'unavailable', message: (data && data.error) || 'Request failed' };
  return data.result;
}
