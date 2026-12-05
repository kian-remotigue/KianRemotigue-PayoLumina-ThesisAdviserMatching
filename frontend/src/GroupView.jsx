import { useEffect, useState } from 'react';
import { api, makeRunner } from './api.js';
import { Seats, Status, Empty, Stats, Skeleton, SearchBox, usePaged, Pager } from './ui.jsx';

export default function GroupView({ notify }) {
  const [advisers, setAdvisers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [assignment, setAssignment] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [q, setQ] = useState('');

  async function load() {
    const [a, r, s] = await Promise.all([api.advisers(), api.requests(), api.assignments()]);
    setAdvisers(a);
    setRequests(r);
    setAssignment(s[0] || null);
  }
  useEffect(() => {
    load().catch((e) => notify('error', e.message)).finally(() => setLoaded(true));
  }, []);
  const run = makeRunner(notify, load);

  const pending = requests.filter((r) => r.status === 'pending');
  const history = requests.filter((r) => r.status !== 'pending');
  const freeOrders = [1, 2, 3].filter((n) => !pending.some((r) => Number(r.choice_order) === n));
  const nextOrder = freeOrders[0]; // a new request always takes the lowest free choice number
  const requestedIds = pending.map((r) => Number(r.adviser_id));

  // Full advisers are hidden. PHP also refuses a request to a full adviser.
  const open = advisers.filter((a) => Number(a.slots_left) > 0);
  const hiddenCount = advisers.length - open.length;
  const found = open.filter((a) => `${a.name} ${a.field}`.toLowerCase().includes(q.trim().toLowerCase()));
  const paged = usePaged(found);

  return (
    <>
      {assignment ? (
        <section className="hero matched">
          <h1>You are matched with {assignment.adviser_name}.</h1>
          <p>Your other requests were cancelled automatically. Contact your adviser to plan your first meeting.</p>
        </section>
      ) : (
        <section className="hero">
          <h1>Choose up to three advisers.</h1>
          <p>Add them in the order you prefer. The first adviser to accept becomes yours.</p>
        </section>
      )}

      <Stats items={[
        { label: 'Requests sent', value: `${pending.length} of 3` },
        { label: 'Advisers with open seats', value: `${open.length} of ${advisers.length}` },
        { label: 'Your status', value: assignment ? 'Matched' : 'Looking for an adviser' },
      ]} />

      {!loaded ? <Skeleton /> : (
        <>
          {!assignment && (
            <section>
              <h2>Your shortlist</h2>
              <div className="slots">
                {[1, 2, 3].map((n) => {
                  const r = pending.find((x) => Number(x.choice_order) === n);
                  return (
                    <div key={n} className={r ? 'slot filled' : 'slot'}>
                      <span className="slot-num">{n}</span>
                      {r ? (
                        <>
                          <strong>{r.adviser_name}</strong>
                          <Status value="pending" />
                          <button className="btn ghost small" onClick={() => run(() => api.respond(r.id, 'withdraw'))}>Withdraw</button>
                        </>
                      ) : (
                        <span className="muted">Choice {n} is open</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section>
            <div className="section-head">
              <h2>Advisers</h2>
              <SearchBox value={q} placeholder="Search name or field"
                onChange={(v) => { setQ(v); paged.setPage(1); }} />
            </div>
            {hiddenCount > 0 && <p className="hint note">{hiddenCount} adviser(s) with no open seats are hidden.</p>}
            {open.length === 0 && <Empty>All advisers are full right now. Please ask the coordinator.</Empty>}
            {open.length > 0 && found.length === 0 && <Empty>No adviser matches your search.</Empty>}
            <div className="cards">
              {paged.slice.map((a) => {
                const already = requestedIds.includes(Number(a.id));
                let label = `Add as choice ${nextOrder}`;
                if (already) label = 'On your shortlist';
                else if (!freeOrders.length) label = 'Shortlist is full';
                return (
                  <article key={a.id} className="adviser">
                    <div className="adviser-top">
                      <span className="chip">{a.field}</span>
                      <h3>{a.name}</h3>
                    </div>
                    <div className="adviser-seats">
                      <Seats used={Number(a.current_groups)} max={Number(a.max_groups)} />
                      <span>{a.slots_left} of {a.max_groups} seats open</span>
                    </div>
                    <button
                      className="btn primary block"
                      disabled={!!assignment || already || !freeOrders.length}
                      onClick={() => run(() => api.sendRequest(a.id, nextOrder))}
                    >{label}</button>
                  </article>
                );
              })}
            </div>
            <Pager {...paged} />
          </section>

          {history.length > 0 && (
            <section>
              <h2>Past requests</h2>
              <ul className="list card">
                {history.map((r) => (
                  <li key={r.id} className="row">
                    <span>Choice {r.choice_order}: <strong>{r.adviser_name}</strong></span>
                    <div className="row-actions">
                      <Status value={r.status} />
                      {r.status !== 'accepted' && (
                        <button className="btn ghost small" onClick={() => run(() => api.deleteRequest(r.id))}>Delete</button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </>
  );
}