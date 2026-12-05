import { useEffect, useState } from 'react';
import { api, makeRunner } from './api.js';
import { Seats, Status, Empty, Stats, Skeleton, SearchBox, usePaged, Pager } from './ui.jsx';

const EMPTY_FORM = { name: '', field: '', max_groups: 2, username: '', password: '' };
const STATUSES = ['all', 'pending', 'accepted', 'declined', 'withdrawn', 'cancelled'];
const has = (text, q) => text.toLowerCase().includes(q.trim().toLowerCase());

export default function CoordinatorView({ notify }) {
  const [advisers, setAdvisers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [requests, setRequests] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loaded, setLoaded] = useState(false);

  const [form, setForm] = useState(EMPTY_FORM);   // "Add an adviser" form
  const [editing, setEditing] = useState(null);   // id of the adviser row being edited
  const [draft, setDraft] = useState({});         // what is typed in that row
  const [qa, setQa] = useState('');               // search advisers
  const [targets, setTargets] = useState({});     // group id -> adviser chosen for reassign
  const [agroup, setAgroup] = useState('');       // "Assign a group" form
  const [aadviser, setAadviser] = useState('');
  const [rq, setRq] = useState('');               // search requests
  const [rstatus, setRstatus] = useState('all');  // filter requests by status

  async function load() {
    const [a, s, r, g] = await Promise.all([api.advisers(), api.assignments(), api.requests(), api.groups()]);
    setAdvisers(a);
    setAssignments(s);
    setRequests(r);
    setGroups(g);
  }
  useEffect(() => {
    load().catch((e) => notify('error', e.message)).finally(() => setLoaded(true));
  }, []);
  const run = makeRunner(notify, load);

  // numbers for the summary strip
  const totalSeats = advisers.reduce((n, a) => n + Number(a.max_groups), 0);
  const openSeats = advisers.reduce((n, a) => n + Math.max(0, Number(a.slots_left)), 0);
  const pendingCount = requests.filter((r) => r.status === 'pending').length;

  // search + pages
  const advFound = advisers.filter((a) => has(`${a.name} ${a.field}`, qa));
  const pagedA = usePaged(advFound);
  const pagedS = usePaged(assignments);
  const reqFound = requests.filter((r) => (rstatus === 'all' || r.status === rstatus) && has(`${r.group_name} ${r.adviser_name}`, rq));
  const pagedR = usePaged(reqFound);

  const unassigned = groups.filter((g) => !Number(g.assigned));
  const openAdvisers = advisers.filter((a) => Number(a.slots_left) > 0);

  const setF = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setD = (k) => (e) => setDraft({ ...draft, [k]: e.target.value });

  function addAdviser(e) {
    e.preventDefault();
    run(async () => {
      const res = await api.addAdviser({ ...form, max_groups: Number(form.max_groups) });
      setForm(EMPTY_FORM); // only cleared when the API said OK
      return res;
    });
  }
  function saveEdit(a) {
    run(async () => {
      const res = await api.updateAdviser({ id: a.id, name: draft.name, field: draft.field, max_groups: Number(draft.max_groups) });
      setEditing(null);
      return res;
    });
  }
  function removeAdviser(a) {
    if (window.confirm(`Delete ${a.name}? Their login and requests are deleted too.`)) run(() => api.deleteAdviser(a.id));
  }
  function removeAssignment(s) {
    if (window.confirm(`Remove ${s.group_name} from ${s.adviser_name}?`)) run(() => api.unassign(s.id));
  }
  function assignGroup() {
    run(async () => {
      const res = await api.assign(Number(agroup), Number(aadviser));
      setAgroup('');
      setAadviser('');
      return res;
    });
  }

  return (
    <>
      <section className="hero">
        <h1>Matching overview.</h1>
        <p>Add advisers, set how many groups each can take, assign or reassign groups, and follow every request.</p>
      </section>

      <Stats items={[
        { label: 'Open adviser seats', value: `${openSeats} of ${totalSeats}` },
        { label: 'Groups matched', value: assignments.length },
        { label: 'Requests waiting', value: pendingCount },
      ]} />

      {!loaded ? <Skeleton /> : (
        <>
          {/* ---------------- ADVISERS: create, read, update, delete ---------------- */}
          <section>
            <h2>Advisers</h2>

            <form className="card form-card" onSubmit={addAdviser}>
              <h3>Add an adviser</h3>
              <label>Name
                <input value={form.name} onChange={setF('name')} maxLength={100} required />
              </label>
              <label>Field
                <input value={form.field} onChange={setF('field')} maxLength={100} required />
              </label>
              <label>Seats (1 to 20)
                <input type="number" min="1" max="20" value={form.max_groups} onChange={setF('max_groups')} required />
              </label>
              <label>Login username
                <input value={form.username} onChange={setF('username')} minLength={3} maxLength={30} autoComplete="off" required />
              </label>
              <label>Login password
                <input type="password" value={form.password} onChange={setF('password')} minLength={6} autoComplete="new-password" required />
              </label>
              <button className="btn primary">Add adviser</button>
            </form>

            <div className="toolbar">
              <SearchBox value={qa} placeholder="Search name or field"
                onChange={(v) => { setQa(v); pagedA.setPage(1); }} />
            </div>
            {advFound.length === 0 && <Empty>No advisers found.</Empty>}
            {advFound.length > 0 && (
              <div className="card table-wrap">
                <table>
                  <thead><tr><th>Adviser</th><th>Field</th><th>Seats</th><th>Limit</th><th>Actions</th></tr></thead>
                  <tbody>
                    {pagedA.slice.map((a) => editing === a.id ? (
                      <tr key={a.id}>
                        <td><input value={draft.name} onChange={setD('name')} maxLength={100} aria-label="Name" /></td>
                        <td><input value={draft.field} onChange={setD('field')} maxLength={100} aria-label="Field" /></td>
                        <td><Seats used={Number(a.current_groups)} max={Number(a.max_groups)} /></td>
                        <td><input className="num" type="number" min="1" max="20" value={draft.max_groups} onChange={setD('max_groups')} aria-label="Seat limit" /></td>
                        <td className="actions">
                          <button className="btn primary small" onClick={() => saveEdit(a)}>Save</button>
                          <button className="btn ghost small" onClick={() => setEditing(null)}>Cancel</button>
                        </td>
                      </tr>
                    ) : (
                      <tr key={a.id}>
                        <td><strong>{a.name}</strong></td>
                        <td>{a.field}</td>
                        <td><Seats used={Number(a.current_groups)} max={Number(a.max_groups)} /></td>
                        <td>{a.max_groups}</td>
                        <td className="actions">
                          <button className="btn ghost small" onClick={() => { setEditing(a.id); setDraft({ name: a.name, field: a.field, max_groups: a.max_groups }); }}>Edit</button>
                          <button className="btn ghost small" onClick={() => removeAdviser(a)}>Delete</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pager {...pagedA} />
          </section>

          <div className="two">
            {/* ---------------- ASSIGNMENTS: create, read, update, delete ---------------- */}
            <section>
              <h2>Matched groups</h2>

              <div className="card assign-card">
                <h3>Assign a group</h3>
                {unassigned.length === 0 && <p className="muted">Every group already has an adviser.</p>}
                {unassigned.length > 0 && openAdvisers.length === 0 && <p className="muted">No adviser has an open seat.</p>}
                {unassigned.length > 0 && openAdvisers.length > 0 && (
                  <div className="row-actions">
                    <select aria-label="Group" value={agroup} onChange={(e) => setAgroup(e.target.value)}>
                      <option value="">Choose a group</option>
                      {unassigned.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                    </select>
                    <select aria-label="Adviser" value={aadviser} onChange={(e) => setAadviser(e.target.value)}>
                      <option value="">Choose an adviser</option>
                      {openAdvisers.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                    <button className="btn primary small" disabled={!agroup || !aadviser} onClick={assignGroup}>Assign</button>
                  </div>
                )}
              </div>

              {assignments.length === 0 && <Empty>No groups have an adviser yet.</Empty>}
              <ul className="list card">
                {pagedS.slice.map((s) => {
                  const target = targets[s.group_id] ?? s.adviser_id;
                  return (
                    <li key={s.id} className="row">
                      <div>
                        <strong>{s.group_name}</strong>
                        <span className="muted">Adviser: {s.adviser_name}</span>
                      </div>
                      <div className="row-actions">
                        <select aria-label={`New adviser for ${s.group_name}`} value={target}
                          onChange={(e) => setTargets({ ...targets, [s.group_id]: Number(e.target.value) })}>
                          {advisers.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                        </select>
                        <button
                          className="btn ghost small"
                          disabled={Number(target) === Number(s.adviser_id)}
                          onClick={() => run(() => api.reassign(s.group_id, Number(target)))}
                        >Reassign</button>
                        <button className="btn ghost small" onClick={() => removeAssignment(s)}>Remove</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <Pager {...pagedS} />
            </section>

            {/* ---------------- REQUESTS: read, delete (search + filter + pages) ---------------- */}
            <section>
              <h2>All requests</h2>
              <div className="toolbar">
                <SearchBox value={rq} placeholder="Search group or adviser"
                  onChange={(v) => { setRq(v); pagedR.setPage(1); }} />
                <select aria-label="Filter by status" value={rstatus}
                  onChange={(e) => { setRstatus(e.target.value); pagedR.setPage(1); }}>
                  {STATUSES.map((s) => <option key={s} value={s}>{s === 'all' ? 'All statuses' : s}</option>)}
                </select>
              </div>
              {reqFound.length === 0 && <Empty>No requests found.</Empty>}
              <ul className="list card">
                {pagedR.slice.map((r) => (
                  <li key={r.id} className="row">
                    <div>
                      <strong>{r.group_name}</strong>
                      <span className="muted">Choice {r.choice_order}: {r.adviser_name}</span>
                    </div>
                    <div className="row-actions">
                      <Status value={r.status} />
                      <button className="btn ghost small" onClick={() => run(() => api.deleteRequest(r.id))}>Delete</button>
                    </div>
                  </li>
                ))}
              </ul>
              <Pager {...pagedR} />
            </section>
          </div>
        </>
      )}
    </>
  );
}