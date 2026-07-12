# Desplegar Ruby en producción — `ruby1.recepzia.com`

Guía para montar el CRM en el servidor con HTTPS, Postgres, el bot de WhatsApp y la IA (OpenAI conmutable con Ollama local).

## Arquitectura

```
Internet ──> 5.181.47.71 (IP virtual) ──> 10.10.88.10 (server)
                                              │ Docker:
                                              ├─ caddy   (HTTPS auto, :80/:443) ──> web
                                              ├─ web     (Next.js, :3030)
                                              ├─ db      (Postgres 16)
                                              └─ ollama  (IA local, :11434)
```

El asistente del dashboard puede usar **OpenAI (ChatGPT)** o **Ollama (local)**, conmutable desde la propia UI o con `LLM_PROVIDER`.

---

## 0. Requisitos en el servidor

- Docker + Docker Compose v2 (`docker compose version`).
- Puertos **80 y 443** accesibles desde internet (la IP virtual 5.181.47.71 debe redirigir 80/443 a 10.10.88.10). Sin esto, Caddy no podrá emitir el certificado HTTPS.
- Para Ollama: **≥ 8 GB de RAM libres** para un modelo 7B (ideal GPU). Con menos RAM, usa un modelo pequeño (`llama3.2:3b`, `qwen2.5:3b`) — más rápido pero peor agendando. Para acciones fiables (agendar/cancelar por orden), usa **OpenAI**.

## 1. DNS en Namecheap

En el panel de `recepzia.com` → *Advanced DNS* → añade:

| Tipo | Host | Valor | TTL |
|------|------|-------|-----|
| A | `ruby1` | `5.181.47.71` | Automatic |

Comprueba con `dig +short ruby1.recepzia.com` (debe devolver 5.181.47.71) antes de seguir.

## 2. Subir el proyecto al servidor

Desde tu máquina (o `git clone` en el server):

```bash
# ejemplo con rsync (excluye node_modules, .next, dev.db…)
rsync -av --exclude node_modules --exclude .next --exclude 'prisma/dev.db*' \
  ./ruby/  jgarcia@10.10.88.10:/srv/ruby/
```

## 3. Configurar secretos

En `/srv/ruby/` del servidor:

```bash
cp .env.production.example .env.production
nano .env.production
```

Rellena:
- `POSTGRES_PASSWORD` → una contraseña larga aleatoria.
- `AUTH_SECRET` → `openssl rand -base64 32`.
- `OPENAI_API_KEY` → tu key de OpenAI **con saldo** (si usarás ChatGPT).
- `WA_*` → credenciales del número de WhatsApp (paso 7).

`docker-compose.prod.yml` lee `POSTGRES_PASSWORD` para construir la `DATABASE_URL`; ponla también como variable de shell o en un `.env` junto al compose:

```bash
echo "POSTGRES_PASSWORD=la-misma-de-arriba" > .env
```

## 4. Construir y arrancar

```bash
cd /srv/ruby
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml logs -f web   # ver el arranque
```

El contenedor `web` crea el esquema en Postgres automáticamente (`prisma db push`) y arranca Next en :3030. Caddy emitirá el certificado de `ruby1.recepzia.com` en el primer acceso (puede tardar ~1 min).

## 5. Descargar el modelo de Ollama (IA local)

```bash
docker compose -f docker-compose.prod.yml exec ollama ollama pull qwen2.5:7b
# (o el que pongas en OLLAMA_MODEL; para poca RAM: ollama pull qwen2.5:3b)
```

## 6. Crear el usuario real y/o datos

**Opción A — empezar limpio (recomendado para el cliente real):**
```bash
docker compose -f docker-compose.prod.yml exec web npx tsx scripts/create-user.ts \
  dueno@tubarberia.com "ClaveSegura123" owner "Nombre del dueño"
```
Crea barberos, servicios y horarios desde el dashboard (rol propietario) o adapta `prisma/seed.ts`.

**Opción B — cargar la demo (para probar que todo va):**
```bash
docker compose -f docker-compose.prod.yml exec web npx tsx prisma/seed.ts
# login: dueno@klasse.com / ruby1234
```

## 7. Conectar WhatsApp (tu número, Meta Cloud API)

1. En Meta for Developers, en tu app de WhatsApp, configura el **webhook**:
   - URL: `https://ruby1.recepzia.com/api/wa/webhook`
   - Verify token: el `WA_VERIFY_TOKEN` de tu `.env.production`.
   - Suscríbete al campo `messages`.
2. Rellena en `.env.production`: `WA_ACCESS_TOKEN`, `WA_PHONE_NUMBER_ID`, `WA_APP_SECRET`.
3. Reinicia: `docker compose -f docker-compose.prod.yml up -d web`.

## 8. Verificar

- `https://ruby1.recepzia.com` → carga el login con candado (HTTPS) ✓
- Entra como propietario → Agenda, Reservas, etc. con datos reales ✓
- **Asistente** → selector de motor (ChatGPT / Local) → pregunta "¿cómo va el día?" y prueba "agenda corte para X mañana a las 17:00" ✓
- WhatsApp: escribe al número desde otro móvil → Ruby responde ✓

---

## Seguridad (IMPORTANTE)

- **Rota la contraseña SSH/sudo** que se usó para el despliegue y **pasa a clave SSH**:
  ```bash
  ssh-copy-id jgarcia@10.10.88.10           # sube tu clave pública
  sudo passwd jgarcia                        # cambia la contraseña
  # luego deshabilita login por contraseña en /etc/ssh/sshd_config (PasswordAuthentication no)
  ```
- No subas `.env.production` ni `.env` a git (ya están en `.gitignore`/`.dockerignore`).
- `AUTH_SECRET` y `POSTGRES_PASSWORD` deben ser aleatorios y únicos.

## Operación

```bash
# logs
docker compose -f docker-compose.prod.yml logs -f web
# actualizar tras cambios de código
git pull && docker compose -f docker-compose.prod.yml up -d --build web
# backup de la BD
docker compose -f docker-compose.prod.yml exec db pg_dump -U ruby ruby > backup_$(date +%F).sql
# parar / arrancar
docker compose -f docker-compose.prod.yml down
docker compose -f docker-compose.prod.yml up -d
```

## Notas

- **Coexistence de WhatsApp**: si el número ya está en la app de WhatsApp Business, conéctalo por Coexistence (no hace falta borrarlo).
- **Coste IA**: con OpenAI pagas por consulta (céntimos); con Ollama, 0 € pero depende de la RAM/CPU del server. El conmutador permite usar local para consultas y cloud para acciones.
