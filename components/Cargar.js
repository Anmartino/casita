'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { AHORA, M3, fmt2, hoy, esClases, pad, parseMonto, ymIdx, ordenCats } from '../lib/utils';

export default function Cargar({ d, edit, prefill, onClose, reload, toast }) {
  const AH = AHORA();
  const mov = edit && edit.kind === 'mov' ? edit.item : null;
  const cuo = edit && edit.kind === 'cuota' ? edit.item : null;
  const pre = prefill ? prefill.cat : null;

  const [mode, setMode] = useState(cuo ? 'tarjeta' : mov ? mov.tipo : pre ? (pre.es_tarjeta ? 'tarjeta' : prefill.tipo) : 'gasto');
  const [monto, setMonto] = useState(mov ? String(mov.monto).replace('.', ',') : '');
  const [catId, setCatId] = useState(mov ? mov.categoria_id : (pre && !pre.es_tarjeta ? pre.id : ''));
  const [fecha, setFecha] = useState(mov ? mov.fecha : hoy());
  const [nota, setNota] = useState(mov ? mov.nota : '');
  const [alumnoSel, setAlumnoSel] = useState(mov ? mov.alumno : '');
  const [alumnoNuevo, setAlumnoNuevo] = useState('');
  // cuotas
  const [tDesc, setTDesc] = useState(cuo ? cuo.descripcion : '');
  const [tTotal, setTTotal] = useState(cuo ? String(cuo.total).replace('.', ',') : '');
  const [tN, setTN] = useState(cuo ? String(cuo.cuotas) : '1');
  const [tMes, setTMes] = useState(cuo ? `${cuo.anio_inicio}-${pad(cuo.mes_inicio)}` : `${AH.a}-${pad(AH.m)}`);
  const [tDesde, setTDesde] = useState(cuo ? '0' : '1');
  const [tarj, setTarj] = useState(cuo ? cuo.tarjeta : (d.tarjetas[0] ? d.tarjetas[0].nombre : '__nueva'));
  const [tarjNueva, setTarjNueva] = useState('');
  const [guardando, setGuardando] = useState(false);

  const catsModo = d.cats.filter(c => c.tipo === mode && (c.activa || c.id === catId)).sort(ordenCats);
  useEffect(() => {
    if (mode !== 'tarjeta' && !catsModo.some(c => c.id === catId)) setCatId(catsModo[0] ? catsModo[0].id : '');
  }, [mode]); // eslint-disable-line

  const cat = d.cats.find(c => c.id === catId);
  const pideAlumno = mode === 'ingreso' && cat && esClases(cat.nombre);
  const editando = !!edit;

  // Vista previa de cuotas
  const total = parseMonto(tTotal), n = parseInt(tN, 10);
  let prev = 'Completá precio y cuotas para ver el valor de cada una.';
  let primera = null;
  if (tMes) {
    const [y, m] = tMes.split('-').map(Number), idx = ymIdx(y, m) + Number(tDesde);
    primera = { anio: Math.floor(idx / 12), mes: idx % 12 + 1, idx, y, m };
  }
  if (total > 0 && n >= 1 && primera) {
    const e = primera.idx + n - 1;
    prev = (<><b>{n} {n === 1 ? 'cuota' : 'cuotas'} de {fmt2(Math.round(total / n * 100) / 100)}</b><br />
      <span>Compra en {M3[primera.m - 1]} {primera.y} · se paga de {M3[primera.mes - 1]} {primera.anio} a {M3[e % 12]} {Math.floor(e / 12)}</span></>);
  }

  async function guardar() {
    setGuardando(true);
    try {
      if (mode === 'tarjeta') {
        if (!tDesc.trim()) throw new Error('Poné qué compraste.');
        if (!(total > 0)) throw new Error('Ingresá el precio total.');
        if (!(n >= 1 && n <= 60)) throw new Error('Las cuotas tienen que estar entre 1 y 60.');
        if (!primera) throw new Error('Elegí el mes de compra.');
        const nombreT = tarj === '__nueva' ? tarjNueva.trim() : tarj;
        if (!nombreT) throw new Error('Elegí o escribí la tarjeta.');
        if (!d.tarjetas.some(t => t.nombre === nombreT)) {
          const r = await supabase.from('tarjetas').insert({ nombre: nombreT });
          if (r.error) throw r.error;
        }
        const row = { descripcion: tDesc.trim(), tarjeta: nombreT, total, cuotas: n, valor: Math.round(total / n * 100) / 100, anio_inicio: primera.anio, mes_inicio: primera.mes };
        const r = cuo ? await supabase.from('cuotas').update(row).eq('id', cuo.id) : await supabase.from('cuotas').insert(row);
        if (r.error) throw r.error;
      } else {
        const m = parseMonto(monto);
        if (!(m > 0)) throw new Error('Ingresá un monto válido.');
        if (!catId) throw new Error('Elegí una categoría.');
        let alumno = '';
        if (pideAlumno) {
          alumno = alumnoSel === '__nuevo' ? alumnoNuevo.trim() : alumnoSel;
          if (!alumno) throw new Error('Elegí o escribí el nombre del alumno.');
        }
        const row = { fecha, tipo: mode, categoria_id: catId, monto: m, nota: nota.trim(), alumno };
        const r = mov ? await supabase.from('movimientos').update(row).eq('id', mov.id) : await supabase.from('movimientos').insert(row);
        if (r.error) throw r.error;
      }
      toast(editando ? 'Cambios guardados' : 'Guardado');
      await reload();
      onClose(editando ? undefined : 'resumen');
    } catch (e) { toast(e.message || String(e), true); }
    setGuardando(false);
  }

  async function eliminar() {
    if (!confirm('¿Eliminar?')) return;
    const r = cuo ? await supabase.from('cuotas').delete().eq('id', cuo.id) : await supabase.from('movimientos').delete().eq('id', mov.id);
    if (r.error) return toast(r.error.message, true);
    toast('Eliminado'); await reload(); onClose();
  }

  const ocultaModo = b => editando && ((mov && b === 'tarjeta') || (cuo && b !== 'tarjeta'));
  const titBtn = editando ? 'Guardar cambios' : mode === 'tarjeta' ? 'Guardar compra en cuotas' : mode === 'gasto' ? 'Guardar gasto' : 'Guardar ingreso';

  return (
    <section>
      <button className="btn sec back" onClick={() => onClose()}>← Volver</button>
      <div className="card">
        {editando && <div className="banner">{cuo ? 'Editando compra en cuotas' : 'Editando un movimiento'}</div>}
        <div className="seg">
          {[['gasto', 'Gasto'], ['ingreso', 'Ingreso'], ['tarjeta', '💳 Cuotas']].filter(([k]) => !ocultaModo(k)).map(([k, t]) =>
            <button key={k} className={k + (mode === k ? ' on' : '')} onClick={() => setMode(k)}>{t}</button>)}
        </div>

        {mode !== 'tarjeta' ? (<>
          <label htmlFor="monto">Monto</label>
          <input id="monto" className="monto" inputMode="decimal" placeholder="$ 0" autoComplete="off" value={monto} onChange={e => setMonto(e.target.value)} />
          <label htmlFor="cat">Categoría</label>
          <select id="cat" value={catId} onChange={e => setCatId(e.target.value)}>
            {catsModo.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
          {pideAlumno && (<>
            <label htmlFor="alumno">Alumno</label>
            <select id="alumno" value={alumnoSel} onChange={e => setAlumnoSel(e.target.value)}>
              <option value="">Elegí un alumno…</option>
              {d.alumnos.map(a => <option key={a}>{a}</option>)}
              <option value="__nuevo">➕ Nuevo alumno…</option>
            </select>
            {alumnoSel === '__nuevo' && <input placeholder="Nombre del alumno nuevo" value={alumnoNuevo} onChange={e => setAlumnoNuevo(e.target.value)} style={{ marginTop: 8 }} />}
          </>)}
          <div className="row2">
            <div><label htmlFor="fecha">Fecha</label><input id="fecha" type="date" value={fecha} onChange={e => setFecha(e.target.value)} /></div>
            <div><label htmlFor="nota">Nota</label><input id="nota" placeholder="Opcional" value={nota} onChange={e => setNota(e.target.value)} /></div>
          </div>
        </>) : (<>
          <label htmlFor="tarj">Tarjeta</label>
          <select id="tarj" value={tarj} onChange={e => setTarj(e.target.value)}>
            {d.tarjetas.map(t => <option key={t.id}>{t.nombre}</option>)}
            <option value="__nueva">➕ Nueva tarjeta…</option>
          </select>
          {tarj === '__nueva' && <input placeholder="Nombre de la tarjeta nueva" value={tarjNueva} onChange={e => setTarjNueva(e.target.value)} style={{ marginTop: 8 }} />}
          <label htmlFor="tdesc">¿Qué compraste?</label>
          <input id="tdesc" placeholder="Ej: Heladera" autoComplete="off" value={tDesc} onChange={e => setTDesc(e.target.value)} />
          <label htmlFor="ttotal">Precio total</label>
          <input id="ttotal" className="monto" inputMode="decimal" placeholder="$ 0" autoComplete="off" value={tTotal} onChange={e => setTTotal(e.target.value)} />
          <div className="row2">
            <div><label htmlFor="tn">Cantidad de cuotas</label><input id="tn" type="number" inputMode="numeric" min="1" max="60" value={tN} onChange={e => setTN(e.target.value)} /></div>
            <div><label htmlFor="tmes">Mes de compra</label><input id="tmes" type="month" value={tMes} onChange={e => setTMes(e.target.value)} /></div>
          </div>
          <label htmlFor="tdesde">La primera cuota se paga</label>
          <select id="tdesde" value={tDesde} onChange={e => setTDesde(e.target.value)}>
            <option value="1">El mes siguiente a la compra</option>
            <option value="0">El mismo mes de la compra</option>
          </select>
          <div className="prev">{prev}</div>
        </>)}

        <button className="btn" disabled={guardando} onClick={guardar}>{titBtn}</button>
        {editando && <button className="btn sec" onClick={() => onClose()}>Cancelar edición</button>}
        {editando && <button className="btn del" onClick={eliminar}>{cuo ? 'Eliminar compra en cuotas' : 'Eliminar movimiento'}</button>}
      </div>
    </section>
  );
}
