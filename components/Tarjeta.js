'use client';
import { AHORA, MESES, M3, fmt, fmt2, ymIdx, cuotasDelMes } from '../lib/utils';

export default function Tarjeta({ d, abrirCargar }) {
  const AH = AHORA();
  const base = ymIdx(AH.a, AH.m);
  const T = p => p.tarjeta || 'Sin tarjeta';
  const tot = l => l.reduce((a, x) => a + Number(x.p.valor), 0);

  let pend = 0; const por = {};
  for (let i = 0; i < 72; i++) cuotasDelMes(d.cuotas, base + i).forEach(x => {
    const k = T(x.p); por[k] = por[k] || { mes: 0, pend: 0 };
    por[k].pend += Number(x.p.valor); if (i === 0) por[k].mes += Number(x.p.valor); pend += Number(x.p.valor);
  });
  const nombres = Object.keys(por).sort();

  const ord = [...d.cuotas].sort((a, b) => (ymIdx(b.anio_inicio, b.mes_inicio) + b.cuotas) - (ymIdx(a.anio_inicio, a.mes_inicio) + a.cuotas));
  const grupos = {}; ord.forEach(p => { (grupos[T(p)] = grupos[T(p)] || []).push(p); });
  const editar = p => abrirCargar({ edit: { kind: 'cuota', item: p } });

  return (
    <section>
      <div className="kpis">
        <div className="kpi"><small>Este mes</small><b className="tarjeta-c">{fmt(tot(cuotasDelMes(d.cuotas, base)))}</b></div>
        <div className="kpi"><small>Pendiente total en cuotas</small><b>{fmt(pend)}</b></div>
      </div>

      <div className="card"><h2>Por tarjeta</h2>
        {nombres.length ? nombres.map(n => (
          <div key={n} className="mov" style={{ cursor: 'default' }}>
            <div><div className="t">💳 {n}</div><div className="s">Este mes {fmt(por[n].mes)}</div></div>
            <div className="m">{fmt(por[n].pend)}<div className="s">pendiente</div></div>
          </div>)) : <div className="empty">Sin cuotas activas.</div>}
      </div>

      <div className="card"><h2>Cuotas por mes</h2>
        {Array.from({ length: 12 }, (_, i) => {
          const idx = base + i, l = cuotasDelMes(d.cuotas, idx), y = Math.floor(idx / 12), m = idx % 12, g = {};
          l.forEach(x => { g[T(x.p)] = (g[T(x.p)] || 0) + Number(x.p.valor); });
          return (
            <details className="mes" key={idx} open={i === 0}>
              <summary><b>{MESES[m]} {y}</b> <span className="pill">{l.length} {l.length === 1 ? 'cuota' : 'cuotas'}</span>
                <span style={{ float: 'right', marginRight: 18 }} className="tarjeta-c"><b>{fmt(tot(l))}</b></span></summary>
              <div className="mbody">
                {l.length ? (<>
                  <div className="chips" style={{ marginBottom: 6 }}>{Object.keys(g).sort().map(k => <span key={k} className="chip" style={{ cursor: 'default' }}>{k} {fmt(g[k])}</span>)}</div>
                  {l.map(x => (
                    <div key={x.p.id} className="mov" style={{ cursor: 'default' }}>
                      <div><div className="t">{x.p.descripcion}</div><div className="s">Cuota {x.k}/{x.p.cuotas} · {T(x.p)}</div></div>
                      <div className="m">{fmt2(x.p.valor)}</div>
                    </div>))}
                </>) : <div className="pill" style={{ padding: '6px 0' }}>Sin cuotas este mes.</div>}
              </div>
            </details>);
        })}
      </div>

      <div className="card"><h2>Compras en cuotas</h2>
        {ord.length ? Object.keys(grupos).sort().map(n => {
          const pr = por[n] || { mes: 0, pend: 0 };
          return (
            <div className="tgrp" key={n}>
              <div className="thead"><span>💳 {n}</span><span className="pill">Este mes {fmt(pr.mes)} · Pendiente {fmt(pr.pend)}</span></div>
              <div className="mbody">
                {grupos[n].map(p => {
                  const k = base - ymIdx(p.anio_inicio, p.mes_inicio) + 1;
                  const est = k > p.cuotas ? 'Finalizada' : k < 1 ? `Empieza ${M3[p.mes_inicio - 1]} ${p.anio_inicio}` : `Cuota ${k}/${p.cuotas}`;
                  return (
                    <div key={p.id} className="mov" style={{ opacity: k > p.cuotas ? .55 : 1 }} onClick={() => editar(p)}>
                      <div><div className="t">{p.descripcion}</div><div className="s">{p.cuotas} × {fmt2(p.valor)} · desde {M3[p.mes_inicio - 1]} {p.anio_inicio}</div></div>
                      <div className="m">{fmt(p.total)}<div className="s">{est}</div></div>
                    </div>);
                })}
              </div>
            </div>);
        }) : <div className="empty">Todavía no cargaste compras en cuotas. Usá ＋ y elegí "💳 Cuotas".</div>}
      </div>
    </section>
  );
}
