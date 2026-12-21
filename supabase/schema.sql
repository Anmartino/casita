-- ============================================================
-- Economía Yerbal – esquema de base de datos (Supabase / Postgres)
-- Pegalo completo en: Supabase > SQL Editor > New query > Run
-- ============================================================
create extension if not exists "pgcrypto";

create table if not exists categorias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('gasto','ingreso')),
  nombre text not null,
  orden numeric not null default 0,
  activa boolean not null default true,
  es_tarjeta boolean not null default false,   -- la fila que suma las cuotas de tarjeta
  created_at timestamptz not null default now(),
  unique (user_id, tipo, nombre)
);

create table if not exists movimientos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fecha date not null,
  tipo text not null check (tipo in ('gasto','ingreso')),
  categoria_id uuid not null references categorias(id) on delete restrict,
  monto numeric(14,2) not null,                -- puede ser negativo (ajustes)
  nota text not null default '',
  alumno text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists movimientos_user_fecha on movimientos (user_id, fecha);

create table if not exists pagos_mes (         -- check de "pagado/cobrado" y nota por categoría y mes
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  anio int not null,
  mes int not null check (mes between 1 and 12),
  categoria_id uuid not null references categorias(id) on delete cascade,
  pagado boolean not null default false,
  nota text not null default '',
  primary key (user_id, anio, mes, categoria_id)
);

create table if not exists tarjetas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre text not null,
  unique (user_id, nombre)
);

create table if not exists cuotas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  descripcion text not null,
  tarjeta text not null,
  total numeric(14,2) not null check (total > 0),
  cuotas int not null check (cuotas between 1 and 60),
  valor numeric(14,2) not null,
  anio_inicio int not null,                    -- año/mes en que se paga la 1ª cuota
  mes_inicio int not null check (mes_inicio between 1 and 12),
  created_at timestamptz not null default now()
);

create table if not exists ahorro_cuentas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre text not null,
  moneda text not null default 'ARS' check (moneda in ('ARS','USD')),
  unique (user_id, nombre)
);

create table if not exists ahorro_movs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fecha date not null,
  tipo text not null check (tipo in ('ahorro','retiro')),
  cuenta_id uuid not null references ahorro_cuentas(id) on delete cascade,
  monto numeric(14,2) not null check (monto > 0),
  nota text not null default '',
  created_at timestamptz not null default now()
);

-- ---------- Seguridad: cada usuario solo ve y toca sus propios datos ----------
do $$
declare t text;
begin
  foreach t in array array['categorias','movimientos','pagos_mes','tarjetas','cuotas','ahorro_cuentas','ahorro_movs'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "solo_mis_datos" on %I', t);
    execute format('create policy "solo_mis_datos" on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
