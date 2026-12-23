'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { AHORA, ymIdx } from '../lib/utils';
import Login from './Login';
import Resumen from './Resumen';
import Movimientos from './Movimientos';
import Tarjeta from './Tarjeta';
import Ahorro from './Ahorro';
import Cargar from './Cargar';

// Categorías iniciales (se crean la primera vez que entrás). Después se editan desde la app: Movimientos > ⚙️ Categorías.
const CATS_INICIALES = [
  ['gasto', '🏠 Crédito'], ['gasto', '🏠 Expensas'], ['gasto', '🏠 Seguro'], ['gasto', '🚗 Patente'], ['gasto', '🚗 Seguro'],
  ['gasto', '💡 Luz'], ['gasto', '🔥 Gas'], ['gasto', '💧 Agua'], ['gasto', '🌐 Internet'], ['gasto', '📱 Celular'],
  ['gasto', '🧩 Otros'], ['gasto', '💳 Tarjeta', true],
  ['ingreso', '💼 Sueldo'], ['ingreso', '🎹 Clases de piano'], ['ingreso', '🧩 Otros'],
];
const TARJETAS_INICIALES = ['Ciudad', 'Celes', 'Gabriel'];

async function traer(tabla, ...orden) {
  let todo = [], desde = 0;
  for (;;) {
    let q = supabase.from(tabla).select('*');
    orden.forEach(o => { q = q.order(o, { ascending: true }); });
    const { data, error } = await q.range(desde, desde + 999);
    if (error) throw error;
    todo = todo.concat(data);
    if (data.length < 1000) break;
    desde += 1000;
  }
  return todo;
}

export default function App() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);
  if (session === undefined) return <div className="center">Cargando…</div>;
  if (!session) return <Login />;
  return <Main uid={session.user.id} />;
}

function Main({ uid }) {
  const [d, setD] = useState(null);
  const [tab, setTab] = useState('resumen');
  const [from, setFrom] = useState('resumen');
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState('');

  const toast = useCallback((text, err) => {
    setMsg({ text, err });
    setTimeout(() => setMsg(null), err ? 4500 : 2400);
  }, []);

  const reload = useCallback(async (yaSembre) => {
    try {
      setError('');
      const cats = await traer('categorias', 'orden', 'nombre');
      if (!cats.length) {
        const a = await supabase.from('categorias').upsert(
          CATS_INICIALES.map(([tipo, nombre, es_tarjeta], i) => ({ user_id: uid, tipo, nombre, orden: i * 1000, es_tarjeta: !!es_tarjeta })),
          { onConflict: 'user_id,tipo,nombre', ignoreDuplicates: true });
        if (a.error) throw a.error;
        const b = await supabase.from('tarjetas').upsert(
          TARJETAS_INICIALES.map(nombre => ({ user_id: uid, nombre })), { onConflict: 'user_id,nombre', ignoreDuplicates: true });
        if (b.error) throw b.error;
        if (yaSembre === true) throw new Error('No pude leer las categorías después de crearlas. Revisá que el SQL (schema.sql) se haya ejecutado completo.');
        return reload(true);
      }
      const [movs, cuotas, tarjetas, pagos, cuentas, aMovs] = await Promise.all([
        traer('movimientos', 'fecha', 'created_at', 'id'), traer('cuotas', 'created_at', 'id'), traer('tarjetas', 'nombre'),
        traer('pagos_mes', 'anio', 'mes', 'categoria_id'), traer('ahorro_cuentas', 'nombre'), traer('ahorro_movs', 'fecha', 'created_at', 'id'),
      ]);
      const ah = AHORA();
      const anios = new Set([ah.a, ah.a + 1]);
      movs.forEach(m => anios.add(Number(m.fecha.slice(0, 4))));
      cuotas.forEach(p => { anios.add(p.anio_inicio); anios.add(Math.floor((ymIdx(p.anio_inicio, p.mes_inicio) + p.cuotas - 1) / 12)); });
      const alumnos = [...new Set(movs.map(m => m.alumno).filter(Boolean))].sort((a, b) => a.localeCompare(b));
      setD({ uid, cats, movs, cuotas, tarjetas, pagos, cuentas, aMovs, alumnos, anios: [...anios].filter(a => a <= ah.a + 1).sort() });
    } catch (e) { setError(e.message || String(e)); toast(e.message || String(e), true); }
  }, [uid, toast]);

  useEffect(() => { reload(); }, [reload]);
  const reintentar = () => reload();

  const abrirCargar = opts => {
    if (tab !== 'cargar') setFrom(tab);
    setForm({ ...opts, key: Date.now() });
    setTab('cargar');
    window.scrollTo(0, 0);
  };
  const cerrarCargar = (ir) => setTab(ir || from);

  const upsertPago = async row => {
    setD(prev => ({ ...prev, pagos: [...prev.pagos.filter(p => !(p.anio === row.anio && p.mes === row.mes && p.categoria_id === row.categoria_id)), row] }));
    const { error } = await supabase.from('pagos_mes').upsert({ ...row, user_id: uid }, { onConflict: 'user_id,anio,mes,categoria_id' });
    if (error) { toast(error.message, true); reload(); }
  };

  if (!d) return (
    <div className="center">
      {error ? (
        <div style={{ maxWidth: 420, padding: 18 }}>
          <div className="banner">No pude cargar tus datos: {error}</div>
          <button className="btn" onClick={reintentar}>Reintentar</button>
          <button className="btn sec" onClick={() => supabase.auth.signOut()}>Cerrar sesión</button>
        </div>
      ) : 'Cargando…'}
    </div>
  );

  const hoy = new Date();
  const f = hoy.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const props = { d, reload: () => reload(), toast, abrirCargar, upsertPago };
  const TABS = [['resumen', '📊 Resumen'], ['movs', '🧾 Movimientos'], ['tarjeta', '💳 Tarjeta'], ['ahorro', '💵 Ahorro']];

  return (
    <div className="wrap">
      <header>
        <h1>💰 Economía Yerbal</h1>
        {tab !== 'cargar' && <button className="fab" aria-label="Cargar gasto o ingreso" title="Cargar gasto o ingreso" onClick={() => abrirCargar({})}>＋</button>}
        <div className="date">{f.charAt(0).toUpperCase() + f.slice(1)}</div>
      </header>
      <nav className="tabs">
        {TABS.map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>)}
      </nav>

      {tab === 'resumen' && <Resumen {...props} />}
      {tab === 'movs' && <Movimientos {...props} />}
      {tab === 'tarjeta' && <Tarjeta {...props} />}
      {tab === 'ahorro' && <Ahorro {...props} />}
      {tab === 'cargar' && form && <Cargar key={form.key} {...props} edit={form.edit} prefill={form.prefill} onClose={cerrarCargar} />}

      <footer><button className="linkbtn" onClick={() => supabase.auth.signOut()}>Cerrar sesión</button></footer>
      {msg && <div className={'toast' + (msg.err ? ' err' : '')}>{msg.text}</div>}
    </div>
  );
}
