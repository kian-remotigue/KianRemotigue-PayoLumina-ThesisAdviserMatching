// One place that talks to the PHP API. Every component imports `api` from here.
const BASE = import.meta.env.VITE_API_URL || '/api';

async function call(path, options = {}) {
  const res = await fetch(BASE + path, {
    credentials: 'include', // send the PHP session cookie
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

const send = (method, body) => ({ method, body: JSON.stringify(body) });

export const api = {
  // auth.php
  me: () => call('/auth.php'),
  login: (username, password) => call('/auth.php?action=login', send('POST', { username, password })),
  logout: () => call('/auth.php?action=logout', { method: 'POST' }),
  // advisers.php
  advisers: () => call('/advisers.php'),
  setLimit: (id, max_groups) => call('/advisers.php', send('PUT', { id, max_groups })),
  // requests.php
  requests: () => call('/requests.php'),
  sendRequest: (adviser_id, choice_order) => call('/requests.php', send('POST', { adviser_id, choice_order })),
  respond: (id, action) => call('/requests.php', send('PUT', { id, action })), // accept | decline | withdraw
  // assignments.php
  assignments: () => call('/assignments.php'),
  reassign: (group_id, adviser_id) => call('/assignments.php', send('PUT', { group_id, adviser_id })),
};

// Runs an API action, shows the server's message (success or rule error), then reloads the data.
export function makeRunner(notify, load) {
  return async (fn) => {
    try {
      const res = await fn();
      notify('ok', res?.ok || 'Done');
    } catch (e) {
      notify('error', e.message); // e.g. "Rule 4: adviser is already at the maximum of 1 group(s)"
    }
    try { await load(); } catch (e) { notify('error', e.message); }
  };
}