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
  // advisers.php  (create, read, update, delete)
  advisers: () => call('/advisers.php'),
  addAdviser: (data) => call('/advisers.php', send('POST', data)),
  updateAdviser: (data) => call('/advisers.php', send('PUT', data)),
  deleteAdviser: (id) => call(`/advisers.php?id=${id}`, { method: 'DELETE' }),
  // requests.php  (create, read, update, delete)
  requests: () => call('/requests.php'),
  sendRequest: (adviser_id, choice_order) => call('/requests.php', send('POST', { adviser_id, choice_order })),
  respond: (id, action) => call('/requests.php', send('PUT', { id, action })), // accept | decline | withdraw
  deleteRequest: (id) => call(`/requests.php?id=${id}`, { method: 'DELETE' }),
  // assignments.php  (create, read, update, delete)
  assignments: () => call('/assignments.php'),
  assign: (group_id, adviser_id) => call('/assignments.php', send('POST', { group_id, adviser_id })),
  reassign: (group_id, adviser_id) => call('/assignments.php', send('PUT', { group_id, adviser_id })),
  unassign: (id) => call(`/assignments.php?id=${id}`, { method: 'DELETE' }),
  // groups.php (coordinator: the list of student groups)
  groups: () => call('/groups.php'),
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