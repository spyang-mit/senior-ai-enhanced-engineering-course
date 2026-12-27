// The Python side of the coding lessons. Runs inside Pyodide, in a web worker.
// check(drill, code) fires a battery of requests at the learner's handle();
// live(payload) lets the same handler answer requests from the "Try it" tab.
window.HARNESS_PY = String.raw`
import contextlib, copy, io, json, traceback

PRODUCTS = {
    1: {"id": 1, "name": "Widget", "priceCents": 500},
    2: {"id": 2, "name": "Gadget", "priceCents": 1200},
    3: {"id": 3, "name": "Gizmo", "priceCents": 250},
}


class Req:
    def __init__(self, method="POST", body=None, headers=None, query=None,
                 order_id=None, path="/orders"):
        self.method = method
        self.body = body if body is not None else {}
        self.headers = {k.lower(): v for k, v in (headers or {}).items()}
        self.query = query or {}
        self.order_id = order_id
        self.path = path

    def header(self, name, default=None):
        return self.headers.get(name.lower(), default)


class Ctx:
    def __init__(self, user="alice", orders=None, last_id=1000):
        self.products = copy.deepcopy(PRODUCTS)
        self.orders = orders if orders is not None else {}
        self.user = user
        self.idempotency = {}
        self._next = last_id

    def new_id(self):
        self._next += 1
        return self._next


class CountingOrder(dict):
    """An order that counts how often it is set to refunded."""
    refunds = 0

    def __setitem__(self, k, v):
        if k == "status" and v == "refunded":
            self.refunds += 1
        super().__setitem__(k, v)

    def update(self, *a, **kw):
        for k, v in dict(*a, **kw).items():
            self[k] = v


def _describe(e, name):
    """(message, line in the learner's file or None)"""
    if isinstance(e, SyntaxError):
        return f"{type(e).__name__}: {e.msg}", e.lineno
    line = None
    for frame in traceback.extract_tb(e.__traceback__):
        if frame.filename == name:
            line = frame.lineno
    return f"{type(e).__name__}: {e}", line


def _load(code, name):
    ns = {"__name__": "learner_handler"}
    exec(compile(code, name, "exec"), ns)
    if not callable(ns.get("handle")):
        raise AttributeError("your file must define a function named handle(req, ctx)")
    return ns["handle"]


class Checker:
    def __init__(self, handler, name):
        self.h, self.name = handler, name
        self.results, self.line = [], None

    def check(self, desc, cond, detail=""):
        self.results.append({"desc": desc, "ok": bool(cond),
                             "detail": "" if cond else str(detail).replace("got None: ", "", 1)[:400]})

    def call(self, req, ctx):
        try:
            out = self.h(req, ctx)
        except Exception as e:
            msg, line = _describe(e, self.name)
            self.line = self.line or line
            return None, f"your handler crashed: {msg}" + (f" (line {line})" if line else "")
        if not (isinstance(out, tuple) and len(out) == 2):
            return None, f"handle() must return (status, body), got {out!r}"
        return out


def _get(b, k):
    return b.get(k) if isinstance(b, dict) else None


def drill_validate(c):
    s, b = c.call(Req(body={"items": [{"productId": 1, "qty": 2}]}), Ctx())
    c.check("valid order → 201", s == 201, f"got {s}: {b}")
    c.check("valid order total computed server-side (2 × 500 = 1000)", _get(b, "totalCents") == 1000, f"got {b}")
    for desc, items in [("qty < 1 → 400", [{"productId": 1, "qty": 0}]),
                        ("unknown productId → 400", [{"productId": 999, "qty": 1}]),
                        ("empty items → 400", [])]:
        ctx = Ctx()
        s, b = c.call(Req(body={"items": items}), ctx)
        c.check(desc, s == 400, f"got {s}: {b}")
        if s == 400:
            c.check("  …with an error message, and nothing stored", bool(_get(b, "error")) and not ctx.orders,
                    f"body {b}, orders stored: {len(ctx.orders)}")


def drill_codes(c):
    s, b = c.call(Req(body={"items": [{"productId": 1, "qty": 1}]}), Ctx())
    c.check("create → 201 (not 200)", s == 201, f"got {s}: {b}")
    mine = {1: {"id": 1, "userId": "alice", "items": [], "totalCents": 0, "status": "pending"}}
    s, b = c.call(Req(method="GET", order_id=424242, path="/orders/424242"), Ctx(orders=copy.deepcopy(mine)))
    c.check("GET a missing order → 404", s == 404, f"got {s}: {b}")
    s, b = c.call(Req(method="GET", order_id=1, path="/orders/1"), Ctx(orders=copy.deepcopy(mine)))
    c.check("GET an order that exists → still 200", s == 200, f"got {s}: {b}")


def drill_idempotent(c):
    ctx = Ctx()
    body = {"items": [{"productId": 1, "qty": 1}]}
    s1, b1 = c.call(Req(body=body, headers={"Idempotency-Key": "k1"}), ctx)
    c.check("first create → 201", s1 == 201, f"got {s1}: {b1}")
    id1 = _get(b1, "id")
    s2, b2 = c.call(Req(body=body, headers={"Idempotency-Key": "k1"}), ctx)
    c.check("retry with the SAME key returns the SAME order", id1 is not None and id1 == _get(b2, "id"),
            f"first id={id1}, retry id={_get(b2, 'id')}")
    c.check("the retry returns 200 (existing), not 201 (created)", s2 == 200,
            f"got {s2}. A deduped replay created nothing new, so it's a 200")
    c.check("the retry did NOT create a second order", len(ctx.orders) == 1, f"orders now = {len(ctx.orders)}")
    s3, b3 = c.call(Req(body=body, headers={"Idempotency-Key": "k2"}), ctx)
    id3 = _get(b3, "id")
    c.check("a DIFFERENT key creates a new order", id3 is not None and id3 != id1, f"got id {id3}, first was {id1}")
    ctx = Ctx()
    c.call(Req(body=body), ctx)
    c.call(Req(body=body), ctx)
    c.check("with NO key, each create still makes its own order", len(ctx.orders) == 2, f"orders now = {len(ctx.orders)}")


def drill_price(c):
    s, b = c.call(Req(body={"items": [{"productId": 2, "qty": 1}], "totalCents": 1, "price": 1}), Ctx())
    c.check("create → 201", s == 201, f"got {s}: {b}")
    c.check("forged total of 1 is ignored; catalog says 1 × 1200 = 1200", _get(b, "totalCents") == 1200, f"got {b}")
    s, b = c.call(Req(body={"items": [{"productId": 1, "qty": 2}, {"productId": 3, "qty": 3}]}), Ctx())
    c.check("several items add up (2 × 500 + 3 × 250 = 1750)", _get(b, "totalCents") == 1750, f"got {b}")


def drill_status(c):
    s, b = c.call(Req(body={"items": [{"productId": 1, "qty": 1}], "status": "paid"}), Ctx())
    c.check("create → 201", s == 201, f"got {s}: {b}")
    c.check("client-sent 'paid' is ignored; the order is 'pending'", _get(b, "status") == "pending", f"got {b}")


def drill_auth(c):
    def seed():
        return {1: {"id": 1, "userId": "alice", "items": [], "totalCents": 0, "status": "pending"},
                2: {"id": 2, "userId": "bob", "items": [], "totalCents": 0, "status": "pending"}}
    s, b = c.call(Req(method="GET", order_id=1, path="/orders/1"), Ctx(orders=seed()))
    c.check("owner can read their own order → 200", s == 200, f"got {s}: {b}")
    s, b = c.call(Req(method="GET", order_id=2, path="/orders/2"), Ctx(orders=seed()))
    c.check("reading someone else's order → 404", s == 404, f"got {s}: {b}")
    c.check("…and does NOT leak the other user's order", s is not None and "bob" not in str(b), f"got {b}")
    s, b = c.call(Req(method="GET", order_id=2, path="/orders/2"), Ctx(user="bob", orders=seed()))
    c.check("Bob can still read Bob's order → 200", s == 200, f"got {s}: {b}")


def drill_pagination(c):
    def seed():
        return {i: {"id": i, "userId": "alice" if i < 6 else "bob", "items": [],
                    "totalCents": 0, "status": "pending"} for i in range(1, 8)}
    s, b = c.call(Req(method="GET", query={"limit": "2", "offset": "0"}), Ctx(orders=seed()))
    items = _get(b, "items")
    c.check("list → 200", s == 200, f"got {s}: {b}")
    c.check("total counts only the caller's orders (5, not 7)", _get(b, "total") == 5, f"got {b}")
    c.check("limit=2 returns 2 items", isinstance(items, list) and len(items) == 2, f"got {items}")
    c.check("returned items belong to the caller",
            isinstance(items, list) and all(it.get("userId") == "alice" for it in items), f"got {items}")
    s, b = c.call(Req(method="GET", query={"limit": "2", "offset": "4"}), Ctx(orders=seed()))
    items = _get(b, "items")
    c.check("offset=4, limit=2 returns the last 1 of 5", isinstance(items, list) and len(items) == 1, f"got {items}")
    s, b = c.call(Req(method="GET"), Ctx(orders=seed()))
    items = _get(b, "items")
    c.check("no limit or offset → the defaults apply, all 5 come back", isinstance(items, list) and len(items) == 5, f"got {s}: {b}")


def drill_refund(c):
    def seed():
        return {1: CountingOrder({"id": 1, "userId": "alice", "items": [{"productId": 1, "qty": 2}],
                                  "totalCents": 1000, "status": "paid"}),
                2: CountingOrder({"id": 2, "userId": "bob", "items": [], "totalCents": 500, "status": "paid"})}

    def req(key, oid=1):
        return Req(order_id=oid, path=f"/orders/{oid}/refund", headers={"Idempotency-Key": key} if key else {},
                   body={"amountCents": 999999, "refundedCents": 999999, "totalCents": 999999})
    ctx = Ctx(orders=seed())
    order = ctx.orders[1]
    s, b = c.call(req("r1"), ctx)
    c.check("owner refunds their order → 200", s == 200, f"got {s}: {b}")
    c.check("order status becomes 'refunded'", ctx.orders[1]["status"] == "refunded", f"got {ctx.orders[1]['status']}")
    c.check("forged amount of 999999 is ignored; refunds the order's own 1000", _get(b, "refundedCents") == 1000, f"got {b}")
    s, b = c.call(req("r1"), ctx)
    c.check("retry with the same key → 200 with the same refundedCents",
            s == 200 and _get(b, "refundedCents") == 1000, f"got {s}: {b}")
    c.check("…and the refund is not carried out twice", s == 200 and order.refunds <= 1, f"refund ran {order.refunds} times")
    ctx = Ctx(user="bob", orders=seed())
    s, b = c.call(req("x"), ctx)
    c.check("a non-owner cannot refund → 404", s == 404, f"got {s}: {b}")
    c.check("…and the order is left alone", s is not None and ctx.orders[1]["status"] == "paid", f"status is {ctx.orders[1]['status']}")
    s, b = c.call(req(None, 999), Ctx(orders=seed()))
    c.check("refunding a missing order → 404", s == 404, f"got {s}: {b}")


def check(drill, code):
    name = drill + ".py"
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        try:
            handler = _load(code, name)
        except Exception as e:
            msg, line = _describe(e, name)
            return json.dumps({"ok": False, "results": [], "error": msg, "line": line, "printed": out.getvalue()[-2000:]})
        c = Checker(handler, name)
        try:
            globals()["drill_" + drill](c)
        except Exception as e:
            c.check("the checks could finish", False, f"your handler left the data in an unexpected state: {type(e).__name__}: {e}")
    return json.dumps({"ok": all(r["ok"] for r in c.results), "results": c.results,
                       "line": c.line, "printed": out.getvalue()[-2000:]})


_live = {"epoch": None, "ctx": None}


def live(payload):
    p = json.loads(payload)
    if _live["epoch"] != p["epoch"]:
        _live["ctx"] = Ctx(orders={int(k): v for k, v in p["orders"].items()}, last_id=p["nextId"] - 1)
        _live["epoch"] = p["epoch"]
    ctx = _live["ctx"]
    ctx.user = p["user"]
    r = p["req"]
    name = p["drill"] + ".py"
    res = {}
    with contextlib.redirect_stdout(io.StringIO()):
        try:
            c = Checker(_load(p["code"], name), name)
            s, b = c.call(Req(r["method"], r["body"], r["headers"], r["query"], r["orderId"], r["path"]), ctx)
            if isinstance(s, int):
                res = {"status": s, "body": b}
            else:
                res = {"error": b if s is None else f"the status must be a number, got {s!r}", "line": c.line}
        except Exception as e:
            msg, line = _describe(e, name)
            res = {"error": msg, "line": line}
    res["orders"] = ctx.orders
    res["nextId"] = ctx._next + 1
    return json.dumps(res, default=str)
`;
