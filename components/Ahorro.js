'use client';
import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { fmt, fechaCorta, hoy, parseMonto } from '../lib/utils';

export default function Ahorro({ d, reload, toast }) {
  const [edit, setEdit] = useState(null);
  const [tipo, setTipo] = useState('ahorro');
  const [monto, setMonto] = useState('');
  const [cuenta, setCuenta] = useState(d.cuentas[0] ? d.cuentas[0].id : '__nueva');
  const [cn, setCn] = useState('');
  const [cm, setCm] = useState('ARS');
  const [fecha, setFecha] = useState(hoy());
  const [nota, setNota] = useState('');
  const [guardando, setGuardando] = useState(false);

  const cuentaDe = id => d.cuentas.find(c => c.id === id);
  const saldo = {};
  d.aMovs.forEach(m => { saldo[m.cuenta_id] = (saldo[m.cuenta_id] || 0) + (m.tipo === 'ahorro' ? Number(m.monto) : -Number(m.monto)); });
  const movs = [...d.aMovs].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.created_at.localeCompare(a.created_at));

  function limpiar() { setEdit(null); setMonto(''); setNota(''); setFecha(hoy()); setTipo('ahorro'); }
  function editar(m) {
    setEdit(m); setTipo(m.tipo); setMonto(String(m.monto).replace('.', ',')); setCuenta(m.cuenta_id); setFecha(m.fecha); setNota(m.nota);
    window.scrollTo(0, 0);
  }

  async function guardar() {
    setGuardando(true);
    try {
      const n = parseMonto(monto);
      if (!(n > 0)) throw new Error('Ingresá un monto válido.');
      let cid = cuenta;
      if (cuenta === '__nueva') {
        if (!cn.trim()) throw new Error('Escribí el nombre de la cuenta.');
        const r = await supabase.from('ahorro_cuentas').insert({ nombre: cn.trim(), moneda: cm }).select().single();
        if (r.error) throw r.error;
        cid = r.data.id; setCuenta(cid); setCn('');
      }
      const row = { fecha, tipo, cuenta_id: cid, monto: n, nota: nota.trim() };
      const r = edit ? await supabase.from('ahorro_movs').update(row).eq('id', edit.id) : await supabase.from('ahorro_movs').insert(row);
      if (r.error) throw r.error;
      toast('Guardado'); limpiar(); await reload();
    } catch (e) { toast(e.message || String(e), true); }
    setGuardando(false);
  }
  async function eliminar() {
    if (!confirm('¿Eliminar este movimiento de ahorro?')) return;
    const { error } = await supabase.from('ahorro_movs').delete().eq('id', edit.id);
    if (error) return toast(error.message, true);
    toast('Eliminado'); limpiar(); reload();
  }

  return (
    <section>
      <div className="kpis">
        {d.cuentas.length ? d.cuentas.map(c => (
          <div className="kpi" key={c.id}><small>{c.nombre}</small><b className={(saldo[c.id] || 0) < 0 ? 'gasto-c' : ''}>{fmt(saldo[c.id] || 0, c.moneda)}</b></div>
        )) : <div className="kpi" style={{ gridColumn: 'span 2' }}><small>Todavía no tenés cuentas. Creá la primera abajo.</small></div>}
      </div>

      <div className="card">
        {edit && <div className="banner">Editando un movimiento de ahorro</div>}
        <div className="seg">
          <button className={'ahorro' + (tipo === 'ahorro' ? ' on' : '')} onClick={() => setTipo('ahorro')}>Ahorré</button>
          <button className={'retiro' + (tipo === 'retiro' ? ' on' : '')} onClick={() => setTipo('retiro')}>Saqué</button>
        </div>
        <label htmlFor="am">Monto</label>
        <input id="am" className="monto" inputMode="decimal" placeholder="0" autoComplete="off" value={monto} onChange={e => setMonto(e.target.value)} />
        <label htmlFor="ac">Cuenta</label>
        <select id="ac" value={cuenta} onChange={e => setCuenta(e.target.value)}>
          {d.cuentas.map(c => <option key={c.id} value={c.id}>{c.nombre} ({c.moneda === 'USD' ? 'USD' : '$'})</option>)}
          <option value="__nueva">➕ Nueva cuenta…</option>
        </select>
        {cuenta === '__nueva' && <div className="row2" style={{ marginTop: 8 }}>
          <input placeholder="Nombre de la cuenta" value={cn} onChange={e => setCn(e.target.value)} />
          <select value={cm} onChange={e => setCm(e.target.value)}><option value="ARS">Pesos</option><option value="USD">Dólares</option></select>
        </div>}
        <div className="row2">
          <div><label htmlFor="af">Fecha</label><input id="af" type="date" value={fecha} onChange={e => setFecha(e.target.value)} /></div>
          <div><label htmlFor="an">Nota</label><input id="an" placeholder="Opcional" value={nota} onChange={e => setNota(e.target.value)} /></div>
        </div>
        <button className="btn" disabled={guardando} onClick={guardar}>{edit ? 'Guardar cambios' : tipo === 'ahorro' ? 'Guardar ahorro' : 'Guardar retiro'}</button>
        {edit && <button className="btn sec" onClick={limpiar}>Cancelar edición</button>}
        {edit && <button className="btn del" onClick={eliminar}>Eliminar movimiento</button>}
      </div>

      <div className="card"><h2>Movimientos de ahorro</h2>
        {movs.length ? movs.map(m => {
          const c = cuentaDe(m.cuenta_id);
          return (
            <div className="mov" key={m.id} onClick={() => editar(m)}>
              <div><div className="t">{c ? c.nombre : '—'}</div><div className="s">{fechaCorta(m.fecha)} · {m.tipo === 'ahorro' ? 'Ahorré' : 'Saqué'}{m.nota ? ' · ' + m.nota : ''}</div></div>
              <div className={'m ' + (m.tipo === 'ahorro' ? 'ingreso' : 'gasto') + '-c'}>{m.tipo === 'ahorro' ? '+' : '−'}{fmt(m.monto, c ? c.moneda : 'ARS')}</div>
            </div>);
        }) : <div className="empty">Sin movimientos de ahorro.</div>}
      </div>
    </section>
  );
}
