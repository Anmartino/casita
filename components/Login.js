'use client';
import { useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [err, setErr] = useState('');
  const [cargando, setCargando] = useState(false);

  const sinConfig = !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  async function entrar(e) {
    e.preventDefault();
    setCargando(true); setErr('');
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pass });
      if (error) setErr(`${error.message}${error.status ? ' (código ' + error.status + ')' : ''}`);
    } catch (ex) {
      setErr('No pude conectar con Supabase: ' + (ex.message || ex) + '. Revisá NEXT_PUBLIC_SUPABASE_URL.');
    }
    setCargando(false);
  }

  return (
    <form className="login" onSubmit={entrar}>
      <h1>💰 Economía Yerbal</h1>
      {sinConfig && <div className="banner">Faltan las variables NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY en Vercel (y hay que redeployar después de cargarlas).</div>}
      <label htmlFor="email">Email</label>
      <input id="email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required />
      <label htmlFor="pass">Contraseña</label>
      <input id="pass" type="password" autoComplete="current-password" value={pass} onChange={e => setPass(e.target.value)} required />
      {err && <div className="banner" style={{ marginTop: 12 }}>{err}</div>}
      <button className="btn" disabled={cargando}>{cargando ? 'Entrando…' : 'Entrar'}</button>
    </form>
  );
}
