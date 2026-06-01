# Rodolflip — Plan de deployment en producción

Dominio público del sitio: **https://rodolflip.com**  
API recomendada: **https://api.rodolflip.com** (subdominio en el mismo registrador que el frontend)

## Arquitectura

```
Usuario → https://rodolflip.com (Vercel, TanStack Start + Nitro)
              │  VITE_API_URL → https://api.rodolflip.com
              │  fetch(..., credentials: 'include')
              ▼
         https://api.rodolflip.com (Railway, Strapi)
              │  cookie rodolflip_auth (host: api.rodolflip.com)
              │  Steam callback: /api/auth/steam/callback
              ▼
         PostgreSQL (Railway Postgres o Neon)
```

**Por qué `api.rodolflip.com`:** la sesión vive en una cookie del dominio del backend. Frontend y API deben ser **same-site** (`*.rodolflip.com`). Si el API queda en `*.railway.app`, los navegadores pueden bloquear la cookie en peticiones cross-site.

---

## Fase 0 — DNS (registrador de rodolflip.com)

| Registro | Tipo  | Destino                          |
|----------|-------|----------------------------------|
| `@`      | A/CNAME | Vercel (según panel de Vercel) |
| `www`    | CNAME | `cname.vercel-dns.com` (o redirect a apex) |
| `api`    | CNAME | URL de Railway del servicio Strapi |

En Vercel: añadir dominio `rodolflip.com` y `www.rodolflip.com`.  
En Railway: añadir dominio personalizado `api.rodolflip.com`.

---

## Fase 1 — PostgreSQL (Railway)

1. Crear proyecto en [Railway](https://railway.app).
2. Añadir servicio **PostgreSQL**.
3. Copiar `DATABASE_URL` (formato `postgresql://...`).
4. Variables del servicio Strapi (más abajo) usarán:
   - `DATABASE_CLIENT=postgres`
   - `DATABASE_URL=<copiada>`
   - `DATABASE_SSL=true` (Railway suele requerir SSL)

**No usar SQLite en producción** (archivo local, no persiste bien en PaaS).

---

## Fase 2 — Backend Strapi (Railway)

**Root directory del servicio:** `rodolflip-backend`  
**Build:** `npm ci && npm run build`  
**Start:** `npm run start`  
**Node:** 20.x (ver `engines` en `package.json`)

### Variables de entorno (Railway → servicio Strapi)

| Variable | Valor ejemplo | Notas |
|----------|---------------|--------|
| `NODE_ENV` | `production` | Cookie `secure`, etc. |
| `HOST` | `0.0.0.0` | |
| `PORT` | `${{PORT}}` | Railway inyecta el puerto |
| `PUBLIC_BACKEND_URL` | `https://api.rodolflip.com` | OpenID Steam, webhooks pagos |
| `FRONTEND_URL` | `https://rodolflip.com` | Redirect post-login, pagos |
| `FRONTEND_URLS` | `https://rodolflip.com,https://www.rodolflip.com` | CORS |
| `PROXY_KOA` | `true` | Confía `X-Forwarded-*` detrás del proxy |
| `DATABASE_CLIENT` | `postgres` | |
| `DATABASE_URL` | *(de Postgres Railway)* | |
| `DATABASE_SSL` | `true` | |
| `APP_KEYS` | 4 strings aleatorios | `openssl rand -base64 32` × 4, coma-separados |
| `API_TOKEN_SALT` | aleatorio | |
| `ADMIN_JWT_SECRET` | aleatorio | |
| `TRANSFER_TOKEN_SALT` | aleatorio | |
| `JWT_SECRET` | aleatorio | Sesión Steam (cookie) |
| `ENCRYPTION_KEY` | aleatorio | |
| `STEAM_API_KEY` | clave Steam Web API | [Steam API Keys](https://steamcommunity.com/dev/apikey) |
| `STEAMWEBAPI_KEY` | *(si usas sync de skins)* | |
| `STRIPE_*`, `MERCADOPAGO_*`, `NOWPAYMENTS_*` | según métodos activos | |

### Steam OpenID

- URL de retorno registrada en Steam: no hace falta registrar manualmente; OpenID usa  
  `https://api.rodolflip.com/api/auth/steam/callback` (derivada de `PUBLIC_BACKEND_URL`).
- Flujo: usuario en `rodolflip.com` → `/api/auth/steam` en API → Steam → callback API → cookie → redirect a `FRONTEND_URL`.

### Primer deploy backend

1. Deploy en Railway con las variables anteriores.
2. Abrir `https://api.rodolflip.com/admin` y crear usuario admin de Strapi.
3. En **Site config** del panel: activar Steam login si aplica.

### Webhooks de pagos (cuando actives pagos)

Configurar en cada proveedor la URL pública del backend, por ejemplo:
- Stripe: `https://api.rodolflip.com/api/deposits/stripe/webhook`
- Mercado Pago / NowPayments: rutas documentadas en el código de `deposit` services.

---

## Fase 3 — Frontend (Vercel)

**Root directory:** raíz del repo (donde está `package.json` del frontend).

### Variables de entorno (Vercel)

| Variable | Valor |
|----------|--------|
| `VITE_API_URL` | `https://api.rodolflip.com` |

> `VITE_*` se embebe en el build. Tras cambiarla, hay que **redeploy**.

### Build en Vercel

Configura el proyecto en **Settings → General → Build & Development Settings**:

| Campo | Valor |
|-------|--------|
| **Framework Preset** | Other |
| **Root Directory** | *(vacío — raíz del repo, donde está el `package.json` del frontend)* |
| **Build Command** | `npm run build` |
| **Install Command** | `npm ci` |
| **Output Directory** | *(vacío — no uses `dist`, `dist/client` ni `.vercel/output`)* |
| **Production Branch** | `master` |

El build genera `.vercel/output/` con `config.json`, `functions/__server.func/` y `static/`. Vercel detecta la **Build Output API** automáticamente; si defines *Output Directory*, el deploy se trata como sitio estático y `/` devuelve **404: NOT_FOUND** (no hay `index.html` en la raíz).

`vercel.json` solo define install/build. `vite.config.ts` usa `nitro: { preset: 'vercel' }`.

### Dominio

Vercel → Settings → Domains → `rodolflip.com`, `www.rodolflip.com`.

---

## Fase 4 — Orden de puesta en marcha

1. Postgres en Railway  
2. Strapi en Railway + variables + dominio `api.rodolflip.com`  
3. Verificar `GET https://api.rodolflip.com/_health` → 204  
4. Vercel con `VITE_API_URL` + dominio `rodolflip.com`  
5. Probar login Steam de punta a punta  
6. Probar `/api/auth/me` desde el navegador (cookie)  
7. Configurar webhooks de pagos si aplica  

---

## Seguridad

- **Nunca** commitear `.env` (solo `.env.example`).
- Rotar secretos si alguna vez se subieron al repo.
- Secretos solo en Railway / Vercel.
- CORS limitado a `FRONTEND_URLS`.
- Cookies: `httpOnly`, `secure` en producción, `sameSite: lax` (válido entre subdominios de `rodolflip.com`).

---

## Desarrollo local

```bash
# Backend
cd rodolflip-backend
cp .env.example .env   # editar valores locales
npm run develop

# Frontend (otra terminal, raíz)
cp .env.example .env
# VITE_API_URL=http://localhost:1337
npm run dev
```

---

## Alternativa al backend: Render

Mismo `rodolflip-backend`, Web Service, build `npm install && npm run build`, start `npm run start`, variables idénticas. Añadir Postgres de Render y `DATABASE_URL`.
