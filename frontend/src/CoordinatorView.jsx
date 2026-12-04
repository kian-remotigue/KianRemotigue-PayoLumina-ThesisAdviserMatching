import { useEffect, useState } from 'react';
import { api, makeRunner } from './api.js';
import { Seats, Status, Empty, Stats, Skeleton } from './ui.jsx';

export default function CoordinatorView({ notify }) {
  const [advisers, setAdvisers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [requests, setRequests] = useState([]);
  const [limits, setLimits] = useState({});   // adviser id -> typed limit
  const [targets, setTargets] = useState({}); // group id -> chosen adviser id
  const [loaded, setLoaded] = useState(false);

  async function load() {
    const [a, s, r] = await Promise.all([api.advisers(), api.assignments(), api.requests()]);
    setAdvisers(a);
    setAssignments(s);
    setRequests(r);
    setLimits(Object.fromEntries(a.map((x) => [x.id, x.max_groups])));
  }
  useEffect(() => {
    load().catch((e) => notify('error', e.message)).finally(() => setLoaded(true));
  }, []);
  const run = makeRunner(notify, load);

  const totalSeats = advisers.reduce((n, a) => n + Number(a.max_groups), 0);
  const openSeats = advisers.reduce((n, a) => n + Math.max(0, Number(a.slots_left)), 0);
  const pendingCount = requests.filter((r) => r.status === 'pending').length;

  return (
    <>
      <section className="hero">
        <h1>Matching overview.</h1>
        <p>Set how many groups each adviser can take, reassign groups, and follow every request.</p>
      </section>

      <Stats items={[
        { label: 'Open adviser seats', value: `${openSeats} of ${totalSeats}` },
        { label: 'Groups matched', value: assignments.length },
        { label: 'Requests waiting', value: pendingCount },
      ]} />

      {!loaded ? <Skeleton /> : (
        <>
          <section>
            <h2>Advisers and limits</h2>
            <div className="card table-wrap">
              <table>
                <thead><tr><th>Adviser</th><th>Field</th><th>Seats</th><th>Limit</th><th></th></tr></thead>
                <tbody>
                  {advisers.map((a) => (
                    <tr key={a.id}>
                      <td><strong>{a.name}</strong></td>
                      <td>{a.field}</td>
                      <td><Seats used={Number(a.current_groups)} max={Number(a.max_groups)} /></td>
                      <td>
                        <input
                          className="num" type="number" min="1" aria-label={`Seat limit for ${a.name}`}
                          value={limits[a.id] ?? a.max_groups}
                          onChange={(e) => setLimits({ ...limits, [a.id]: e.target.value })}
                        />
                      </td>
                      <td>
                        <button
                          className="btn primary small"
                          disabled={Number(limits[a.id]) === Number(a.max_groups)}
                          onClick={() => run(() => api.setLimit(a.id, Number(limits[a.id])))}
                        >Save limit</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="two">
            <section>
              <h2>Matched groups</h2>
              {assignments.length === 0 && <Empty>No groups have an adviser yet.</Empty>}
              <ul className="list card">
                {assignments.map((s) => {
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
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section>
              <h2>All requests</h2>
              {requests.length === 0 && <Empty>No requests yet.</Empty>}
              <ul className="list card">
                {requests.map((r) => (
                  <li key={r.id} className="row">
                    <div>
                      <strong>{r.group_name}</strong>
                      <span className="muted">Choice {r.choice_order}: {r.adviser_name}</span>
                    </div>
                    <Status value={r.status} />
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </>
  );
}