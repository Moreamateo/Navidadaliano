# 🎄 AMIGO INVISIBLE NAVIDAD 2026 FAMILIA ALIANO

> «Una Navidad, muchos regalos y una sorpresa».

Aplicación web para organizar el amigo invisible de la familia Aliano: registro con código
personal, perfiles, listas de deseos, sorteo matemáticamente correcto (sin repeticiones ni
autoasignaciones) y revelación animada y privada.

- **Frontend:** HTML5 + CSS3 + JavaScript (módulos ES), sin compilación. Se publica gratis en **GitHub Pages**.
- **Backend:** **Supabase** (PostgreSQL + Auth + Edge Functions). Todo lo sensible ocurre en el servidor.

---

## Índice

1. [Arquitectura](#arquitectura)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Puesta en marcha paso a paso](#puesta-en-marcha-paso-a-paso)
   1. [Configurar Supabase](#1-configurar-supabase)
   2. [Crear las tablas](#2-crear-las-tablas)
   3. [Aplicar las políticas RLS](#3-aplicar-las-políticas-rls)
   4. [Configurar la autenticación](#4-configurar-la-autenticación)
   5. [Desplegar las Edge Functions](#5-desplegar-las-edge-functions)
   6. [Crear el administrador](#6-crear-el-administrador)
   7. [Cargar los 21 participantes](#7-cargar-los-21-participantes)
   8. [Generar los códigos individuales](#8-generar-los-códigos-individuales)
   9. [Publicar en GitHub Pages](#9-publicar-en-github-pages)
   10. [Compartir la página con la familia](#10-compartir-la-página-con-la-familia)
4. [Cómo se usa](#cómo-se-usa)
5. [El sorteo: cómo funciona](#el-sorteo-cómo-funciona)
6. [Seguridad](#seguridad)
7. [Pruebas](#pruebas)
8. [Preguntas frecuentes](#preguntas-frecuentes)

---

## Arquitectura

```
 Navegador (GitHub Pages)                         Supabase
 ┌──────────────────────────┐   clave publicable  ┌──────────────────────────────────────┐
 │ web/  (HTML, CSS, JS)    │ ──────────────────► │ PostgREST + RLS                      │
 │  · bienvenida, ingreso   │   (lecturas/edición │  participants, wishlists, settings   │
 │  · familia, perfiles     │    de lo propio)    │  (assignments: SIN acceso)           │
 │  · deseos, revelación    │                     ├──────────────────────────────────────┤
 │  · panel admin           │ ──── JWT ─────────► │ Edge Functions (clave secreta)       │
 └──────────────────────────┘                     │  register       → registro con código│
                                                  │  my-assignment  → solo TU resultado  │
                                                  │  admin          → panel + sorteo     │
                                                  ├──────────────────────────────────────┤
                                                  │ Funciones SQL (solo service_role)    │
                                                  │  perform_draw  → guardado atómico    │
                                                  │  reset_draw, link_participant_account│
                                                  └──────────────────────────────────────┘
```

- La **clave publicable** (`sb_publishable_…`) es la única que va en el frontend. Es pública por diseño
  y está limitada por las políticas RLS.
- La **clave secreta** (`sb_secret_…` / `service_role`) **solo** existe dentro de las Edge Functions,
  inyectada automáticamente por Supabase. Nunca está en el repositorio.
- Las asignaciones del sorteo no son accesibles por la API pública: ni siquiera el administrador puede
  leerlas desde el navegador; todo pasa por las Edge Functions, que verifican la identidad en el servidor.

## Estructura del proyecto

```
├── web/                         ← lo que se publica en GitHub Pages
│   ├── index.html               (título y metadatos con el nombre oficial)
│   ├── manifest.webmanifest     (se puede "instalar" en el celular)
│   ├── css/                     base · efectos · componentes · páginas · admin
│   ├── js/
│   │   ├── config.js            ← URL y clave PUBLICABLE de Supabase
│   │   ├── app.js               arranque, menú, rutas
│   │   ├── lib/                 cliente Supabase, API, router, estado, utilidades
│   │   ├── fx/                  nieve/partículas/confeti (canvas), audio, interacciones
│   │   ├── art/                 árbol, regalos y 13 personajes navideños en SVG
│   │   └── pages/               una página por sección
│   └── assets/                  img/ (favicon) · sounds/ (ver README: audio sintetizado)
├── supabase/
│   ├── config.toml              configuración de funciones y auth para la CLI
│   ├── migrations/              ← scripts SQL (ejecutar en orden)
│   │   ├── 20261215000100_schema.sql
│   │   ├── 20261215000200_security_rls.sql
│   │   ├── 20261215000300_draw_functions.sql
│   │   └── 20261215000400_seed_participants.sql
│   ├── sql/                     crear_administrador.sql · verificaciones.sql
│   └── functions/
│       ├── _shared/             draw.ts (algoritmo), http.ts, supabase.ts
│       ├── register/            registro con código de invitación
│       ├── my-assignment/       devuelve SOLO la asignación del usuario
│       └── admin/               todas las acciones del administrador
├── tests/
│   ├── draw.test.ts             pruebas del algoritmo (Node, sin dependencias)
│   ├── db/                      pruebas de la base de datos sobre PostgreSQL real (PGlite)
│   └── ui-harness/              arnés visual con datos simulados (NO se publica)
└── .github/workflows/           publicación en Pages + pruebas automáticas
```

---

## Puesta en marcha paso a paso

Vas a necesitar: una cuenta gratuita de **Supabase**, una cuenta de **GitHub** y **Node.js 22.18+**
(para usar la CLI de Supabase con `npx`, sin instalar nada global).

### 1. Configurar Supabase

1. Entrá a <https://supabase.com> → **New project**. Elegí un nombre (ej. `amigo-invisible-aliano`),
   una contraseña de base de datos fuerte (guardala) y la región más cercana (ej. *South America (São Paulo)*).
2. Cuando termine de crearse, andá a **Project Settings → API Keys** y copiá:
   - **Project URL** → `https://XXXX.supabase.co`
   - **Publishable key** → `sb_publishable_…` (si tu proyecto es antiguo y no la tiene, usá la clave `anon`).
3. Pegalos en [`web/js/config.js`](web/js/config.js):

   ```js
   SUPABASE_URL: "https://XXXX.supabase.co",
   SUPABASE_PUBLISHABLE_KEY: "sb_publishable_xxxxxxxxxxxx",
   ```

   ⛔ **Nunca** pongas ahí la clave secreta (`sb_secret_…`) ni la `service_role`.

### 2. Crear las tablas

**Opción A — SQL Editor (la más simple):** en Supabase → **SQL Editor** → *New query*, pegá y ejecutá
**en este orden** el contenido de cada archivo de `supabase/migrations/`:

1. `20261215000100_schema.sql` → tablas, relaciones, claves foráneas, índices, unicidad y triggers.
2. `20261215000200_security_rls.sql` → (paso 3)
3. `20261215000300_draw_functions.sql` → funciones del sorteo atómico.
4. `20261215000400_seed_participants.sql` → (paso 7)

**Opción B — CLI:**

```powershell
npx supabase login
npx supabase link --project-ref XXXX
npx supabase db push
```

Tablas creadas: `participants`, `assignments`, `wishlists`, `draw_settings`, `draw_restrictions`,
`admin_users`, más `invitations` (hash de códigos), `rate_limits` (límite de intentos) y `audit_log` (auditoría).

### 3. Aplicar las políticas RLS

Están en `20261215000200_security_rls.sql` (ya incluido en el paso 2). Resumen:

| Tabla | anon | familiar autenticado | Backend (Edge Functions) |
|---|---|---|---|
| `participants` | ❌ (solo `public_participants()` con nombre y avatar) | ver todos · editar **solo** avatar/bio/cumpleaños/tradición propios | todo |
| `wishlists` | ❌ | ver todas · editar **solo** la propia | todo |
| `draw_settings` | ❌ | ver | todo |
| `admin_users` | ❌ | ver **solo** su propia fila | todo |
| `assignments` | ❌ | ❌ | todo |
| `invitations`, `draw_restrictions`, `rate_limits`, `audit_log` | ❌ | ❌ | todo |

Una cuenta que no esté vinculada a ningún participante (ni sea admin) **no ve nada**.
Para comprobarlo ejecutá [`supabase/sql/verificaciones.sql`](supabase/sql/verificaciones.sql).

### 4. Configurar la autenticación

En **Authentication**:

1. **Sign In / Providers → Email**: dejalo **habilitado**.
2. **Desactivá "Allow new users to sign up"** (registro público). Los familiares se registran **solo**
   mediante la Edge Function `register`, que exige el código de invitación. (Crear usuarios desde el
   servidor sigue funcionando con esto desactivado.)
3. *Confirm email* no afecta: las cuentas se crean ya confirmadas y **no se envía ningún correo**.
   Internamente cada familiar tiene un correo técnico `p-<id>@familia-aliano.app` que nadie necesita conocer.
4. **Password**: longitud mínima **8**.
5. **Rate Limits**: los valores por defecto ya limitan los intentos de inicio de sesión por IP; si querés,
   bajalos (por ejemplo, 30 intentos cada 5 minutos).

### 5. Desplegar las Edge Functions

Desde la carpeta del proyecto:

```powershell
npx supabase login
```

```powershell
npx supabase link --project-ref XXXX
```

Creá el secreto con el que se cifran los códigos de invitación (32 bytes aleatorios criptográficos,
en hexadecimal). Ejecutá estas dos líneas en la **misma** ventana de PowerShell:

```powershell
$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); $pepper = -join ($b | ForEach-Object { $_.ToString("x2") })
```

```powershell
npx supabase secrets set INVITE_CODE_PEPPER=$pepper
```

⚠️ No cambies este secreto después de generar los códigos: los códigos ya repartidos dejarían de funcionar
(tendrías que regenerarlos).

Opcional pero recomendado: limitar desde qué sitio se pueden llamar las funciones (tu URL de GitHub Pages):

```powershell
npx supabase secrets set ALLOWED_ORIGINS=https://TU-USUARIO.github.io
```

Desplegá las tres funciones (la configuración `verify_jwt = false` de `supabase/config.toml` se aplica sola;
cada función verifica la sesión del usuario **dentro del código**):

```powershell
npx supabase functions deploy register my-assignment admin
```

> ¿Por qué `verify_jwt = false`? Con las nuevas claves de Supabase (publicable/secreta) la documentación
> recomienda autenticar dentro de la función. `my-assignment` y `admin` validan el JWT contra Supabase Auth
> (`auth.getUser`) y `admin` además exige estar en `admin_users`. `register` es pública a propósito y se
> protege con el código de invitación y el límite de intentos.

### 6. Crear el administrador

1. **Authentication → Users → Add user → Create new user**: tu correo + contraseña fuerte, marcá
   **Auto Confirm User**.
2. **SQL Editor**: abrí [`supabase/sql/crear_administrador.sql`](supabase/sql/crear_administrador.sql),
   reemplazá el correo y ejecutalo.
3. En la página: **COMENZAR → "Soy el administrador (ingresar con correo)"**.

¿El administrador también participa del sorteo? Registrate además como familiar con tu código y ejecutá
la parte *OPCIONAL* del mismo script para que esa cuenta también sea administradora.
(Ojo: si mirás la pestaña **Resultados** vas a ver a quién te tocó y quién te regala a vos.)

### 7. Cargar los 21 participantes

Ya están en `20261215000400_seed_participants.sql` (paso 2): **Mateo, Dani, Roberto, Karina, Flor, Fede,
Josefa, Macarena, Marina, Pri, Melanie, Alfredo, Sofi, Leila, Silvana, Juan, Germán, Juli, Martín, Sergio
y Nacho**. El script es idempotente (si lo ejecutás dos veces no duplica a nadie). Desde el panel
(**Participantes**) podés agregar, corregir nombres o eliminar personas **antes** del sorteo.

### 8. Generar los códigos individuales

Panel de administración → **Códigos** → **Generar códigos para los pendientes**.

- Cada código (formato `NAV-XXXX-XXXX`) es **personal, de un solo uso** y solo sirve para ese nombre.
- Se guarda **cifrado** (HMAC-SHA256): se muestra **una sola vez**. Copialo, descargá el CSV o usá el botón
  de WhatsApp que arma el mensaje.
- Si alguien lo pierde: **Regenerar** (el anterior deja de funcionar).
- Si alguien olvida su contraseña: **Participantes → Restablecer acceso** y luego generale un código nuevo.
  Su perfil y su lista de deseos se conservan.

### 9. Publicar en GitHub Pages

1. Creá un repositorio en GitHub (puede ser privado si tenés GitHub Pro; si no, público: no contiene secretos).
2. Subí el proyecto:

   ```powershell
   git init
   ```

   ```powershell
   git add .
   ```

   ```powershell
   git commit -m "Amigo Invisible Navidad 2026 Familia Aliano"
   ```

   ```powershell
   git branch -M main
   ```

   ```powershell
   git remote add origin https://github.com/TU-USUARIO/amigo-invisible-aliano.git
   ```

   ```powershell
   git push -u origin main
   ```

3. En GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. El workflow `.github/workflows/deploy-pages.yml` publica la carpeta `web/` automáticamente (y verifica
   que no se haya colado ninguna clave secreta). En unos minutos la página estará en
   `https://TU-USUARIO.github.io/amigo-invisible-aliano/`.
5. Volvé al paso 5 y poné esa URL en `ALLOWED_ORIGINS`.

> Si usás un dominio propio para Supabase (no `*.supabase.co`), agregalo a la línea `connect-src` de la
> política de seguridad (CSP) en `web/index.html`.

### 10. Compartir la página con la familia

Mandale a cada familiar **por privado** su mensaje (el panel lo arma solo):

> ¡Hola Flor! 🎄 Te invito al AMIGO INVISIBLE NAVIDAD 2026 FAMILIA ALIANO.
> Entrá a https://TU-USUARIO.github.io/amigo-invisible-aliano/
> Tocá "Registrarme", elegí tu nombre y usá tu código personal: NAV-XXXX-XXXX
> (Es solo para vos, no lo compartas 🤫)

Desde el celular pueden usar *"Agregar a pantalla de inicio"* para tenerla como una app.

---

## Cómo se usa

| Quién | Qué hace |
|---|---|
| **Familiar** | Se registra (nombre + código + contraseña) → completa **Mi perfil** y **Mi lista de deseos** → cuando hay sorteo, entra a **Mi amigo invisible** y abre su regalo → ve el nombre y la lista de deseos de quien le tocó. Puede volver a abrirlo cuando quiera. |
| **Administrador** | Ve quién se registró / quién falta / quién completó el perfil → genera códigos → configura restricciones, presupuesto y fecha → comprueba que el sorteo sea posible → **REALIZA EL SORTEO** (escribiendo `SORTEAR`) → consulta la verificación, los resultados y quién ya descubrió su asignación → exporta CSV. Puede **reiniciar** el sorteo escribiendo `REINICIAR SORTEO`. |

El sorteo **nunca** se hace automáticamente: solo cuando el administrador lo ejecuta.

## El sorteo: cómo funciona

Archivo: [`supabase/functions/_shared/draw.ts`](supabase/functions/_shared/draw.ts).

Se genera **una única permutación global sin puntos fijos** (desarreglo / *derangement*) que respeta
las restricciones:

1. **Factibilidad:** se modela como un grafo bipartito *quien regala → quien recibe* (sin aristas a uno
   mismo ni a pares restringidos) y se busca un emparejamiento perfecto (algoritmo de Kuhn). Si no existe,
   se informa al administrador **qué personas** quedaron sin opciones y **no se guarda nada**.
2. **Muestreo uniforme:** se mezclan los participantes con Fisher–Yates usando `crypto.getRandomValues`
   (aleatoriedad criptográfica, sin sesgo) y se acepta la primera permutación válida. Así **todas las
   asignaciones válidas tienen exactamente la misma probabilidad**.
3. **Respaldo:** si hubiera tantísimas restricciones que el muestreo tardara, se usa búsqueda con
   retroceso + heurística MRV, que siempre termina porque el paso 1 ya probó que hay solución.
4. **Doble validación:** el resultado se verifica en la función y **otra vez en PostgreSQL**
   (`perform_draw`) dentro de una transacción con bloqueo exclusivo (`pg_advisory_xact_lock` +
   `SELECT … FOR UPDATE`): exactamente un par por persona, receptores únicos, nadie consigo mismo,
   restricciones respetadas y estado "abierto". Además la tabla tiene `UNIQUE(giver_id)`,
   `UNIQUE(receiver_id)` y `CHECK (giver_id <> receiver_id)`.
5. Si dos administradores (o un doble clic) intentan sortear a la vez, el segundo espera el bloqueo y
   recibe `DRAW_ALREADY_DONE`. Después del sorteo, la base **bloquea** agregar/eliminar participantes y
   cambiar restricciones hasta que se reinicie.

## Seguridad

- ✅ RLS activado en **todas** las tablas; privilegios revocados y concedidos columna por columna.
- ✅ Contraseñas gestionadas por Supabase Auth (hash bcrypt), nunca en texto plano. Mínimo 8 caracteres
  con letras y números.
- ✅ Códigos de invitación guardados como **HMAC-SHA256** con un secreto del servidor, comparación en
  tiempo constante, un solo uso, ligados a la persona.
- ✅ Registro: validación en el servidor, **límite de intentos** (6 por persona y 25 por IP cada 15 min),
  vinculación atómica cuenta ↔ participante (`UNIQUE(user_id)`), sin registros duplicados.
- ✅ Suplantación imposible: no se puede elegir un nombre y registrarse sin su código.
- ✅ `my-assignment` **no recibe parámetros**: deduce quién sos desde el JWT verificado. Cambiar una URL,
  un id o una petición no permite ver la asignación de otro; la tabla `assignments` no tiene ninguna
  política ni privilegio para el navegador.
- ✅ Panel admin protegido en el servidor (`admin_users`), no solo ocultando el menú.
- ✅ Todo el contenido escrito por usuarios se escapa antes de mostrarse (protección XSS) y la página
  tiene una política CSP estricta (sin scripts en línea).
- ✅ Auditoría de acciones administrativas y de intentos de registro fallidos (`audit_log`).
- ✅ La clave secreta nunca está en el frontend; el workflow de publicación falla si detecta una.

## Pruebas

| Prueba | Cómo ejecutarla | Qué cubre |
|---|---|---|
| Algoritmo del sorteo | `node --test tests/draw.test.ts` | 5.000 sorteos de los 21, tamaños de 3 a 80, restricciones recíprocas y unidireccionales, casos imposibles, uniformidad estadística (los 9 desarreglos de 4 personas con frecuencia 1/9), validador. |
| Base de datos | `cd tests/db; npm install; npm test` | Migraciones reales sobre PostgreSQL (PGlite): seed de 21, RLS para anon / familiar / cuenta suelta / admin, edición solo de lo propio, acceso denegado a asignaciones y códigos, vinculación única de cuentas, sorteo atómico, rechazo de sorteos inválidos sin guardar nada, doble sorteo bloqueado, bloqueo post-sorteo, reinicio, tamaños de 3 a 25, límite de intentos. |
| Interfaz | Servir la raíz del proyecto (`python -m http.server 5174`) y abrir `http://localhost:5174/tests/ui-harness/` | Todas las páginas y animaciones con datos simulados (contraseña de prueba `navidad2026`, código `NAV-TEST-2026`). |

Lo que requiere tu proyecto real de Supabase (no se puede probar sin tus credenciales) y conviene
verificar después de desplegar: registro de cada familiar con su código, inicio de sesión, y que la
revelación muestre el resultado correcto. Una prueba rápida de seguridad: logueado como un familiar, abrí
la consola del navegador y ejecutá

```js
await (await import("./js/lib/supabase.js")).supabase.from("assignments").select("*")
```

Debe responder con un error de permisos (nunca con datos).

## Preguntas frecuentes

**¿Puedo ver los códigos más tarde?** No: por seguridad se guardan cifrados. Regenerá el de quien lo perdió.

**Alguien se registró con el nombre equivocado.** Imposible sin el código de esa persona. Si igual pasó
(por ejemplo, le diste el código a otra persona): *Restablecer acceso* y generá uno nuevo.

**¿Qué pasa si alguien no se registra antes del sorteo?** Participa igual; al registrarse ve su resultado.

**¿Y si cambio el presupuesto después del sorteo?** Se puede: la revelación muestra siempre el valor actual.

**La música no suena.** Los navegadores exigen tocar la pantalla primero; luego activá 🎵 en el control de
la esquina. La música y los sonidos se sintetizan en el dispositivo (no se descarga ningún archivo).

**El celular va lento.** Desactivá ✨ *Efectos* en el control de la esquina o en Configuración. La página
también respeta la opción "reducir movimiento" del sistema.
