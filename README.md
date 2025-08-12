# Ticketing MVP (Next.js + Prisma + Stripe)

Sistema básico para **apartar** (hold) y **comprar** boletos con nombre del comprador y nombre del asiento/lugar.

## Stack
- Next.js 14 (App Router)
- Prisma + SQLite (dev) / PostgreSQL (prod)
- Stripe (pagos)
- Locks en Redis (opcional)

## Arranque rápido (local)
1. Clona este repo y entra a la carpeta:
   ```bash
   pnpm i # o npm i / yarn
   cp .env.example .env
   ```
2. **Edita `.env`** con tu `STRIPE_SECRET_KEY` de prueba.
3. Crea y prepara la base de datos (SQLite dev):
   ```bash
   npx prisma db push
   pnpm run db:seed
   pnpm dev
   ```
4. Abre `http://localhost:3000` y verás el evento de ejemplo con asientos.

### Webhook de Stripe (dev)
En otra terminal:
```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```
Copia el `webhook signing secret` en `STRIPE_WEBHOOK_SECRET` de `.env`.

## Producción
- Cambia `DATABASE_URL` a PostgreSQL (Supabase).
- Configura tus claves de Stripe (live).
- Si usas Upstash/Redis, pon `REDIS_URL`.

## Modelos clave
- `Venue`, `Event`, `Seat`, `Ticket`, `Hold`, `Order`, `OrderItem`, `Checkin`.

## Flujo
- **Hold**: bloquea asientos por 10 min; si pagas, pasan a `sold`. Si expira, vuelven a `available`.
- **Compra**: crea orden y Payment Intent; al webhook `succeeded`, marca `sold` y genera QR.

## Notas
- El PDF de boleto se deja como TODO (hay endpoint de QR para check-in).
- Este MVP está pensado para ser base: añade UI/estilos, email y panel admin a tu gusto.
