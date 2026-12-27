# Module 5 — APIs, contracts & the client/server boundary

**Objective:** Own the contract between systems and the trust boundary between client and server.
You'll author an OpenAPI contract, then take a deliberately flawed orders API and make it conform:
validating input, returning honest status codes, making writes idempotent, and (the heart of the
module) refusing to trust the client for anything that matters: price, status, and ownership.

**Why this is the heavy one.** This is the first module where the backend is the star. The frontend
is where AI shines and mistakes are cheap; the backend is where a subtle flaw silently corrupts data
or leaks it. So here you don't just consume an API, you *own* it. The AI can write handlers; your
senior job is to design the contract, decide the trust rules, and **prove** the result against
hostile input.

---

## Start

Open `index.html` in a browser. On a Mac, from this directory:

```
open index.html
```

There is nothing to install: no Docker, no terminal, no server. This module runs entirely in the page.

- **Internet:** the eight coding lessons run real Python in the browser. It downloads about 6 MB the
  first time you open one. Everything else works offline.
- **Your work is saved in this browser**, including code and contract edits, so a refresh
  won't clear it. **Redo this lesson**, beside the lesson title, clears that lesson's answers and keeps
  your edits. *Lessons → Start over* clears everything.

## How it works

The **orders API stays on the left**, and the **lesson is on the right**. Drag the divider to resize.

| Left tab | What it's for |
|---|---|
| **Contract** | `orders-api.yaml`. Lessons highlight the part they're discussing, and some ask you to click or edit it. Point at a dotted word for its definition. |
| **Try it** | Send requests to the API. See which steps the server ran or skipped, the response, and the orders it stored. |
| **Your handler** | In coding lessons: the Python you're fixing. |
| **Demo** | In the opening, versioning and real-time lessons: something to explore. |

### The coding lessons
1. **Exploit** the flawed server and see the damage in the orders table.
2. **Fix** the handler. Write it yourself, or press **Copy brief for my AI**, give that to your AI, and
   paste back the result.
3. **Run checks.** They fire good input, bad input, forged fields and retries at your code.
4. **Replay the attack** on your own handler. Switch between *Flawed server* and *My handler* any time.

Each coding lesson has its own file, so you can do them in any order. *My handler* answers only the
endpoint that lesson is about.

---

## The mental model

### The server is the last line of defense
Every request flows through the server: **parse → authenticate (who are you?) → authorize (may you?)
→ validate → do the work → respond.** The client can send *anything*. Any check that lives only in the
frontend can be bypassed by calling the API directly, so the rules that matter live on the server.

### Never trust the client
- **Price:** the client sends `totalCents: 1` for a $12 item. Fix: the server computes the total from
  its own catalog and ignores the client's number.
- **Status:** the client sends `status: "paid"` without paying. Fix: the server controls the lifecycle;
  a new order is always `pending`.
- **Ownership:** Alice reads Bob's order. Fix: only the owner may read it, else 404.

### Idempotency makes retries safe
A timeout leaves a client unsure whether its write landed, so it **retries**. A plain `POST` then
creates a second order. With an **`Idempotency-Key`**, a repeat returns the *same* order. `GET`, `PUT`
and `DELETE` are naturally idempotent; `POST` isn't until you make it so.

### Honest status codes
| Code | Meaning |
|---|---|
| 200 / 201 / 204 | OK / Created / No Content |
| 400 | bad request (validation failed) |
| 401 / 403 | no valid credentials / authenticated but not allowed |
| 404 | not found (also: hiding someone else's resource) |
| 409 | conflict with current state |

Also covered: **pagination** (never return the whole table), **versioning** (ship `/v2` without
breaking `/v1`), and **real-time** (polling vs. websockets, and what websockets *don't* guarantee).

---

## The capstone
Design and build one new write path, **`POST /orders/{id}/refund`**, end to end. Add it to the
contract, then implement it so it is **owner-only**, **priced by the server**, **idempotent**, and
**honest with status codes**. Passing the full set of checks is the deliverable: you owned the
contract and proved the code.

## Quiz
Both are linked from the *Lessons* menu, or open them directly:
```
open quizzes/module-5-quiz.html
open quizzes/module-5-quiz-advanced.html
```
The advanced one reaches past this module into real-world API design (PATCH vs PUT, 409/422, rate
limiting, CORS, JWT/expiry, optimistic concurrency, cursor pagination, HTTPS).

## What's next
Module 6 goes underneath the API to **data modeling & integrity**, where the same "own it deeply,
verify it hard" discipline meets the database.

---

<details><summary>For maintainers: what's in <code>app/</code></summary>

Plain scripts, no build step, so it works from a double-click.

- `lessons.js`: all lesson text, questions and hints. The step format is described at the top.
- `contract.js`, `handlers.js`: the starting contract and the starter Python files.
- `harness.js`: the Python checks. `python.js`: runs them with Pyodide in a web worker.
- `server.js`: the simulated, deliberately flawed API.
- `codeview.js`, `demos.js`, `main.js`, `style.css`: the viewer/editor, interactive panels, page logic, look.
- `vendor/js-yaml.min.js`: js-yaml 4.1.0 (MIT), used to check contract edits.
</details>
