import { fmt, fechaCorta } from '../lib/utils';

export function MovRow({ m, cats, onClick }) {
  const c = cats.find(x => x.id === m.categoria_id);
  return (
    <div className="mov" onClick={onClick}>
      <div>
        <div className="t">{c ? c.nombre : '—'}{m.alumno ? ' · ' + m.alumno : ''}</div>
        <div className="s">{fechaCorta(m.fecha)}{m.nota ? ' · ' + m.nota : ''}</div>
      </div>
      <div className={'m ' + m.tipo + '-c'}>{m.tipo === 'gasto' ? '−' : '+'}{fmt(Math.abs(m.monto))}</div>
    </div>
  );
}

export function Barras({ items, color }) {
  const tot = items.reduce((a, c) => a + c.v, 0);
  const max = items[0] ? items[0].v : 1;
  if (!items.length) return <div className="empty">Sin datos en este período.</div>;
  return items.map(c => (
    <div className="bar" key={c.n}>
      <div className="top"><span>{c.n}</span><span><b>{fmt(c.v)}</b> <span className="pill">{Math.round(c.v / tot * 100)}%</span></span></div>
      <div className="track"><div className="fill" style={{ width: (c.v / max * 100) + '%', background: color }} /></div>
    </div>
  ));
}
