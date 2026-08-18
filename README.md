# Flowlet

**A digital wallet platform** — send money, request money, manage virtual cards, and track spending, all with real-time sync. Built as an original-branded project inspired by the UX patterns of apps like PayPal and Venmo, not a literal clone — no trademarked branding, logos, or assets are used anywhere here.

> ⚠️ **This is a portfolio/demo project, not a payment processor.** No real bank, card network, or money transmitter is connected. Every balance is a number in a SQLite database; every "card" is a randomly generated display-only number. Treat it the way you'd treat a flight simulator — the mechanics are real, the money isn't.

## What it does

- **Send & receive money** between users instantly, with real-time WebSocket push notifications on both ends
- **Money requests** — ask someone for money, they get notified live and can accept (which triggers an actual transfer) or decline
- **Virtual cards** — add cards with a 3D flip animation (front shows the masked number, back shows the CVV strip), multiple color themes
- **QR "get paid" code** — generates a scannable QR encoding your username (and optionally a specific amount)
- **Spending analytics** — a category breakdown pie chart and a 14-day net balance trend line, computed from real transaction data
- **Security step-up** — sends of $200 or more require a PIN if you've set one, mirroring how real wallets escalate security for larger transfers instead of gating every send
- **Dark/light theme**, confetti on successful sends, live "who's connected" indicator

## Architecture

```
┌──────────────┐        REST + WebSocket        ┌──────────────────┐
│   React       │ ◄────────────────────────────► │  Node.js/Express  │
│   (Vite)      │                                 │  + Socket.IO       │
└──────────────┘                                 └─────────┬─────────┘
                                                             │
                                                       ┌─────▼──────┐
                                                       │  SQLite     │
                                                       │ (WAL mode)  │
                                                       └────────────┘
```

- **Frontend:** React 18, Vite, React Router, Recharts (analytics), `qrcode` (QR generation), `canvas-confetti`, `socket.io-client`
- **Backend:** Node.js, Express (REST), Socket.IO (real-time push), JWT auth, bcrypt-hashed passwords and PINs
- **Database:** SQLite via `better-sqlite3`, WAL mode for concurrent reads during writes
- **Deployment:** Dockerized, `docker-compose` for one-command local spin-up, GitHub Actions CI

### The ledger — the part that actually matters in a wallet app

All money movement funnels through one module: `backend/src/lib/ledger.js`. Every send, top-up, and withdrawal happens inside a single SQLite transaction, so a crash mid-transfer can't leave one side of a transfer applied and the other not. A send debits the sender and credits the recipient as two rows sharing a `transfer_id` — that's what lets each user's transaction history read naturally from their own point of view ("Bob Jones -$25") while still being fully reconcilable back to one atomic event.

This is the piece I'd point to first in an interview: `ledger.test.js` specifically tests that balances never go negative, that rejected transfers leave state untouched, and that a matched debit/credit pair is created correctly — the boring-sounding tests that actually matter for a financial system.

### Security notes (and honest limits)

- Passwords and PINs are bcrypt-hashed, never stored in plaintext
- PIN step-up only applies above a threshold (`$200`), not to every transaction — real wallets do this too, since PIN-gating every $3 coffee payment would make the product unusable
- **What's not here, on purpose:** there's no real KYC/identity verification, no fraud detection, no rate limiting on the send endpoint beyond what Express-rate-limit does globally, and no idempotency keys on `/wallet/send` (a double-click could theoretically fire two sends — a real payments system would dedupe with a client-generated idempotency key). These are exactly the things a production fintech wallet would need and a portfolio demo doesn't — noted here rather than silently skipped.

## Running it locally

### Option A — Docker (recommended)

```bash
docker compose up --build
```

Open **http://localhost:8090**. The backend runs on `:4100` behind the scenes.

### Option B — manual (two terminals)

```bash
# Terminal 1 — backend
cd backend
cp .env.example .env
npm install
npm run dev            # http://localhost:4100

# Terminal 2 — frontend
cd frontend
npm install
npm run dev             # http://localhost:5174
```

Register two accounts (in two browser windows, or one normal + one incognito) — each starts with a $100 welcome balance. Send money between them and watch the recipient's tab update live with a toast notification, no refresh needed.

## Running tests

```bash
cd backend
npm test
```

Six tests covering the ledger: correct debit/credit amounts, matched transaction pairs, overdraft rejection, top-up/withdraw balance math, and that a rejected transfer doesn't partially apply.

## Project structure

```
flowlet/
├── backend/
│   ├── src/
│   │   ├── db/            # SQLite schema + connection
│   │   ├── lib/
│   │   │   ├── ledger.js       # the core money-movement engine
│   │   │   └── ledger.test.js
│   │   ├── middleware/     # JWT auth
│   │   ├── routes/         # auth, wallet, requests, cards, analytics
│   │   ├── socket/         # real-time event handlers
│   │   └── server.js
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/     # WalletCard (3D flip), modals, charts, toasts
│   │   ├── hooks/          # useAuth, useWalletSocket
│   │   ├── pages/          # Login, Register, Dashboard
│   │   └── lib/api.js
│   └── Dockerfile
├── docker-compose.yml
└── .github/workflows/ci.yml
```

## Roadmap

- [ ] Idempotency keys on `/wallet/send` to make double-submits safe
- [ ] Postgres option for the persistence layer, for real multi-instance deployment
- [ ] Redis-backed Socket.IO adapter (current presence/rooms are process-local, same limitation as my other real-time projects — noted rather than hidden)
- [ ] Recurring/scheduled sends
- [ ] Multi-currency support (currently USD-only; `currency` isn't even stored yet)
- [ ] Rate limiting scoped specifically to `/wallet/send`, not just the global auth limiter

## License

MIT — use this however you'd like.
