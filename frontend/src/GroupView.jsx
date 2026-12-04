import { useEffect, useState } from 'react';
import { api, makeRunner } from './api.js';
import { Seats, Status, Empty, Stats, Skeleton } from './ui.jsx';

export default function GroupView({ notify }) {
  const [advisers, setAdvisers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [assignment, setAssignment] = useState(null);
  const [loaded, setLoaded] = useState(false);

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
  const openAdvisers = advisers.filter((a) => Number(a.slots_left) > 0).length;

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
        { label: 'Advisers with open seats', value: `${openAdvisers} of ${advisers.length}` },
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
              <span className="muted">{openAdvisers} with open seats</span>
            </div>
            {advisers.length === 0 && <Empty>No advisers have been added yet. Ask the coordinator to add them.</Empty>}
            <div className="cards">
              {advisers.map((a) => {
                const full = Number(a.slots_left) <= 0;
                const already = requestedIds.includes(Number(a.id));
                let label = `Add as choice ${nextOrder}`;
                if (already) label = 'On your shortlist';
                else if (!freeOrders.length) label = 'Shortlist is full';
                return (
                  <article key={a.id} className={full ? 'adviser full' : 'adviser'}>
                    <div className="adviser-top">
                      <span className="chip">{a.field}</span>
                      <h3>{a.name}</h3>
                    </div>
                    <div className="adviser-seats">
                      <Seats used={Number(a.current_groups)} max={Number(a.max_groups)} />
                      <span>{full ? 'No seats left' : `${a.slots_left} of ${a.max_groups} seats open`}</span>
                    </div>
                    <button
                      className="btn primary block"
                      disabled={!!assignment || already || !freeOrders.length}
                      onClick={() => run(() => api.sendRequest(a.id, nextOrder))}
                    >{label}</button>
                    {full && !assignment && <p className="hint">This adviser is full, so a request may be declined.</p>}
                  </article>
                );
              })}
            </div>
          </section>

          {history.length > 0 && (
            <section>
              <h2>Past requests</h2>
              <ul className="list card">
                {history.map((r) => (
                  <li key={r.id} className="row">
                    <span>Choice {r.choice_order}: <strong>{r.adviser_name}</strong></span>
                    <Status value={r.status} />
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