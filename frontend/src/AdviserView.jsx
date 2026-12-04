import { useEffect, useState } from 'react';
import { api, makeRunner } from './api.js';
import { Seats, Status, Empty, Stats, Skeleton } from './ui.jsx';

export default function AdviserView({ user, notify }) {
  const [advisers, setAdvisers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loaded, setLoaded] = useState(false);

  async function load() {
    const [a, r, s] = await Promise.all([api.advisers(), api.requests(), api.assignments()]);
    setAdvisers(a);
    setRequests(r);
    setAssignments(s);
  }
  useEffect(() => {
    load().catch((e) => notify('error', e.message)).finally(() => setLoaded(true));
  }, []);
  const run = makeRunner(notify, load);

  // the API only returns this adviser's requests; the seat count comes from the advisers list
  const me = advisers.find((a) => a.name === user.name);
  const pending = requests.filter((r) => r.status === 'pending');
  const history = requests.filter((r) => r.status !== 'pending');
  const full = me && Number(me.slots_left) <= 0;

  return (
    <>
      <section className={full ? 'hero full-hero' : 'hero'}>
        <h1>{full ? 'Your seats are full.' : 'Groups are asking for you.'}</h1>
        <div className="hero-seats">
          {me && <Seats used={Number(me.current_groups)} max={Number(me.max_groups)} />}
          <p>
            {full
              ? 'You cannot accept more groups unless the coordinator raises your limit.'
              : me ? `${me.slots_left} of ${me.max_groups} seats open in ${me.field}.` : ''}
          </p>
        </div>
      </section>

      <Stats items={[
        { label: 'Open seats', value: me ? `${me.slots_left} of ${me.max_groups}` : '-' },
        { label: 'Groups you advise', value: assignments.length },
        { label: 'Requests waiting', value: pending.length },
      ]} />

      {!loaded ? <Skeleton /> : (
        <>
          <section>
            <h2>Waiting for your answer</h2>
            {pending.length === 0 && <Empty>No pending requests right now. New ones will appear here.</Empty>}
            <div className="cards">
              {pending.map((r) => (
                <article key={r.id} className="adviser">
                  <div className="adviser-top">
                    <span className="chip">You are their choice {r.choice_order}</span>
                    <h3>{r.group_name}</h3>
                  </div>
                  <div className="btn-pair">
                    <button className="btn primary" onClick={() => run(() => api.respond(r.id, 'accept'))}>Accept</button>
                    <button className="btn ghost" onClick={() => run(() => api.respond(r.id, 'decline'))}>Decline</button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <div className="two">
            <section>
              <h2>Your groups</h2>
              {assignments.length === 0 && <Empty>No groups assigned yet.</Empty>}
              <ul className="list card">
                {assignments.map((s) => <li key={s.id} className="row"><strong>{s.group_name}</strong></li>)}
              </ul>
            </section>
            {history.length > 0 && (
              <section>
                <h2>Past requests</h2>
                <ul className="list card">
                  {history.map((r) => (
                    <li key={r.id} className="row"><span>{r.group_name}</span><Status value={r.status} /></li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </>
      )}
    </>
  );
}