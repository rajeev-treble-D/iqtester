# IQ Test

A set of web quizzes about how someone thinks, remembers and decides. One
General quiz covers everything in a single sitting; ten shorter quizzes go
deeper into one area each. No sign-up.

MERN stack in plain JavaScript. The client, the admin panel and the server are
independent projects, each with its own `package.json`, dependencies and
commands:

| Part | Tech | Path | Port |
| --- | --- | --- | --- |
| Web client | React 19 (JSX), Vite, React Router | `client` | 5173 |
| Admin panel | Metronic 9 (React 19, Tailwind 4, Redux Toolkit), Vite | `admin` | 5174 |
| API | Node, Express 5, Mongoose | `server` | 4000 |
| Database | MongoDB 7 | local install, Atlas, or `docker-compose.yml` | |

## Run it locally

Needs Node 20.12+ and a MongoDB to point at. By default the server uses
`mongodb://127.0.0.1:27017/iqtest`; to use another one, copy
`server/.env.example` to `server/.env` and set `MONGODB_URI`.

Server, in one terminal:

```bash
cd server
npm install
npm run seed     # load the question bank, build indexes
npm run dev      # API on :4000, restarts when a file changes
```

Client, in a second terminal:

```bash
cd client
npm install
npm run dev      # web on :5173, forwards /api to the server on :4000
```

Open http://localhost:5173.

Admin panel, in a third terminal (only when you want to change questions):

```bash
cd admin
npm install
npm run dev      # admin on :5174, forwards /api to the server on :4000
```

