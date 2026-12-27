// The orders API, simulated in the page. Deliberately flawed: each bug marked
// NAIVE BUG is one a lesson teaches. `keys: true` turns on the idempotency fix,
// which the timeouts lesson uses.
(() => {
  const PRODUCTS = {
    1: { id: 1, name: 'Widget', priceCents: 500 },
    2: { id: 2, name: 'Gadget', priceCents: 1200 },
    3: { id: 3, name: 'Gizmo', priceCents: 250 },
  };
  const TOKENS = { 'alice-token': 'alice', 'bob-token': 'bob' };
  const order = (id, userId, productId, qty, status = 'pending') =>
    ({ id, userId, items: [{ productId, qty }], totalCents: PRODUCTS[productId].priceCents * qty, status });
  const SEEDS = {
    basic: () => [order(1, 'alice', 1, 2), order(2, 'bob', 2, 1)],
    paid: () => [order(1, 'alice', 1, 2, 'paid'), order(2, 'bob', 2, 1, 'paid')],
    many: () => [order(1, 'alice', 1, 2), order(2, 'bob', 2, 1), order(3, 'alice', 3, 1), order(4, 'alice', 2, 1),
      order(5, 'bob', 1, 1), order(6, 'alice', 3, 4), order(7, 'alice', 1, 1)],
  };

  class OrdersApi {
    constructor() { this.reset('basic'); }

    reset(seed, { keys = false } = {}) {
      this.orders = {};
      SEEDS[seed]().forEach(o => { this.orders[o.id] = o; });
      this.nextId = Object.keys(this.orders).length + 1;
      this.keys = keys; this.seen = {};
    }

    user(req) { return TOKENS[(req.token || '').trim()] || null; }

    // Returns { status, body, stages }. stages: what each step of the lifecycle did.
    handle(req) {
      const path = req.path.split('?')[0];
      const st = { parse: 'ok', authenticate: 'ok', authorize: 'skipped', validate: 'skipped', work: 'ok' };
      const done = (status, body, stages = {}) => ({ status, body: body === undefined ? undefined : structuredClone(body), stages: { ...st, ...stages } });
      const stop = { work: 'none' };

      if (req.method === 'GET' && path === '/products')
        return done(200, Object.values(PRODUCTS), { authenticate: 'na', authorize: 'na', validate: 'na' });

      const user = this.user(req);
      const known = /^\/orders(\/[^/]+(\/cancel)?)?$/.test(path);
      if (known && !user)
        return done(401, { error: 'missing or invalid token' }, { authenticate: 'stop', authorize: 'none', validate: 'none', ...stop });

      if (path === '/orders' && req.method === 'GET')
        // NAIVE BUG: returns EVERY order (no owner filter), and no pagination.
        return done(200, Object.values(this.orders), { validate: 'na' });

      if (path === '/orders' && req.method === 'POST') {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const items = body.items ?? [];
        if (this.keys) {
          if (req.key && this.seen[req.key]) return done(200, this.orders[this.seen[req.key]], { authorize: 'na', validate: 'ok', work: 'none' });
          const id = this.nextId++;
          const totalCents = items.reduce((n, i) => n + (PRODUCTS[i.productId]?.priceCents || 0) * i.qty, 0);
          this.orders[id] = { id, userId: user, items, totalCents, status: 'pending' };
          if (req.key) this.seen[req.key] = id;
          return done(201, this.orders[id], { authorize: 'na', validate: 'ok' });
        }
        const id = this.nextId++;
        // NAIVE BUG: trusts the client's total and status, validates nothing,
        // ignores Idempotency-Key, and returns 200 instead of 201.
        this.orders[id] = { id, userId: user, items, totalCents: body.totalCents ?? 0, status: body.status ?? 'pending' };
        return done(200, this.orders[id], { authorize: 'na' });
      }

      const m = path.match(/^\/orders\/([^/]+)(\/cancel)?$/);
      const o = m && this.orders[m[1]];
      if (m && !m[2] && req.method === 'GET') {
        // NAIVE BUG: a missing order is 200 null, not 404.
        if (!o) return done(200, null, { validate: 'na' });
        // NAIVE BUG: no ownership check, returns anyone's order.
        return done(200, o, { validate: 'na' });
      }
      if (m && m[2] && req.method === 'POST') {
        if (!o) return done(404, { error: 'not found' }, { validate: 'na', ...stop });
        o.status = 'cancelled';   // NAIVE BUG: no ownership check here either.
        return done(200, o, { validate: 'na' });
      }
      return done(404, { error: 'not found' }, { authenticate: 'none', authorize: 'none', validate: 'none', ...stop });
    }
  }
  window.PRODUCTS = PRODUCTS;
  window.OrdersApi = OrdersApi;
})();
