# PrepDeck

![CI](https://github.com/niyathi-codes/prepdeck/actions/workflows/ci.yml/badge.svg)

An interview-prep notebook. Write notes by topic, turn the key points into flashcards, and review them on a spaced-repetition schedule that adapts to how well you remember each card.

I built it for my own interview prep and use it every day.

## Features

- [x] Database schema: users, topics, notes, cards, reviews
- [x] Spaced-repetition scheduler (simplified SM-2) with unit tests
- [x] Sign up, log in, log out, plus a one-click demo account
- [x] Nested topics (JavaScript → Closures): add, rename, delete
- [x] Markdown notes with live preview, code highlighting and autosave
- [x] Flashcards, including "make card from selected text"
- [x] Daily practice with spaced repetition (Again / Hard / Good / Easy, keyboard shortcuts)
- [ ] Dashboard: cards due, streak, mastery per topic
- [ ] Search across notes and cards
- [ ] Public read-only decks with share links
- [ ] Mock interview mode
- [ ] AI-generated flashcard drafts from a note

## Tech stack

| Layer    | Choice                                                             |
| -------- | ------------------------------------------------------------------ |
| Frontend | React 19, TypeScript, Vite, React Router, TanStack Query, Tailwind |
| Backend  | Node, Express 5, TypeScript, Zod                                   |
| Database | PostgreSQL (Neon) via Prisma                                       |
| Auth     | bcrypt + JWT in an httpOnly cookie, rate-limited                   |
| Testing  | Vitest                                                             |
| Hosting  | Vercel (client), Render (API), Neon (database)                     |

## Project structure

```
prepdeck/
├── client/
│   ├── vercel.json           /api proxy + SPA fallback
│   └── src/
│       ├── auth/useAuth.ts   current user, login/register/demo/logout
│       ├── components/       layout, route guard, form field
│       ├── pages/            AuthPage, DashboardPage, TopicsPage, NotePage
│       ├── notes/            note list, Markdown preview, hooks
│       ├── cards/            card list and form
│       ├── review/           review queue hooks
│       ├── topics/           topic tree, hooks, name form
│       └── lib/api.ts
└── server/
    ├── prisma/
    │   ├── schema.prisma
    │   └── migrations/
    └── src/
        ├── app.ts
        ├── auth/             routes, session cookie, requireAuth
        ├── topics/           CRUD routes, cycle check (+ tests)
        ├── notes/            CRUD routes
        ├── cards/            CRUD routes
        ├── review/           due queue, rating, review log
        ├── demo/             per-visitor demo accounts
        └── lib/sm2.ts        scheduler (+ tests)
```

## How the scheduler works

Each card stores an `ease` (starts at 2.5), an `intervalDays` and a `repetitions` count. After each review:

| Rating | Next review                                 | Ease  |
| ------ | ------------------------------------------- | ----- |
| Again  | in 10 minutes, streak resets                | −0.20 |
| Hard   | current interval × 1.2 (at least 1 day)     | −0.15 |
| Good   | 1 day → 3 days → interval × ease            | —     |
| Easy   | like Good × 1.3 (and at least one more day) | +0.15 |

Ease never goes below 1.3. Answering Good every time gives 1 → 3 → 8 → 20 → 50 days.

## Running it locally

You need Node 22+ and a free [Neon](https://neon.com) database.

```bash
git clone https://github.com/niyathi-codes/prepdeck.git
cd prepdeck
npm install

cp server/.env.example server/.env   # add your Neon connection string and a JWT secret

npm run db:migrate --workspace server

npm run dev
```

Open http://localhost:5173 and click **Try the demo**, or create an account.

## Scripts

| Command             | What it does               |
| ------------------- | -------------------------- |
| `npm run dev`       | API + client in watch mode |
| `npm test`          | Unit tests                 |
| `npm run lint`      | ESLint                     |
| `npm run typecheck` | TypeScript                 |
| `npm run build`     | Production builds          |

## Decisions and trade-offs

- **Postgres over MongoDB.** The data is relational (users → topics → notes → cards → reviews), and stats like streaks are simple SQL.
- **My own SM-2 instead of a library.** It's about 60 lines, tested, and easy to tune.
- **A review log table.** Every review is stored, so stats come from history instead of counters that can drift.
- **Cookie auth behind a same-origin proxy.** The client calls `/api` on its own domain. Vite proxies it in dev and Vercel rewrites it in production. The session cookie is then first-party, so browsers that block third-party cookies don't break login, and there's no CORS to configure.
- **Same error for wrong email and wrong password**, so the login form can't be used to check who has an account.
- **A fresh demo for every visitor.** "Try the demo" creates a private copy with sample cards, so nobody can mess it up for anyone else. Copies older than a day are deleted the next time someone starts a demo, so no cron job is needed.
