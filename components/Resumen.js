'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { AHORA, MESES, M3, fmt, esOtros, matriz, sumaTipo, descargar, ordenCats } from '../lib/utils';
import { Barras, MovRow } from './ui';

Chart.defaults.color = '#93A1B1';
Chart.defaults.borderColor = '#2A3646';

const diffTxt = (a, b) => {
  const x = a - b;
  if (x === 0) return 'Igual que el mes anterior';
  const sg = x > 0 ? '+' : '−';
  return `${sg}${fmt(Math.abs(x))}${b ? ` (${sg}${Math.round(Math.abs(x) / b * 100)}%)` : ''} vs mes anterior`;
};

export default function Resumen({ d, abrirCargar }) {
  const AH = AHORA();
  const [anio, setAnio] = useState(AH.a);
  const [mes, setMes] = useState(String(AH.m)); // '' = todo el año
  const canvas = useRef(null);

  const mat = useMemo(() => matriz(anio, d.cats, d.movs, d.cuotas), [anio, d]);
  const matHoy = useMemo(() => matriz(AH.a, d.cats, d.movs, d.cuotas), [d]); // eslint-disable-line
  const ing = useMemo(() => sumaTipo(mat, d.cats, 'ingreso'), [mat, d.cats]);
  const gas = useMemo(() => sumaTipo(mat, d.cats, 'gasto'), [mat, d.cats]);

  // --- Inicio: qué ya cargué este mes ---
  const mh = AH.m - 1;
  const items = tipo => d.cats.filter(c => c.tipo === tipo && (c.activa || matHoy[c.id][mh] !== 0)).sort(ordenCats).map(c => ({ c, monto: matHoy[c.id][mh] }));
  const rel = l => l.filter(x => !esOtros(x.c) || x.monto !== 0);
  const ok = l => l.filter(x => x.monto !== 0).length;
  const G = items('gasto'), I = items('ingreso');
  const chips = (l, cls, tipo) => l.length
    ? <div className="chips">{l.map(x => <button key={x.c.id} className={'chip ' + cls} onClick={() => abrirCargar({ prefill: { tipo, cat: x.c } })}>{x.c.nombre}</button>)}</div>
    : <div className="pill">Ninguno</div>;

  // --- KPIs ---
  const idx = mes === '' ? null : Number(mes) - 1;
  const pick = a => idx === null ? a.reduce((x, y) => x + y, 0) : a[idx];
  const ingP = pick(ing), gasP = pick(gas), sobrante = ingP - gasP;
  const act = gas.map((g, i) => g + ing[i] > 0 ? i : -1).filter(i => i >= 0);
  const prom = act.length ? gas.reduce((a, b) => a + b, 0) / act.length : 0;

  const barras = tipo => d.cats.filter(c => c.tipo === tipo).map(c => ({ n: c.nombre, v: pick(mat[c.id]) })).filter(c => c.v > 0).sort((a, b) => b.v - a.v);

  useEffect(() => {
    const ch = new Chart(canvas.current, {
      type: 'bar',
      data: { labels: M3, datasets: [
        { label: 'Ingresos', data: ing, backgroundColor: '#3DD2AC', borderRadius: 4 },
        { label: 'Gastos', data: gas, backgroundColor: '#FF7B71', borderRadius: 4 }] },
      options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => c.dataset.label + ': ' + fmt(c.parsed.y) } } },
        scales: { y: { ticks: { callback: v => '$' + (v / 1e6).toFixed(1) + 'M' } } } },
    });
    return () => ch.destroy();
  }, [JSON.stringify(ing), JSON.stringify(gas)]); // eslint-disable-line

  const ultimos = [...d.movs].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.created_at.localeCompare(a.created_at)).slice(0, 6);

  function exportarMatriz() {
    const filas = [['Tipo', 'Categoría', ...MESES, 'Total']];
    ['gasto', 'ingreso'].forEach(t => {
      d.cats.filter(c => c.tipo === t).sort(ordenCats).forEach(c => {
        const v = mat[c.id]; const tot = v.reduce((a, b) => a + b, 0);
        if (c.activa || tot) filas.push([t, c.nombre, ...v, tot]);
      });
      const s = t === 'gasto' ? gas : ing;
      filas.push([t, 'TOTAL', ...s, s.reduce((a, b) => a + b, 0)]);
    });
    descargar(`economia-${anio}-por-categoria.csv`, filas);
  }
  function exportarMovs() {
    const filas = [['Fecha', 'Tipo', 'Categoría', 'Monto', 'Nota', 'Alumno']];
    d.movs.filter(m => m.fecha.startsWith(String(anio))).forEach(m => {
      const c = d.cats.find(x => x.id === m.categoria_id);
      filas.push([m.fecha, m.tipo, c ? c.nombre : '', m.monto, m.nota, m.alumno]);
    });
    descargar(`economia-${anio}-movimientos.csv`, filas);
  }

  const lista = (t, tipo, l) => (<>
    <h3>{t} sin cargar (en $0)</h3>{chips(rel(l).filter(x => x.monto === 0).map(x => x.c), 'no', tipo)}
    <h3>{t} ya cargados</h3>{chips(l.filter(x => x.monto !== 0).map(x => x.c), 'ok', tipo)}
  </>);

  return (
    <section>
      <details className="card" open>
        <summary>{MESES[AH.m - 1]}: gastos {ok(G)}/{rel(G).length} · ingresos {ok(I)}/{rel(I).length} cargados</summary>
        {lista('Gastos', 'gasto', G)}
        {lista('Ingresos', 'ingreso', I)}
      </details>

      <div className="card" style={{ padding: 12 }}>
        <div className="row2">
          <select aria-label="Año" value={anio} onChange={e => setAnio(Number(e.target.value))}>{d.anios.map(a => <option key={a}>{a}</option>)}</select>
          <select aria-label="Período" value={mes} onChange={e => setMes(e.target.value)}>
            <option value="">Todo el año</option>{MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </div>
      </div>

      <div className="kpis">
        <div className="kpi"><small>Ingresos</small><b className="ingreso-c">{fmt(ingP)}</b><small>{idx > 0 ? diffTxt(ing[idx], ing[idx - 1]) : ''}</small></div>
        <div className="kpi"><small>Gastos</small><b className="gasto-c">{fmt(gasP)}</b><small>{idx > 0 ? diffTxt(gas[idx], gas[idx - 1]) : ''}</small></div>
        <div className="kpi"><small>Sobrante</small><b className={sobrante >= 0 ? 'ingreso-c' : 'gasto-c'}>{fmt(sobrante)}</b></div>
        <div className="kpi"><small>Gasto promedio mensual</small><b>{fmt(prom)}</b></div>
      </div>

      <div className="card"><h2>Gastos por categoría</h2><Barras items={barras('gasto')} color="#FF7B71" /></div>
      <div className="card"><h2>Ingresos por fuente</h2><Barras items={barras('ingreso')} color="#3DD2AC" /></div>
      <div className="card"><h2>Mes a mes</h2><div style={{ height: 230 }}><canvas ref={canvas} /></div></div>
      <div className="card"><h2>Últimos cargados</h2>
        {ultimos.length ? ultimos.map(m => <MovRow key={m.id} m={m} cats={d.cats} onClick={() => abrirCargar({ edit: { kind: 'mov', item: m } })} />) : <div className="empty">Todavía no cargaste nada.</div>}
      </div>
      <div className="card"><h2>⬇️ Exportar {anio} (abre en Excel)</h2>
        <div className="row2"><button className="btn sec" style={{ marginTop: 0 }} onClick={exportarMatriz}>Por categoría y mes</button>
          <button className="btn sec" style={{ marginTop: 0 }} onClick={exportarMovs}>Todos los movimientos</button></div>
      </div>
    </section>
  );
}
