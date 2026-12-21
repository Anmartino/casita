'use client';
import { useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { AHORA, MESES, fmt, matriz, pad, parseMonto, hoy, ordenCats } from '../lib/utils';
import { MovRow } from './ui';

export default function Movimientos({ d, reload, toast, abrirCargar, upsertPago }) {
  const AH = AHORA();
  const [anio, setAnio] = useState(AH.a);
  const [mes, setMes] = useState(AH.m);
  const [vt, setVt] = useState('gasto');
  const [evo, setEvo] = useState('');
  const [cgNombre, setCgNombre] = useState('');
  const [cgTipo, setCgTipo] = useState('gasto');

  const mat = useMemo(() => matriz(anio, d.cats, d.movs, d.cuotas), [anio, d]);
  const pagoDe = id => d.pagos.find(p => p.anio === anio && p.mes === mes && p.categoria_id === id);
  const filas = tipo => d.cats.filter(c => c.tipo === tipo && (c.activa || mat[c.id][mes - 1] !== 0)).sort(ordenCats).map(c => {
    const pg = pagoDe(c.id);
    return { c, monto: mat[c.id][mes - 1], pagado: !!(pg && pg.pagado), nota: pg ? pg.nota : '' };
  });
  const rows = filas(vt);
  const verbo = vt === 'gasto' ? 'pagados' : 'cobrados';
  const base = c => ({ anio, mes, categoria_id: c.id });

  const marcar = (r, pagado) => upsertPago({ ...base(r.c), pagado, nota: r.nota });
  const nota = r => {
    const v = prompt(`Nota para "${r.c.nombre}" en ${MESES[mes - 1]}:`, r.nota || '');
    if (v !== null) upsertPago({ ...base(r.c), pagado: r.pagado, nota: v.trim() });
  };
  async function ajustar(r) {
    const v = prompt(`Total de "${r.c.nombre}" en ${MESES[mes - 1]} (reemplaza el monto actual):`, String(r.monto).replace('.', ','));
    if (v === null) return;
    const n = parseMonto(v);
    if (isNaN(n) || n < 0) return toast('Monto inválido', true);
    const delta = Math.round((n - r.monto) * 100) / 100;
    if (!delta) return;
    const esMesActual = anio === AH.a && mes === AH.m;
    const fecha = esMesActual ? hoy() : `${anio}-${pad(mes)}-01`;
    const { error } = await supabase.from('movimientos').insert({ fecha, tipo: r.c.tipo, categoria_id: r.c.id, monto: delta, nota: 'Ajuste de total' });
    if (error) return toast(error.message, true);
    toast('Monto actualizado'); reload();
  }

  async function copiar() {
    const bloque = (t, tit, v) => {
      const r = filas(t);
      return `${tit} (${r.filter(x => x.pagado).length}/${r.length} ${v})\n` +
        r.map(x => `${x.pagado ? '✅' : '⬜'} ${x.c.nombre}: ${fmt(x.monto)}${x.nota ? ' — ' + x.nota : ''}`).join('\n') +
        `\nTotal: ${fmt(r.reduce((a, x) => a + x.monto, 0))}`;
    };
    const txt = `Economía Yerbal — ${MESES[mes - 1]} ${anio}\n\n${bloque('gasto', 'GASTOS', 'pagados')}\n\n${bloque('ingreso', 'INGRESOS', 'cobrados')}`;
    try { await navigator.clipboard.writeText(txt); toast('Copiado 📋'); }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (_) {}
      ta.remove(); toast(ok ? 'Copiado 📋' : 'No pude copiar automáticamente', !ok);
    }
  }

  // Evolución por categoría
  const catEvo = d.cats.find(c => c.id === evo);
  const meses = catEvo ? mat[catEvo.id] : null;
  const maxE = meses ? Math.max(...meses, 1) : 1;
  const totE = meses ? meses.reduce((a, b) => a + b, 0) : 0;
  const actE = meses ? meses.filter(x => x > 0).length : 0;

  // Movimientos del mes (cargados desde la app)
  const prefijo = `${anio}-${pad(mes)}`;
  const lista = d.movs.filter(m => m.tipo === vt && m.fecha.startsWith(prefijo)).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.created_at.localeCompare(a.created_at));

  // Categorías
  async function agregarCat() {
    const nombre = cgNombre.trim();
    if (!nombre) return toast('Escribí el nombre', true);
    const igual = d.cats.find(c => c.tipo === cgTipo && c.nombre.toLowerCase() === nombre.toLowerCase());
    let r;
    if (igual) {
      if (igual.activa) return toast('Ya existe esa categoría', true);
      r = await supabase.from('categorias').update({ activa: true }).eq('id', igual.id);
    } else {
      const delTipo = d.cats.filter(c => c.tipo === cgTipo && !c.es_tarjeta);
      const orden = delTipo.reduce((a, c) => Math.max(a, c.orden), 0) + 1;
      r = await supabase.from('categorias').insert({ tipo: cgTipo, nombre, orden });
    }
    if (r.error) return toast(r.error.message, true);
    setCgNombre(''); toast(igual ? 'Categoría restaurada' : 'Categoría agregada'); reload();
  }
  async function cambiarActiva(c, activa) {
    if (!activa && !confirm(`¿Quitar "${c.nombre}"? Se oculta de la app; su historial queda guardado y la podés restaurar.`)) return;
    const { error } = await supabase.from('categorias').update({ activa }).eq('id', c.id);
    if (error) return toast(error.message, true);
    toast(activa ? 'Categoría restaurada' : 'Categoría quitada'); reload();
  }

  return (
    <section>
      <div className="card">
        <div className="filters">
          <select aria-label="Año" value={anio} onChange={e => setAnio(Number(e.target.value))}>{d.anios.map(a => <option key={a}>{a}</option>)}</select>
          <select aria-label="Mes" value={mes} onChange={e => setMes(Number(e.target.value))}>{MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
        </div>
        <div className="seg">
          <button className={'gasto' + (vt === 'gasto' ? ' on' : '')} onClick={() => setVt('gasto')}>Gastos</button>
          <button className={'ingreso' + (vt === 'ingreso' ? ' on' : '')} onClick={() => setVt('ingreso')}>Ingresos</button>
        </div>
        <div className="sumbar"><span>{rows.filter(r => r.pagado).length} de {rows.length} {verbo}</span><span>{fmt(rows.reduce((a, r) => a + r.monto, 0))}</span></div>
        {rows.map(r => (
          <div key={r.c.id} className={'cat' + (r.pagado ? ' ok' : '')}>
            <input type="checkbox" checked={r.pagado} onChange={e => marcar(r, e.target.checked)} aria-label={`${verbo}: ${r.c.nombre}`} />
            <div className="nm"><span className="nmt">{r.c.nombre}</span><small className="nt">{r.nota}</small></div>
            <button className={'note' + (r.nota ? ' has' : '')} aria-label={'Nota de ' + r.c.nombre} onClick={() => nota(r)}>📝</button>
            <button className={'amt' + (r.monto === 0 ? ' zero' : '')} onClick={() => ajustar(r)}>{fmt(r.monto)}</button>
            <button className="plus" aria-label={'Cargar en ' + r.c.nombre} onClick={() => abrirCargar({ prefill: { tipo: r.c.tipo, cat: r.c } })}>＋</button>
          </div>
        ))}
        <button className="btn sec" onClick={copiar}>📋 Copiar al portapapeles</button>
      </div>

      <div className="card"><h2>📈 Evolución por categoría</h2>
        <select aria-label="Categoría" value={evo} onChange={e => setEvo(e.target.value)}>
          <option value="">Elegí una categoría…</option>
          {['gasto', 'ingreso'].map(t => <optgroup key={t} label={t === 'gasto' ? 'Gastos' : 'Ingresos'}>
            {d.cats.filter(c => c.tipo === t).sort(ordenCats).map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</optgroup>)}
        </select>
        {meses && <div style={{ marginTop: 8 }}>
          <div className="sumbar"><span>Total {anio}</span><span>{fmt(totE)}</span></div>
          <div className="pill">Promedio de los meses con monto: {fmt(actE ? totE / actE : 0)}</div>
          {meses.map((x, i) => (
            <div className="bar" key={i}><div className="top"><span>{MESES[i]}</span><b>{fmt(x)}</b></div>
              <div className="track"><div className="fill" style={{ width: (x / maxE * 100) + '%', background: catEvo.tipo === 'gasto' ? '#FF7B71' : '#3DD2AC' }} /></div></div>))}
        </div>}
      </div>

      <div className="card"><h2>Cargados este mes</h2>
        {lista.length ? lista.map(m => <MovRow key={m.id} m={m} cats={d.cats} onClick={() => abrirCargar({ edit: { kind: 'mov', item: m } })} />) : <div className="empty">Nada cargado este mes.</div>}
      </div>

      <details className="card"><summary>⚙️ Categorías</summary>
        <div style={{ marginTop: 10 }}>
          {['gasto', 'ingreso'].map(t => (<div key={t}><h3>{t === 'gasto' ? 'Gastos' : 'Ingresos'}</h3>
            {d.cats.filter(c => c.tipo === t).sort(ordenCats).map(c => (
              <div key={c.id} className="mov" style={{ cursor: 'default', opacity: c.activa ? 1 : .55 }}>
                <div className="t">{c.nombre}{!c.activa && <span className="pill"> (quitada)</span>}</div>
                {c.es_tarjeta ? <span className="pill">🔒 la usan las cuotas</span>
                  : <button className="chip" onClick={() => cambiarActiva(c, !c.activa)}>{c.activa ? 'Quitar' : 'Restaurar'}</button>}
              </div>))}
          </div>))}
          <label htmlFor="cg">Agregar categoría</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: 8 }}>
            <select value={cgTipo} onChange={e => setCgTipo(e.target.value)} style={{ width: 'auto' }}><option value="gasto">Gasto</option><option value="ingreso">Ingreso</option></select>
            <input id="cg" placeholder="Ej: 🐶 Veterinaria" maxLength={40} value={cgNombre} onChange={e => setCgNombre(e.target.value)} />
            <button className="chip" style={{ padding: '10px 16px' }} onClick={agregarCat}>Agregar</button>
          </div>
          <div className="pill" style={{ marginTop: 8 }}>Al quitar una categoría se oculta, pero su historial y los totales quedan intactos.</div>
        </div>
      </details>
    </section>
  );
}
