export const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
export const M3 = MESES.map(m => m.slice(0, 3));
export const pad = n => String(n).padStart(2, '0');

const nf = (d, cur) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: cur || 'ARS', maximumFractionDigits: d });
export const fmt = (n, cur) => nf(0, cur).format(n || 0);
export const fmt2 = n => nf(2).format(n || 0);

export function parseMonto(s) {
  s = String(s).trim().replace(/[$\sUS]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return parseFloat(s);
}

export const ymIdx = (a, m) => a * 12 + m - 1;
export const hoy = () => { const t = new Date(); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };
export const AHORA = () => { const t = new Date(); return { a: t.getFullYear(), m: t.getMonth() + 1 }; };
export const fechaCorta = f => { const [y, m, d] = f.split('-'); return `${d}/${m}/${y}`; };
export const esOtros = c => /otros/i.test(c.nombre);
export const esClases = nombre => /clases|piano|alumn/i.test(nombre || '');

/** Cuotas que se pagan en un mes (idx = año*12 + mes-1). */
export const cuotasDelMes = (cuotas, idx) => cuotas
  .map(p => { const k = idx - ymIdx(p.anio_inicio, p.mes_inicio); return k >= 0 && k < p.cuotas ? { p, k: k + 1 } : null; })
  .filter(Boolean);

/** Monto por categoría y mes de un año: { [categoriaId]: [12 números] }. La fila "tarjeta" suma además las cuotas. */
export function matriz(anio, cats, movs, cuotas) {
  const m = {};
  cats.forEach(c => { m[c.id] = new Array(12).fill(0); });
  movs.forEach(x => {
    if (Number(x.fecha.slice(0, 4)) === anio && m[x.categoria_id]) m[x.categoria_id][Number(x.fecha.slice(5, 7)) - 1] += Number(x.monto);
  });
  const tj = cats.find(c => c.es_tarjeta);
  if (tj) for (let i = 0; i < 12; i++) m[tj.id][i] += cuotasDelMes(cuotas, anio * 12 + i).reduce((a, x) => a + Number(x.p.valor), 0);
  return m;
}

export function sumaTipo(mat, cats, tipo) {
  const t = new Array(12).fill(0);
  cats.filter(c => c.tipo === tipo).forEach(c => mat[c.id].forEach((v, i) => { t[i] += v; }));
  return t;
}

export function descargar(nombre, filas) {
  const csv = '\ufeff' + filas.map(f => f.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
}

export const ordenCats = (a, b) => (a.orden - b.orden) || a.nombre.localeCompare(b.nombre);
