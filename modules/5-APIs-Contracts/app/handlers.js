// Starter handlers for the coding lessons. Learners edit copies, saved in their browser.
window.HANDLER_SEEDS = {

validate: String.raw`# Validate the create payload at the boundary.
#
# Contract (orders-api.yaml, POST /orders):
#   * 400 + {"error": "..."} when items is empty, any qty < 1, or a productId
#     is unknown.
#   * otherwise 201 with a server-computed total and status "pending".
#
# The naive handler below creates the order WITHOUT checking anything (an
# unknown product even crashes it). Reject bad input with 400 BEFORE creating.
#
# handle(req, ctx) -> (status, body)
#   req.body        the parsed JSON body, e.g. {"items": [{"productId":1,"qty":2}]}
#   ctx.products    {id: {"id","name","priceCents"}}  -- the price source of truth
#   ctx.user        the authenticated user id
#   ctx.new_id()    a fresh order id
#   ctx.orders      dict of id -> order (store the new order here)

def handle(req, ctx):
    items = req.body.get("items", [])

    # TODO(you): validate 'items' and return (400, {"error": "..."}) when it is
    # empty, when any qty < 1, or when any productId is not in ctx.products.

    total = 0
    for it in items:
        p = ctx.products.get(it["productId"])
        total += p["priceCents"] * it["qty"]   # naive: assumes the product exists

    oid = ctx.new_id()
    order = {"id": oid, "userId": ctx.user, "items": items,
             "totalCents": total, "status": "pending"}
    ctx.orders[oid] = order
    return (201, order)
`,

codes: String.raw`# Return the right status codes.
#
# Contract: a successful create is 201 Created (not 200); a GET for an order
# that doesn't exist is 404 Not Found (not 200).
#
# handle(req, ctx) -> (status, body)
#   req.method    "POST" (create) or "GET" (fetch one)
#   req.order_id  the {id} on a GET
#   ctx.orders    dict of id -> order

def handle(req, ctx):
    if req.method == "POST":
        items = req.body.get("items", [])
        total = sum(ctx.products[it["productId"]]["priceCents"] * it["qty"] for it in items)
        oid = ctx.new_id()
        order = {"id": oid, "userId": ctx.user, "items": items,
                 "totalCents": total, "status": "pending"}
        ctx.orders[oid] = order
        # TODO(you): a successful create should be 201 Created, not 200.
        return (200, order)

    if req.method == "GET":
        order = ctx.orders.get(req.order_id)
        # TODO(you): if there is no such order, return 404 (not 200 with null).
        return (200, order)

    return (404, {"error": "not found"})
`,

idempotent: String.raw`# Make create idempotent with an Idempotency-Key.
#
# Contract: if a create arrives with an Idempotency-Key header the server has
# seen before, it must return the SAME order it returned last time, instead of
# creating a second one. (This is what lets a client safely RETRY a create that
# timed out -- see the timeouts/retries task.)
#
# handle(req, ctx) -> (status, body)
#   req.header("Idempotency-Key")  the key, or None
#   ctx.idempotency                a dict you can use to remember keys -> orders
#   ctx.new_id(), ctx.orders, ctx.user, ctx.products as before

def handle(req, ctx):
    key = req.header("Idempotency-Key")

    # TODO(you): if 'key' is set AND you've already stored an order for it in
    # ctx.idempotency, return that same order now (do NOT create a new one).

    items = req.body.get("items", [])
    total = sum(ctx.products[it["productId"]]["priceCents"] * it["qty"] for it in items)
    oid = ctx.new_id()
    order = {"id": oid, "userId": ctx.user, "items": items,
             "totalCents": total, "status": "pending"}
    ctx.orders[oid] = order

    # TODO(you): if 'key' is set, remember this order under it so a retry finds it.
    return (201, order)
`,

price: String.raw`# Never trust the client's price. The server computes the total.
#
# Contract: totalCents is server-authoritative. The client sends only items
# (productId + qty). Any client-sent total/price MUST be ignored.
#
# The naive handler below trusts a client-sent totalCents -- so a shopper can
# forge a $0.01 order. Compute the total yourself from ctx.products instead.
#
# handle(req, ctx) -> (status, body)

def handle(req, ctx):
    items = req.body.get("items", [])

    # NAIVE BUG: trusts a client-sent total (defaults to 0 if absent).
    total = req.body.get("totalCents", 0)
    # TODO(you): ignore any client-sent total. Compute it from ctx.products --
    # the sum of priceCents * qty across items.

    oid = ctx.new_id()
    order = {"id": oid, "userId": ctx.user, "items": items,
             "totalCents": total, "status": "pending"}
    ctx.orders[oid] = order
    return (201, order)
`,

status: String.raw`# The order status is server-controlled, not client-supplied.
#
# Contract: a brand-new order is ALWAYS "pending". The lifecycle
# (pending -> paid -> shipped ...) is driven by the server, never by the create
# payload. The naive handler lets the client set status -- so anyone can create
# an order that's already "paid" without paying. Force it to "pending".
#
# handle(req, ctx) -> (status, body)

def handle(req, ctx):
    items = req.body.get("items", [])
    total = sum(ctx.products[it["productId"]]["priceCents"] * it["qty"] for it in items)

    # NAIVE BUG: takes the status from the client.
    status = req.body.get("status", "pending")
    # TODO(you): ignore any client-sent status; a new order is always "pending".

    oid = ctx.new_id()
    order = {"id": oid, "userId": ctx.user, "items": items,
             "totalCents": total, "status": status}
    ctx.orders[oid] = order
    return (201, order)
`,

auth: String.raw`# Authorization: only the owner may read an order.
#
# Contract: GET /orders/{id} returns the order only if the caller owns it;
# otherwise 404 (we don't even reveal that someone else's order exists).
#
# The naive handler returns any order to any authenticated user -- so Alice can
# read Bob's order. Add the ownership check.
#
# handle(req, ctx) -> (status, body)
#   req.order_id   the {id}
#   ctx.user       the authenticated caller
#   ctx.orders     dict of id -> order  (each has a "userId")

def handle(req, ctx):
    order = ctx.orders.get(req.order_id)
    if not order:
        return (404, {"error": "not found"})

    # TODO(you): only the owner may read it. If order["userId"] != ctx.user,
    # return 404 (don't leak that it exists). 401 vs 403 vs 404: the caller IS
    # authenticated (401 is for no/invalid token); here we choose 404 so we
    # don't confirm another user's order even exists.

    return (200, order)
`,

pagination: String.raw`# List YOUR orders, paginated.
#
# Contract: GET /orders returns only the caller's orders, as
#   {"total": <count of the caller's orders>, "items": [<one page>]}
# honoring ?limit (default 20) and ?offset (default 0).
#
# The naive handler returns EVERY order (all users), unpaginated, in the wrong
# shape. Fix all three.
#
# handle(req, ctx) -> (status, body)
#   req.query      {"limit": "2", "offset": "0"}  -- values are STRINGS
#   ctx.user       the caller
#   ctx.orders     dict of id -> order

def handle(req, ctx):
    # NAIVE BUG: every order, everyone's, no pagination, wrong shape.
    all_orders = list(ctx.orders.values())

    # TODO(you):
    #   1) keep only orders where userId == ctx.user
    #   2) read limit/offset from req.query (they're strings; default 20 / 0)
    #   3) return (200, {"total": <count of the caller's orders>,
    #                    "items": <the requested slice>})

    return (200, all_orders)
`,

refund: String.raw`# CAPSTONE -- implement POST /orders/{id}/refund from the contract you extended.
#
# This is yours to build. The conformance harness ("Run checks") enforces the
# contract; make every requirement below true.
#
# Requirements:
#   * Only the order's OWNER may refund it. A non-owner gets 404 (don't leak
#     that someone else's order exists).
#   * A missing order -> 404.
#   * On success -> 200, set the order's status to "refunded", and return
#     {"refundedCents": <the order's server-side totalCents>}. Never trust a
#     client-supplied amount.
#   * Idempotent: a retry with the same Idempotency-Key must not refund twice --
#     return 200 with the same refundedCents.
#
# handle(req, ctx) -> (status, body)
#   req.order_id                    the {id} from the path
#   req.header("Idempotency-Key")   the key, or None
#   ctx.user, ctx.orders, ctx.idempotency are available.

def handle(req, ctx):
    # TODO(you): implement the refund per the contract above.
    raise NotImplementedError("implement the refund handler")
`,
};
