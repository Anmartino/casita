# 💰 Economía Yerbal

App personal de gastos, ingresos, tarjeta en cuotas y ahorro.
Next.js (Vercel) + Supabase (base de datos y login).

## Puesta en marcha (30 minutos)

### 1. Base de datos (Supabase)
1. Entrá a https://supabase.com, creá una cuenta y un proyecto nuevo (guardá la contraseña de la base).
2. Menú **SQL Editor › New query**: pegá todo el contenido de `supabase/schema.sql` y apretá **Run**.
3. Menú **Authentication › Users › Add user › Create new user**: poné tu email y una contraseña (tildá "Auto Confirm User").
4. Menú **Authentication › Sign In / Providers** (o Settings): desactivá **"Allow new users to sign up"** para que nadie más pueda registrarse.
5. Menú **Project Settings › API**: copiá **Project URL** y la clave **anon public**.

### 2. Subir el código a GitHub
1. Creá un repositorio nuevo y **privado** en https://github.com (por ejemplo `economia-yerbal`).
2. Subí todos los archivos de esta carpeta (sin `node_modules` ni `.next`). Podés usar "Add file › Upload files" desde la web de GitHub.

### 3. Publicar en Vercel
1. Entrá a https://vercel.com con tu cuenta de GitHub › **Add New › Project** › elegí el repositorio › **Import**.
2. En **Environment Variables** cargá:
   - `NEXT_PUBLIC_SUPABASE_URL` = tu Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = tu clave anon public
3. **Deploy**. Cuando termina te da una dirección `https://….vercel.app`.
4. Abrila, entrá con el email y la contraseña del paso 1.3. La primera vez se crean las categorías de ejemplo.

### 4. Instalarla en el celular
- **iPhone (Safari):** Compartir › Agregar a pantalla de inicio.
- **Android (Chrome):** menú ⋮ › Instalar aplicación / Agregar a pantalla de inicio.

## Probar en tu compu (opcional)
```
cp .env.example .env.local     # y completá las dos variables
npm install
npm run dev                    # http://localhost:3000
```

## Cómo funciona
- Cada gasto/ingreso es un registro con fecha. Los montos por categoría y mes **se calculan solos** (no hay matriz que mantener).
- La fila **💳 Tarjeta** suma automáticamente las cuotas de cada mes.
- Años: no hay pestañas. Cuando empieza 2027 simplemente cargás con fecha 2027.
- Categorías: ⚙️ en la pestaña Movimientos (agregar / quitar / restaurar, de gasto o de ingreso).
- Exportar: en Resumen, botones "Por categoría y mes" y "Todos los movimientos" (CSV, abre en Excel).
- Datos protegidos: cada usuario solo ve sus datos (Row Level Security).

## Notas
- Tocar el monto de una categoría en Movimientos permite "fijar el total del mes": guarda la diferencia como un movimiento de ajuste.
- Plan gratuito de Supabase: el proyecto se pausa tras 1 semana sin uso; se reactiva desde el panel.
