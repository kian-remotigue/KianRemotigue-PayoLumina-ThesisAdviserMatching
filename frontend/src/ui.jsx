// Small shared pieces.

// One avatar per seat an adviser has. A dark avatar with a person = taken, dashed = open.
export function Seats({ used, max }) {
  return (
    <span className="seats" role="img" aria-label={`${used} of ${max} seats taken`}>
      {Array.from({ length: max }, (_, i) => (
        <i key={i} className={i < used ? 'seat taken' : 'seat'} />
      ))}
    </span>
  );
}

// The logo is a tiny seating chart: three taken, one open.
export function Logo() {
  return (
    <span className="logo" aria-hidden="true">
      <i className="taken" /><i className="taken" /><i className="taken" /><i />
    </span>
  );
}

export function Status({ value }) {
  return <span className={`status ${value}`}>{value}</span>;
}

export function Empty({ children }) {
  return <p className="empty">{children}</p>;
}

// "G1" from "Group 1 - Alpha", "DS" from "Dr. Santos"
export function initials(name = '') {
  return name.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
}

// A summary strip under the page heading: [{ label, value }, ...]
export function Stats({ items }) {
  return (
    <dl className="stats">
      {items.map((i) => (
        <div className="stat" key={i.label}>
          <dt>{i.label}</dt>
          <dd>{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

// Grey placeholder cards while the first data is loading
export function Skeleton() {
  return (
    <div className="cards" aria-busy="true" aria-label="Loading">
      {[0, 1, 2].map((i) => <div key={i} className="skeleton" />)}
    </div>
  );
}