Open http://localhost:5174 and log in. Before the first time, two things in
`server` (see [Admin panel](#admin-panel)):

1. Put a long random `JWT_SECRET` in `server/.env` and restart the server.
   Without it the admin panel stays switched off.
2. Create your admin account:
   `npm run seed:admin -- --email you@example.com --name "Your Name"`. It asks
   for a password and writes the account to the database in `server/.env`.

**`querySrv ECONNREFUSED` when connecting to Atlas?** A `mongodb+srv://` address
needs a DNS lookup that Node does with its own resolver, and on some machines
that resolver finds no DNS server. Set `DNS_SERVERS` in `server/.env` to the
DNS server your network uses, usually the router (for example
`DNS_SERVERS=192.168.1.1`); several can be listed, separated by commas.

| Run in | Command | What it does |
| --- | --- | --- |
| `server` | `npm run dev` | API, restarting when a file changes |
| `server` | `npm start` | API without the watcher; also serves `client/dist` (the site) and `admin/dist` (the admin panel, under `/admin`) when they exist |
| `server` | `npm run seed` | Upsert the authored questions and build indexes; safe to re-run, and needed after questions are added to the seed files. Leaves alone whatever was changed or deleted in the admin panel |
| `server` | `npm run seed:admin -- --email <address>` | Create an admin panel account, or set a new password for one that exists |
| `server` | `npm test` | Unit tests + API tests against a throwaway database (`iqtest_test`) |
| `client` | `npm run dev` | Web client with hot reload |
| `client` | `npm run build` | Production build into `client/dist` |
| `admin` | `npm run dev` | Admin panel with hot reload |
| `admin` | `npm run build` | Production build into `admin/dist`, made to be served by the API under `/admin` |
| `admin` | `npm run preview` | Serve that build at `http://localhost:5174/admin/`, forwarding `/api` to the server |

## The quizzes

| Group | Quiz | Questions | Bank | Per attempt | Result |
| --- | --- | --- | --- | --- | --- |
| General | General quiz | a mix of everything below | all of it | 47 | IQ estimate, profile, what to take next |
| Thinking skills | Logic & Reasoning | patterns, number series, shapes, deduction | 60 | 25 | score + percentile |
| | Memory & Focus | words, word lists, digit and letter sequences | generated | 24 | score + percentile |
| | Strategic Thinking | scenarios with one best plan | 53 | 18 | score + percentile |
| | Root Cause Analysis | scenarios: symptom, cause, fix | 55 | 18 | score + percentile |
| Your style | Decision-Making Style | "what would you do" | 48 | 18 | bold/careful, quick/deliberate, head/heart |
| | Problem-Solving Style | "what would you do" | 48 | 16 | experimenter, researcher, collaborator, planner |
| Student mindset | Confidence & Self-Belief | agree / disagree | 48 | 20 | level, what is behind it, tips |
| | Procrastination & Discipline | agree / disagree | 48 | 20 | level, what is behind it, tips |
| | Academic Stress | agree / disagree | 48 | 20 | level, what is behind it, tips |
| | Career Confusion | agree / disagree | 48 | 20 | level, what is behind it, tips |

Each quiz draws one attempt from a bank two to three times its length, so a
retake shows mostly different questions. "Per attempt" includes the three
self-rating statements that open a thinking-skill quiz. A mindset quiz takes
the same number of statements from each of its four facets, two in five of
them worded the other way round.

A quiz is a recipe in `server/src/config/quizzes.js`: how many questions of
each kind, which memory tasks, and where the in-between screens go.
`server/src/services/layout.js` turns a recipe into the steps of one attempt,
mixed so that no two attempts have the same order.

**Kinds of step**

| Step | What the visitor sees | Where it comes from |
| --- | --- | --- |
| `question` | A right/wrong question | The question bank (MongoDB) |
| `statement` | Agree/disagree, or "what would you do" | `server/src/content/statements.js`, plus what the admin panel saved in MongoDB |
| `memorize` | A word, or a sequence or word list shown for a few seconds | Generated per attempt (`services/memory.js`) |
| `recall` | A right/wrong question about what was memorized | Generated with its `memorize` step |
| `info` | Pace so far, profile so far, or questions left | Worked out from the attempt when it is shown |

**Difficulty.** Quizzes with right/wrong steps open with three or four
self-rating statements; the answers set the starting level (1-5). From then on
two correct answers in a row raise the level and one wrong answer lowers it
(`services/difficulty.js`). Each question is picked when it is shown, as close
to the current level as the bank allows. After the General quiz, the other
thinking-skill quizzes start at the level reached there and skip the self-rating.

**Memory.** Three kinds of task, all generated for the attempt:

- A single word, shown once and asked about many questions later, among
  look-alike words.
- A sequence of 4 to 8 digits or letters, on screen for 5-7 seconds. The
  question is about one position, which item was missing, the whole sequence,
  or the sequence reversed, depending on the level.
- A list of 3 to 6 words, on screen for 4-8 seconds. The question is which
  word was in the list or which was not; the wrong options are look-alikes.

Some sequences and lists are asked about only after one or two other
questions. The time on screen is counted on the server, so reloading the page
does not give a second look.

**In-between screens.** The pace screen compares the time taken to reach it
with everyone else who took the same quiz, and shows a percentage only once
`PACE_MIN_SAMPLE` people (default 30) have reached it; before that it shows a
neutral message. Nothing on these screens is a fixed number.

## How an attempt works

1. `POST /api/v1/attempts` with `{ "quizId": "general" }` lays out the steps
   and returns the first one plus a secret token.
2. The browser shows one step at a time. Each answer goes to
   `POST /api/v1/attempts/:id/answers` as `{ index, choice }` (`choice` is left
   out on memorize and in-between screens). The server stores it, gets the next
   step ready and returns it.
3. After the last step the server builds the result.
   `GET /api/v1/attempts/:id/result` returns it.

`GET /api/v1/attempts/:id` returns the current state, which is how a refresh or a
reopened tab resumes the same quiz. `GET /api/v1/quizzes` lists the quizzes with
their length for the home page. `GET /healthz` and `/readyz` are for the load
balancer.

The request and response shapes, and the format of a question, are defined in
`server/src/schemas`. The client keeps no copy of them apart from the names of
the skills in `client/src/lib/brand.js`.

## Questions

Seven categories, five difficulty levels:

| Category | What the visitor sees |
| --- | --- |
| `pattern` | A continuous pattern with a piece cut out; pick the piece that fits |
| `matrix` | A 2x2 or 3x3 grid of figures with one missing |
| `series` | A number sequence with a gap |
| `spatial` | Shapes to turn or compare in your head |
| `logic` | Short verbal reasoning: analogies, odd one out, ordering, deduction |
| `strategy` | A situation and four plans, one of them clearly strongest |
| `rootcause` | A situation and four explanations or fixes, one of them right |

The bank has 168 questions: 53 `strategy`, 55 `rootcause`, 19 `logic`,
15 `series` and 26 visual ones (12 `matrix`, 8 `spatial`, 6 `pattern`). The
visual categories are the thinnest: Logic & Reasoning uses 11 of the 26 in
every attempt, so retakes repeat some of them, and the General quiz draws on
the same bank as the single-topic quizzes. A quiz that asks for more questions
of a category than the bank has is simply shorter; `npm run seed` reports when
that happens.

**Visual questions are data, not image files.** A figure is a small JSON
description (circles, polygons, lines...) that the client renders as SVG. Figures
are crisp at any size, follow light/dark theme, weigh a few hundred bytes, and can
be generated in code.

**Adding questions:** the easy way is the [admin panel](#admin-panel). To add
them in code instead, write them in `server/src/seed/questions.js` (or
`seed/scenarios.js` for strategy and root cause) using the helpers there - the
first option listed is the correct one - then `npm run seed`. Every question is
validated against the schema in `server/src/schemas/question.js`, and
`npm test` checks the whole bank. Each question must have exactly one
defensible answer - if a second reading leads to a different option, fix it.

**Adding statements:** again the admin panel, or add them to
`server/src/content/statements.js`. Those are read from the code, so no
seeding is needed. Never rename a key: attempts store them.

## Admin panel

A separate web app (`admin`, port 5174) for changing what the quizzes ask,
without touching code. It is built on the Metronic theme (layout 1), set up
the same way as the SplitX admin panel: the Metronic components are in
`admin/src/components/ui`, the layout in `admin/src/components/layouts`, each
part of the API has a Redux Toolkit Query slice in `admin/src/features`, and
the screens are in `admin/src/pages`. Metronic is a paid theme, so keep its
files out of public repositories.

The dashboard lists every quiz with the pools it draws from; for each pool you
can add, change, hide, delete and restore:

| Pool | What it holds | What you edit |
| --- | --- | --- |
| A question category (Logical reasoning, Strategic thinking...) | Right/wrong questions | Question, details, options, the correct one, level 1-5 |
| A mindset trait (Confidence, Academic stress...) | Agree/disagree statements | Wording, which part of the trait it is about, whether it is worded the other way round |
| A style dimension (Risk, Pace, Basis, Approach) | "What would you do" situations | The situation and one answer per style |
| Self-rating | The statements a quiz opens with | Wording only |

A pool is shared by every quiz that uses it: a question added under Logical
reasoning turns up in Logic & Reasoning, Memory & Focus and the General quiz.
The form shows a preview of what visitors will see. Questions with figures
(patterns, grids, shapes) are edited as the JSON described under
"Visual questions are data"; the form explains the format and redraws the
preview as you type.

A change is live as soon as it is saved (on the API instance the panel talks
to; others follow within a minute). Quizzes already in progress keep the
questions they were given.

**Deleting never removes anything from the database.** The question or
statement is marked `retired`: no quiz uses it any more, attempts that already
contain it are still scored, and the "Deleted" filter lists it with a Restore
button. "Hidden" (`draft`) is the same without the intent to get rid of it.

**Where the changes live.** Questions are in MongoDB, and the admin panel
edits them there; `npm run seed` skips a question once it has been changed in
the panel, and never changes a status. The statements the app ships with stay
in `server/src/content/statements.js`; what the panel saves goes into the
`statements` collection and is laid over them by key
(`server/src/services/statements.js`), so a fresh database already has every
statement.

**What it does not edit:** the quizzes themselves (titles, how many questions
of each kind: `server/src/config/quizzes.js`), the wording of results
(`TRAITS` and `DIMENSIONS` in `content/statements.js`), and memory tasks,
which are made up for every attempt.

**Accounts.** Admins sign in with an email and a password. Accounts live in
the `admins` collection and there is no sign-up: the first one (and any other)
is created in the `server` folder with

```bash
npm run seed:admin -- --email you@example.com --name "Your Name"
```

It shows which database it is about to write to, asks for the password (not
shown while you type) and for a "yes". Run for an address that already has an
account, it sets a new password instead, which is how a forgotten one is
reset. A signed-in admin changes their own password from the account menu.

**Switching it on.** The admin API (`/api/v1/admin`) answers 503 until
`JWT_SECRET` is set in `server/.env`: any random text of 32 characters or
more, which signs the sessions. `server/.env.example` has a command that makes
one. The panel edits whichever database the server is connected to, so check
`MONGODB_URI` before you start.

## Results

Right/wrong steps are scored in `server/src/services/scoring.js` with item
response theory (3-parameter logistic model). Each question has a difficulty, a
discrimination and a guessing chance; the pattern of right and wrong answers
gives an ability estimate, which maps to the IQ scale (mean 100, SD 15,
reported between 55 and 145). Harder questions count for more, which is what
keeps scores comparable when the quiz adapts to each person. Memory questions
are scored the same way, with parameters set from their level.

The item parameters are currently derived from the authored difficulty level.
They have not been calibrated on real test takers, so the score is an estimate.
Each question keeps `stats.shown` / `stats.correct` counters so difficulty can be
re-estimated from real answers once there is enough data.

Style and mindset quizzes have no right answers
(`server/src/services/results.js`). A style result counts which option of each
dimension was picked most. A mindset result averages the agree/disagree
answers into a 0-100 level, overall and per facet; some statements are worded
the other way round and are reversed before averaging. These results are for
self-reflection and say so; a high Academic Stress result adds a line pointing
to a counsellor, teacher or trusted person.

## Certificates

The result page of a quiz with a score (the General quiz and the Thinking
skills quizzes) offers a PDF certificate for `CERTIFICATE_PRICE_INR` (₹99 by
default), paid with [Razorpay](https://razorpay.com):

1. The visitor types the name to print and an email address. The server
   stores a `pending` certificate and creates a Razorpay order for the price.
2. Razorpay Checkout opens on the page. After a successful payment it hands
   the page a signature, which goes back to the server. The server checks it,
   looks the payment up at Razorpay, and marks the certificate `paid`.
3. The server draws the PDF (`server/src/services/certificatePdf.js`: name,
   quiz, score, percentile, certificate number) and emails it.

A payment the page never reports (tab closed too soon) is still picked up: by
the webhook if one is set up, and otherwise the next time that result page is
opened. Everything else is in `server/src/services/certificates.js`. The admin
panel's **Certificates** page lists them, with totals, the PDF, and "Send
again" for an email that failed.

**Switching it on.** Certificates are off until `server/.env` has Razorpay API
keys. For the sandbox: in the Razorpay Dashboard switch to Test Mode, then
Account & Settings → API Keys → Generate Key, and put both values in
`RAZORPAY_KEY_ID` (`rzp_test_...`) and `RAZORPAY_KEY_SECRET`. Test mode moves
no money: pay with one of Razorpay's test cards or the UPI ID
`success@razorpay`. For real payments, use `rzp_live_` keys from an activated
account.

**Email.** Without `SMTP_URL` nothing is sent: each email is written to
`server/outbox/` as an `.eml` file with the PDF beside it, which is enough to
try the whole flow. Set `SMTP_URL` (Gmail with an app password, Brevo,
Resend, Amazon SES...) and `MAIL_FROM` to send for real.

**Webhook (optional).** Once the API has a public address, add a webhook in
the Razorpay Dashboard pointing at `https://<api>/api/v1/payments/razorpay/webhook`
for the events `payment.captured` and `order.paid`, and put its secret in
`RAZORPAY_WEBHOOK_SECRET`. Until then that address answers 503.

## Security

- **Answers never leave the server.** The browser receives only what to draw.
  Steps carry no ids or keys, and options are answered by position in a
  per-attempt shuffled order, so an answer key can't be scraped or shared.
  Memory tasks are generated per attempt, so there is nothing to share at all.
- **Scoring and timing are server-side.** The client can't submit a score, skip
  ahead, answer twice, or change an answer; each answer is one atomic
  compare-and-set in MongoDB. How long a number sequence stays visible is
  counted from when the server first sent it.
- **Attempt tokens:** 256-bit random, sent as a bearer header, stored only as a
  SHA-256 hash, redacted from logs. Unknown id and wrong token both return 404.
- **Input:** every request body is validated with a strict zod schema; Mongoose
  `sanitizeFilter` blocks operator injection; JSON bodies are capped at 10 kB.
- **HTTP:** helmet headers, CORS allow-list (`CORS_ORIGINS`), `Cache-Control:
  no-store`, rate limits on the API and a tighter one on starting quizzes
  (`ATTEMPT_CREATE_LIMIT_PER_HOUR`, per IP - raise it if many people share one).
- **Admin API** (the only part that returns answers; the same checks as the
  SplitX admin API, in `server/src/middleware/adminAuth.js` and
  `adminRateLimit.js`):
  - Off unless `JWT_SECRET` is set. No endpoint creates an account.
  - Passwords are stored as salted scrypt hashes and never returned. A wrong
    password and an unknown email get the same answer.
  - The session is a signed token in an `httpOnly`, `SameSite=Lax` cookie that
    is only sent to `/api/v1/admin` (`Secure` in production), for a working
    day, or a month with "Remember me". No script can read it, and the token
    is never returned to a browser page.
  - Every request re-reads the account: a suspended or removed admin is out at
    once, and changing a password ends every other session of that account.
    Only tokens signed here for an admin session are accepted.
  - CSRF: a request that changes something must carry the `X-Admin-Request`
    header, which another site cannot send; across origins only the addresses
    in `ADMIN_ORIGINS` are answered.
  - Limits: ten wrong passwords per email per quarter of an hour, then
    sign-in for that email waits; per admin, 120 reads and 30 changes a
    minute.
  - Every body goes through the same strict zod schemas as the seed, and each
    change is logged with who made it.
- **Rendering:** figure data is mapped to SVG attributes by React; no HTML or
  SVG markup from the database is ever injected into the page.
- **Payments** (see [Certificates](#certificates)): the price is set on the
  server, never taken from the page. A certificate is marked paid only after
  Razorpay's signature checks out with the key secret and Razorpay itself
  confirms a captured payment of that amount for that order; webhooks are
  checked against the webhook secret over the raw body. Becoming paid is one
  conditional update, so however many of these arrive, the email goes once.
  The site's Content-Security-Policy lets in Razorpay's hosts for scripts,
  frames, calls and images, and inline styles (Checkout writes its own);
  inline scripts stay blocked.
- **Data:** taking a quiz collects no personal data. Buying a certificate
  stores the name and email typed for it, with the payment ids, in the
  `certificates` collection; card and UPI details go to Razorpay only.
  Unfinished attempts delete themselves after `ATTEMPT_PURGE_DAYS` (TTL index).

## Scaling

The API holds no session state - everything about an attempt is in MongoDB - so
instances can be added behind a load balancer freely. Each instance caches the
question bank in memory (60 s), leaving one small indexed read or write per
request. The server shuts down gracefully for rolling deploys. The client is a
static bundle that can be served from a CDN.

Before running more than one API instance, move the rate-limit counters to a
shared store (see the note in `server/src/middleware/security.js`) and set
`TRUST_PROXY` to the number of proxies in front of the API.

## Deploying

### As one service

When a client build exists (`client/dist`), the API process serves it as well,
so the whole app runs as a single Node service on one origin. There is no CORS
or `VITE_API_URL` to configure. The same goes for the admin panel: when
`admin/dist` exists, it is served under `/admin` (see below).

| Setting | Value |
| --- | --- |
| Build command | `cd client && npm ci && npm run build && cd ../admin && npm ci && npm run build && cd ../server && npm ci && npm run seed` |
| Start command | `cd server && npm start` |
| Health check path | `/healthz` |
| Environment | `MONGODB_URI`, `TRUST_PROXY`, `NODE_ENV=production` at runtime; `JWT_SECRET` to switch the admin panel on |

Leave `cd ../admin && npm ci && npm run build &&` out of the build command to
deploy without the admin panel.

`npm run seed` in the build step loads the questions and builds the indexes,
which the server does not do on boot in production. It needs `MONGODB_URI`
during the build. Don't set `NODE_ENV=production` for the build itself, or npm
skips the build tools.

### As separate API and client

- API: deploy the `server` folder (`npm ci`, `npm run seed`, `npm start`), or
  build it as a container with `docker build -t iq-api server` (the image holds
  the API only). Set `MONGODB_URI`, `CORS_ORIGINS`, `TRUST_PROXY`.
- Client: in `client`, run `npm ci && npm run build` and serve `client/dist` as
  static files with a fallback to `index.html`. Either proxy `/api` to the API
  on the same origin, or build with `VITE_API_URL` pointing at it. Serve it over
  HTTPS with a Content-Security-Policy header.

### The admin panel

**With the site, as one service (how it runs on Render).** The API serves the
built panel under `/admin`, so it lives at `https://<your site>/admin`:

1. Use the build command from the table above (it builds `admin` too).
2. Add `JWT_SECRET` to the service's environment: any random text of 32
   characters or more. Without it the sign-in page shows, but nobody gets in.
3. Create your account once, from your own computer, with `MONGODB_URI` in
   `server/.env` pointing at the live database: `npm run seed:admin -- --email
   <address>`. The deployed service has no terminal to type a password into.

The panel has to share an address with its API like this: its session cookie
is a same-site one, which a browser does not send from a page on another
host. `server/src/middleware/adminPanel.js` serves it with a
Content-Security-Policy of its own (the theme's font from Google Fonts, and
the one script in the page allowed by its hash), and the public site keeps its
stricter one. `ADMIN_ORIGINS` is not needed for this.

**Not at all.** The panel also works from your own computer against the live
database (`npm run dev` in `server` and in `admin`): changes reach the live
site within a minute, and with no `JWT_SECRET` on the deployed service there
is no admin sign-in on the internet.

**As a site of its own.** Build with `VITE_BASE_URL=/`, serve `admin/dist` as
static files with a fallback to `index.html`, and have that host pass `/api`
on to the API (a rewrite or proxy rule), so the cookie stays same-site. Add
the panel's address to `ADMIN_ORIGINS`. This depends on the host's proxy
passing `POST` bodies and `Set-Cookie` through, which has not been tried.
