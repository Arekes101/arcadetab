import { useId, useState } from 'react';
import { formatNumber } from '../utils/format';

export interface Datum { label: string; full: string; value: number }

/** Rounds the axis up to 1, 2, 5 or 10 times a power of ten; never below 4, so half-steps stay whole. */
function niceMax(value: number): number {
  if (value <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(value));
  return ([1, 2, 5, 10].find((m) => m * power >= value) ?? 10) * power;
}

function DataTable({ data, unit }: { data: Datum[]; unit: string }) {
  return (
    <details className="chart-table">
      <summary>View as table</summary>
      <table>
        <thead><tr><th scope="col">When</th><th scope="col">{unit}</th></tr></thead>
        <tbody>{data.map((d, i) => <tr key={i}><td>{d.full}</td><td>{formatNumber(d.value)}</td></tr>)}</tbody>
      </table>
    </details>
  );
}

const Axis = ({ max }: { max: number }) => (
  <div className="chart-axis" aria-hidden="true">
    {[max, max / 2, 0].map((tick) => <span key={tick}>{formatNumber(tick)}</span>)}
  </div>
);

/** One series per chart, so the panel title names it and no legend is needed. */
export function BarChart({ data, unit, tone, label }: { data: Datum[]; unit: string; tone: 'violet' | 'cyan'; label: string }) {
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(...data.map((d) => d.value)));
  return (
    <div className="chart">
      <div className="chart-plot">
        <Axis max={max} />
        <div className={`bars bars-${tone}`} role="img" aria-label={label} onPointerLeave={() => setActive(null)}>
          {data.map((d, i) => (
            <div key={i} className={`bar-slot${active === i ? ' is-active' : ''}`} onPointerEnter={() => setActive(i)}>
              <span className="bar" style={{ height: `${(d.value / max) * 100}%` }} />
              {active === i && (
                <span className={`chart-tip${i > data.length / 2 ? ' to-left' : ''}`}>
                  <strong>{formatNumber(d.value)}</strong> {unit}<br />{d.full}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="chart-labels" aria-hidden="true">
        {data.map((d, i) => <span key={i}>{(data.length - 1 - i) % 2 === 0 ? d.label : ''}</span>)}
      </div>
      <DataTable data={data} unit={unit} />
    </div>
  );
}

export function LineChart({ data, unit, label }: { data: Datum[]; unit: string; label: string }) {
  const [active, setActive] = useState<number | null>(null);
  const clip = useId();
  const max = niceMax(Math.max(...data.map((d) => d.value)));
  const x = (i: number) => (data.length > 1 ? (i / (data.length - 1)) * 100 : 50);
  const y = (v: number) => 100 - (v / max) * 100;
  const shown = active ?? data.length - 1;
  return (
    <div className="chart">
      <div className="chart-plot">
        <Axis max={max} />
        <div
          className="line"
          role="img"
          aria-label={label}
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const at = Math.round(((e.clientX - box.left) / box.width) * (data.length - 1));
            setActive(Math.min(data.length - 1, Math.max(0, at)));
          }}
          onPointerLeave={() => setActive(null)}
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" id={clip}>
            <polyline points={data.map((d, i) => `${x(i)},${y(d.value)}`).join(' ')} vectorEffect="non-scaling-stroke" />
          </svg>
          {active !== null && <span className="crosshair" style={{ left: `${x(active)}%` }} />}
          <span className="dot" style={{ left: `${x(shown)}%`, top: `${y(data[shown]!.value)}%` }} />
          <span className={`chart-tip${shown > data.length / 2 || data.length === 1 ? ' to-left' : ''}`} style={{ left: `${x(shown)}%` }}>
            <strong>{formatNumber(data[shown]!.value)}</strong> {unit}<br />{data[shown]!.full}
          </span>
        </div>
      </div>
      <DataTable data={data} unit={unit} />
    </div>
  );
}
