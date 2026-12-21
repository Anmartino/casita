'use client';
import { useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [err, setErr] = useState('');
  const [cargando, setCargando] = useState(false);

  async function entrar(e) {
    e.preventDefault();
    setCargando(true); setErr('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pass });
    if (error) setErr('Email o contraseña incorrectos.');
    setCargando(false);
  }

  return (
    <form className="login" onSubmit={entrar}>
      <h1>💰 Economía Yerbal</h1>
      <label htmlFor="email">Email</label>
      <input id="email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required />
      <label htmlFor="pass">Contraseña</label>
      <input id="pass" type="password" autoComplete="current-password" value={pass} onChange={e => setPass(e.target.value)} required />
      {err && <div className="banner" style={{ marginTop: 12 }}>{err}</div>}
      <button className="btn" disabled={cargando}>{cargando ? 'Entrando…' : 'Entrar'}</button>
    </form>
  );
}
