// The lessons, in order. Each is a list of steps; entering a step drives the left panel.
//
// Step fields
//   h, html        heading and text. S('text', path, {...}) makes a link that spotlights the contract.
//   show           what the left panel shows: { tab, spots: [{ path | find, label, tone, mark, head, pin }] }
//   req, btn       a request the step sends; `after` appears once it has run; `mark` = response keys to box
//   ask            multiple choice: { q, o: [4], a: index, x: explanation, look: spots for "show me where" }
//   click          answer by clicking a contract line: { q, accept: [paths], x, miss }
//   code           a handler to write: { drill, goal, hints, replay, after }
//   contract       a contract edit: { goal, hints, need: [...], tips: [...] } (checks live in main.js)
(() => {
  const S = (text, path, { label = '', tone = 'a', mark = '' } = {}) =>
    `<button type="button" class="spot tone-${tone}" data-path="${path}" data-label="${label}" data-tone="${tone}" data-mark='${mark}'>${text}</button>`;
  const contract = (...spots) => ({ tab: 'contract', spots });
  const at = (path, label, tone, mark) => ({ path, label, tone, mark });

  const POST = 'paths|/orders|post';
  const create = (body, extra = {}) => ({ m: 'POST', p: '/orders', u: 'alice', b: body, ...extra });
  const get = (p, extra = {}) => ({ m: 'GET', p, u: 'alice', ...extra });
  const widget = { items: [{ productId: 1, qty: 1 }] };
  const garbage = { items: [{ productId: 999, qty: 0 }] };
  const forgedPrice = { items: [{ productId: 2, qty: 1 }], totalCents: 1 };
  const forgedPaid = { items: [{ productId: 1, qty: 1 }], status: 'paid' };

  window.LESSONS = [

  // ------------------------------------------------------------ Contract-first
  { id: 'why', cat: 'Contract-first', title: 'Why an API needs a contract', demo: 'why',
    why: `Plenty of the APIs you'll work with have no contract. A senior engineer notices what that costs, and knows how to fix it: write down the agreement once, in a form that both people and tools can read. That's what the rest of this module trains you to do.`,
    steps: [
      { h: 'Imagine being handed this', show: { tab: 'demo', set: 'wiki' },
        html: `<p>This module is built around one file: a description of an API, written in a standard format called <strong>OpenAPI</strong>. Before you read it, it helps to know why anyone bothers.</p>
          <p>You're building an app that places orders through another team's API. On the left is what they gave you: a wiki page. Read it, then look at the questions underneath. Can you answer them?</p>
          <p>For most of the web's history, this was normal. You read whatever docs existed, tried requests until something worked, and asked the person who wrote the server.</p>
          <p>Now switch the left panel to <strong>An OpenAPI contract</strong>.</p>` },
      { show: { tab: 'demo', set: 'wiki' }, ask: { q: `A teammate's REST API has only a short wiki page. What's the biggest problem for someone writing a client?`,
          o: ['Wiki pages load too slowly for programs to call', 'REST APIs refuse requests from undocumented clients', 'They must guess at types, rules and errors the page leaves out', 'JSON cannot be parsed without a published schema'], a: 2,
          x: `JSON parses fine and requests go through. The trouble is everything the page doesn't say: is qty required, are totals in dollars or cents, what does an error look like? Each gap becomes a guess, and each wrong guess becomes a bug.` } },
      { h: 'How we got here', show: { tab: 'demo', set: 'history' },
        html: `<p><strong>OpenAPI is a fairly modern idea.</strong> REST got its name in 2000, and it's a <em>style</em>, not a file format. It never said how to write down which endpoints exist or what they accept.</p>
          <p>The older SOAP world did have a standard for that, called WSDL, and tools could generate client code from it. But it was heavy, verbose XML. As developers moved to simpler REST and JSON, they mostly left the machine-readable contract behind.</p>
          <p>Swagger brought the idea back in a friendlier form around 2011. In 2015 it was handed to a vendor-neutral group under the Linux Foundation, and became <strong>OpenAPI</strong>. That's why you'll still hear people say "Swagger".</p>` },
      { show: { tab: 'demo', set: 'history' }, ask: { q: 'Why did so many REST APIs get built without a machine-readable contract?',
          o: ['HTTP did not support documentation until 2015', 'Contracts were only legal for commercial APIs', 'JSON was too new for any tool to describe', 'REST is a style, and it set no standard way to describe an API'], a: 3,
          x: `REST describes how to design around resources and HTTP. It leaves "how do I tell client developers what's here?" open, so every team improvised. OpenAPI later filled that gap; it was never a required part of REST.` } },
      { h: 'One file, any language', show: { tab: 'demo', set: 'codegen' },
        html: `<p>Here's the powerful part. An OpenAPI file isn't Python or Java. It's <strong>language-agnostic</strong>: plain YAML (or JSON) that any language can read.</p>
          <p>So tools can <strong>generate client code</strong> from it. Pick a language on the left. This page is building those types from the module's real contract, right now.</p>
          <p>Then press <strong>Add a field to the contract</strong> and switch languages again. One edit, and every client can be regenerated to match.</p>
          <p>If you publish your server's OpenAPI file, anyone can cheaply generate a client in the language they prefer, without asking you for one. In a typed language, a mistake like <code>qty: "two"</code> is caught while they're coding, not after they ship.</p>` },
      { show: { tab: 'demo', set: 'codegen' }, ask: { q: `Your server is written in Python. A partner's app is written in Java. How does publishing your OpenAPI file help them?`,
          o: ['It converts your Python server into a Java server they can host', 'It lets their Java program import your Python functions directly', 'They can generate a typed Java client from it', 'It makes your server reply with Java objects in place of JSON'], a: 2,
          x: `The file describes the interface, not your code, so your server's language doesn't matter. Tools such as OpenAPI Generator turn it into client code for Java, TypeScript, Python and many others. On the wire, it's still just HTTP and JSON.` } },
      { show: { tab: 'demo', set: 'codegen' }, ask: { q: 'You add a field to the contract. What happens to the clients that were already generated from it?',
          o: ['They update themselves the next time they call the API', 'They match again once someone regenerates them', 'They stop working until the field is removed', 'They are rewritten by the server when it restarts'], a: 1,
          x: `Generated code is a snapshot of the contract. Teams rerun the generator, often automatically in their build, to pick up changes. An added response field usually doesn't break an old client; it just doesn't know about it yet.` } },
      { h: `What you'll find at work`, show: { tab: 'demo', set: 'history' },
        html: `<p>Don't expect every API to come with one of these. A great many REST APIs in use today, older and internal ones especially, still have <strong>no OpenAPI file or anything like it</strong>. You'll be reading source code and asking around.</p>
          <p>OpenAPI isn't the only answer, either. <strong>GraphQL</strong> and <strong>gRPC</strong> are different ways to build APIs that have a schema built in. For REST, OpenAPI is the one you're most likely to meet.</p>
          <p>And a contract is only a promise. Nothing in the file forces the server to keep it. If the code changes and the file doesn't, they <strong>drift</strong> apart, and a wrong contract can mislead people more than none.</p>
          <p>So this module has two halves: <strong>write</strong> the contract, then make the server <strong>honor</strong> it.</p>` },
      { show: { tab: 'demo', set: 'history' }, ask: { q: 'A company publishes an OpenAPI file for its API. What does that guarantee about the running server?',
          o: ['Every response is checked against the file automatically', 'The server was generated from the file, so the two always match', 'The API is secure, since the file lists its auth rules', 'Nothing by itself: the server can still drift from the file'], a: 3,
          x: `The file is a promise, and someone has to keep it. Teams use tests, validation or code generation to hold the server to it. In this module you'll do it by hand: a contract that says one thing, a server that does another, and you closing the gap.` } },
    ] },

  { id: 'anatomy', cat: 'Contract-first', title: 'Read the contract: anatomy',
    why: `You can't own or defend a contract you can't read. Knowing where each kind of information lives (endpoints, data shapes, servers) is the foundation for authoring, implementing and reviewing an API.`,
    steps: [
      { h: 'This file is the API', show: contract(at('info', 'name and version', 'b'), at('servers', 'base URL', 'a'), at('components', 'reusable definitions', 'c'), at('paths', 'every endpoint', 'ok')),
        html: `<p>Here's the real thing. In Module 4 you skimmed a contract; here you <strong>own</strong> one, so it's worth understanding fully. It's open in the left panel, and it stays there for the whole module.</p>
          <p>An OpenAPI contract has four main sections. Click each one to find it:</p>
          <ul><li>${S('info', 'info', { tone: 'b', label: 'name and version' })}: the name and version of the API</li>
          <li>${S('servers', 'servers', { label: 'base URL' })}: the base URL(s) the API is reachable at</li>
          <li>${S('components', 'components', { tone: 'c', label: 'reusable definitions' })}: reusable definitions (objects, security schemes), written <strong>once</strong></li>
          <li>${S('paths', 'paths', { tone: 'ok', label: 'every endpoint' })}: every URL and the operations (get, post…) it supports</li></ul>
          <p>Words with a dotted underline have a short definition. Point at one to read it.</p>` },
      { h: 'Base URL + path = the real address', show: contract(at('servers', 'base URL', 'a', 'http://localhost:8080'), at('paths|/orders', '+ path', 'b', '/orders')),
        html: `<p>A path is written <strong>relative</strong> to the server's base URL. The two combine to form the address a client calls:</p>
          <p>${S('http://localhost:8080', 'servers', { label: 'base URL' })} + ${S('/orders', 'paths|/orders', { tone: 'b', label: '+ path' })} = <code>http://localhost:8080/orders</code></p>
          <p>The big idea: this one document <strong>is</strong> the interface between client and server. Both sides code against it, so they can be built and tested independently, without either seeing the other's code.</p>` },
      { click: { q: 'Find the base URL. Click the line in the contract that gives it.', accept: ['servers'],
          x: 'That url is the base every path hangs off.', miss: `The base URL has a top-level section of its own, above components.` } },
      { ask: { q: `Which top-level section lists the API's URLs and their operations (get/post/...)?`, o: ['info', 'servers', 'components', 'paths'], a: 3,
          x: `paths maps each URL (like /orders) to its operations. It's the catalog of endpoints.`, look: [at('paths', 'look in here')] } },
      { ask: { q: 'What is the main payoff of writing this contract BEFORE the code?',
          o: ['It makes the server run measurably faster', 'Client and server can be built independently from one shared document', 'It removes the need to write any tests', 'It lets the browser skip CORS checks'], a: 1,
          x: `The contract is the interface. Both sides code to it, so they can be built and tested in parallel without seeing each other's code.` } },
      { ask: { q: 'The servers: section lists http://localhost:8080. What is that?',
          o: ['The base URL that clients send their requests to', 'The database connection string the server uses internally', 'The list of user accounts allowed to log in', 'The folder where the server writes its logs'], a: 0,
          x: 'servers gives the base URL(s) the API answers on; every path hangs off it.', look: [at('servers', 'here')] } },
      { ask: { q: 'Where does the contract keep its reusable object definitions?', o: ['paths', 'info', 'components', 'servers'], a: 2,
          x: 'components (especially components/schemas) holds shared objects, referenced from many endpoints.', look: [at('components|schemas|Order', 'an object is defined here')] } },
      { ask: { q: 'The server base URL is http://localhost:8080 and one path is /orders. What full URL does a client call to create an order?',
          o: ['http://localhost:8080/orders', 'Just /orders — the base URL is only there for documentation', 'http://localhost:8080, with the path passed as a header', 'localhost/orders, without the port'], a: 0,
          x: 'The full endpoint URL is the server base URL + the path: http://localhost:8080 + /orders = http://localhost:8080/orders.', look: [at('servers', 'base URL'), at('paths|/orders', '+ path', 'b')] } },
    ] },

  { id: 'schemas', cat: 'Contract-first', title: 'Read the contract: schemas & $ref',
    why: `Strong, named types are what let someone write a correct client (or server) from the contract alone. And $ref is why a big API stays maintainable: one definition, many references, no copy-paste drift.`,
    steps: [
      { h: 'Define once, reference everywhere', show: contract(at('components|schemas|Order', 'the one definition', 'a'), { ...at(POST + '|responses|201', 'a reference to it', 'b', '"#/components/schemas/Order"') }),
        html: `<p>The heart of the file is <code>components/schemas</code>. Each data object (Product, OrderItem, NewOrder, Order, Error) is defined <strong>once</strong>, with strong types and a <code>required</code> list.</p>
          <p>Anywhere an endpoint needs one, it writes a reference instead of repeating the definition: <code>$ref: "#/components/schemas/Order"</code></p>
          <p>Follow the thread: ${S('the definition', 'components|schemas|Order', { label: 'the one definition' })} → ${S('used by create', POST + '|responses|201', { tone: 'b', label: 'reference', mark: '"#/components/schemas/Order"' })} → ${S('used by read', 'paths|/orders/{id}|get|responses|200', { tone: 'b', label: 'reference', mark: '"#/components/schemas/Order"' })} → ${S('used by list', 'paths|/orders|get|responses|200', { tone: 'b', label: 'reference', mark: '"#/components/schemas/Order"' })}. Fix the shape in one place, and all of them update.</p>` },
      { h: `Notice what's missing`, show: contract(at('components|schemas|NewOrder', 'what the client sends: items only', 'a'), at('components|schemas|Order|properties|totalCents', 'server-owned', 'c'), at('components|schemas|Order|properties|status', 'server-owned', 'c')),
        html: `<p>${S('Order', 'components|schemas|Order|properties|totalCents', { tone: 'c', label: 'server-owned' })} marks <code>totalCents</code> as "Computed by the server". ${S('NewOrder', 'components|schemas|NewOrder', { label: 'items only' })}, the body of a create, leaves out price, total and status entirely. Those are <strong>server-owned</strong>.</p>
          <p>And ${S('OrderItem', 'components|schemas|OrderItem|properties|qty', { tone: 'b', label: 'whole number, at least 1' })} types <code>qty</code> as <code>integer, minimum: 1</code>.</p>` },
      { h: 'Keywords vs. fields', show: contract(at('components|schemas|Order|properties|items', 'a FIELD: your data', 'b', 'items'), at('components|schemas|Order|properties|items|items', 'a KEYWORD: shape of each element', 'a', 'items')),
        html: `<p>Words like <code>type</code>, <code>properties</code>, <code>items</code>, <code>required</code> and <code>$ref</code> are schema <strong>keywords</strong>. They describe the shape and never appear in the actual JSON. The field names you choose (<code>id</code>, <code>userId</code>, <code>items</code>) are your <strong>data</strong>, and do appear.</p>
          <p>Order has both, spelled the same: ${S('items the field', 'components|schemas|Order|properties|items', { tone: 'b', label: 'a FIELD: your data', mark: 'items' })} and, inside it, ${S('items the keyword', 'components|schemas|Order|properties|items|items', { label: 'a KEYWORD: shape of each element', mark: 'items' })}, which says what each array element looks like. Same word, unrelated.</p>` },
      { click: { q: 'A client tries to order zero Widgets. Click the line of the contract that forbids it.', accept: ['components|schemas|OrderItem|properties|qty'],
          x: 'minimum: 1 rules out zero and negatives, and integer rules out 1.5. The client knows this without reading any server code.', miss: `You want the schema for one line of an order, and the field that holds "how many".` } },
      { ask: { q: 'The Order object is defined once in components/schemas. Elsewhere you see  $ref: "#/components/schemas/Order".  What does that do?',
          o: ['Copies the whole Order definition by hand into that spot each time', 'Points to the one Order definition so it is reused, not repeated', 'Defines a brand-new, unrelated Order type', 'Links out to an external website'], a: 1,
          x: 'A reference reuses the single definition. Change Order once and every endpoint that references it updates.' } },
      { ask: { q: `OrderItem types qty as 'integer, minimum: 1'. What does that tell a client?`,
          o: ['qty must be a whole number, and at least 1', 'qty is optional free-form text', 'qty may be any decimal value', 'qty is chosen by the server, not the client'], a: 0,
          x: 'Strong typing (integer + minimum: 1) tells the client the exact valid shape to send — no need to read server code.', look: [at('components|schemas|OrderItem|properties|qty', 'here')] } },
      { ask: { q: 'NewOrder (the create body) lists ONLY items — no price, total, or status. Why?',
          o: ['Those fields are not needed by anyone', 'The client is expected to set each of them in a later follow-up request', 'The contract simply forgot to include them', 'They are server-authoritative, so the client must not send them'], a: 3,
          x: `This is a security decision. Anyone can write a fake client, or just use curl, and send whatever they like. If the server accepted a price or status from the client, a thief could buy a $12 item for one cent, or mark an order "paid" without paying. So the contract leaves those fields out, and the server sets them itself. Leaving them out isn't enough on its own: the server must also ignore them if someone sends them anyway. You'll pull off this exact theft in a later lesson, then stop it.`, look: [at('components|schemas|NewOrder|description', 'read this')] } },
      { ask: { q: `The Order schema has  required: [id, userId, items, totalCents, status].  What does 'required' mean?`,
          o: ['These fields are optional and may be omitted safely', 'These fields are encrypted at rest', 'These fields must be present in a valid Order', 'These fields are deprecated and unused'], a: 2,
          x: 'required lists the fields that MUST appear; a response missing one does not conform to the contract.', look: [at('components|schemas|Order|required', 'here')] } },
      { ask: { q: `Order's 'items' field is an array, and under 'type: array' there is a second 'items:'. Why is that inner one also called 'items'?`,
          o: ['It has to match the field name (items) that was declared just above it', `'items' is the JSON Schema keyword for an array's element type`, 'It is a typo and should be deleted', 'It declares a second, separate array'], a: 1,
          x: `The inner 'items:' is a schema KEYWORD meaning 'the shape of each element' — required whenever type is array. Matching the field name is pure coincidence; rename the field and the keyword stays 'items'.`,
          look: [at('components|schemas|Order|properties|items', 'the field', 'b'), at('components|schemas|Order|properties|items|items', 'the keyword')] } },
    ] },

  { id: 'endpoint', cat: 'Contract-first', title: 'Read the contract: an endpoint',
    why: `An endpoint definition is a contract in miniature: inputs, outputs, auth, and failure modes. Reading one fluently is what lets you implement it, call it, or review an AI's version of it with confidence.`,
    steps: [
      { h: 'One operation, three parts', show: contract({ ...at(POST, 'the operation', 'ok', 'post'), head: true }, { ...at('paths|/orders', 'the path', 'ok', '/orders'), head: true, pin: true }, at(POST + '|security', 'who may call', 'a'), at(POST + '|requestBody', 'what you SEND', 'b'), at(POST + '|responses', 'what you GET BACK', 'c')),
        html: `<p>Put the pieces together on <code>POST /orders</code>:</p>
          <ul><li>${S('security', POST + '|security', { label: 'who may call' })}: this call needs a bearer token</li>
          <li>${S('requestBody', POST + '|requestBody', { tone: 'b', label: 'what you SEND' })}: references NewOrder, the typed JSON you <strong>send</strong></li>
          <li>${S('responses', POST + '|responses', { tone: 'c', label: 'what you GET BACK' })}: 201 → Order, plus 400 and 401 (and the 409 you'll add). The typed JSON you <strong>get back</strong>, per status code</li></ul>
          <p>That's the whole value of a typed contract: a client developer can build and test against it <strong>without ever seeing the server</strong>, and the server must honor exactly what's written.</p>` },
      { h: 'Two brackets, two meanings', show: contract({ ...at(POST + '|security', '', 'b', [{ t: '[ { bearerAuth: [] } ]' }, { t: '{ bearerAuth: [] }' }, { t: '[]' }]) }),
        html: `<p>The <code>security</code> line nests three things. From the outside in:</p>
          <ul><li><code>[ … ]</code> the <strong>outer list</strong> is your auth <em>options</em>. Any one of them satisfies it.</li>
          <li><code>{ bearerAuth: … }</code> is <strong>one option</strong>: a map of scheme name → the <em>scopes</em> it requires.</li>
          <li><code>[]</code> the <strong>inner list</strong> is those scopes. Bearer auth has none, so it's empty, but the spec still requires the array. (OAuth2 would list scopes here, such as <code>[orders:read]</code>.)</li></ul>
          <p>The name <code>bearerAuth</code> refers to ${S('the scheme defined in components', 'components|securitySchemes|bearerAuth', { tone: 'c', label: 'the scheme it names' })}.</p>` },
      { click: { q: 'A client sends an empty items list. Click the response in POST /orders that describes what comes back.', accept: [POST + '|responses|400'],
          x: '400: "Invalid body (empty items, qty < 1, or unknown productId)", with an Error object as the body.', miss: 'Look under paths › /orders › post › responses, and read the descriptions.' } },
      { ask: { q: 'Under POST /orders you see  security: [{ bearerAuth: [] }].  That means…',
          o: ['this endpoint is completely public, no token needed', 'this endpoint requires a bearer token', 'the responses will be encrypted', 'only GET requests are allowed here'], a: 1,
          x: `security ties the operation to the bearerAuth scheme in components, so a valid token is required to call it. Watch out for a lookalike: security: [] (an empty OUTER list) means the opposite, no authentication at all. And a valid token doesn't mean you may do anything: the server can still apply its own rules, such as only letting owners read their orders.`, look: [at(POST + '|security', 'this line'), at('components|securitySchemes', 'the scheme', 'b')] } },
      { ask: { q: 'requestBody references NewOrder and the 201 response references Order. What does that give a client developer?',
          o: [`Nothing genuinely useful until they read the server's code`, 'A fully rendered HTML form for the endpoint', 'The exact JSON to send and to expect back, without seeing the server', `A direct copy of the server's source code`], a: 2,
          x: 'Typed request + response schemas ARE the interface — you can build and test a client purely from the contract.' } },
      { ask: { q: `The responses block lists 201, 400, 401 (and the 409 you'll add). Why enumerate every status a caller might get?`,
          o: ['So the client knows each outcome and can handle it', 'To make the file longer', 'Because YAML requires exactly three responses', 'They are only documentation and are ignored by the server at runtime'], a: 0,
          x: 'Each declared status is a promise. The client codes for all of them — success, validation error, auth failure — instead of guessing.', look: [at(POST + '|responses', 'each one is a promise')] } },
      { ask: { q: 'Overall, what makes a strongly-typed contract like this so valuable?',
          o: ['It guarantees the server code contains no bugs whatsoever', 'It removes the need for any authentication', 'It makes the API respond faster', 'Client and server teams can build in parallel against one agreed interface'], a: 3,
          x: 'One typed interface both sides commit to is the core reason contracts exist: build independently, integrate with confidence.' } },
      { ask: { q: 'In  security: [{ bearerAuth: [] }],  what is the empty list [] after bearerAuth?',
          o: ['A meaningless placeholder that has no effect and can be deleted', 'The list of scopes required — empty because bearer auth has none', 'A list of the users allowed to call this endpoint', 'The list of HTTP methods the token is permitted to use'], a: 1,
          x: 'A scheme maps to its required SCOPES. Bearer auth has no scopes, so the list is empty (the spec still requires the array). OAuth2 would list scopes there, like [orders:read].', look: [at(POST + '|security', 'the inner brackets', 'a', { t: '[]' })] } },
    ] },

  { id: 'codes-read', cat: 'Contract-first', title: 'Status-code discipline',
    why: `Wrong codes are a real bug: a client that retries on 200-but-actually-failed, or treats a 400 as a 500 and pages an engineer at 3am. Honest codes are how systems coordinate.`,
    steps: [
      { h: 'The code says what happened', show: contract(at('paths|/orders|get|responses|200', '200 OK', 'ok'), at(POST + '|responses|201', '201 Created', 'ok'), at(POST + '|responses|400', '400 Bad Request', 'a'), at(POST + '|responses|401', '401 Unauthorized', 'a'), at('paths|/orders/{id}|get|responses|404', '404 Not Found', 'a')),
        html: `<p>Status codes are part of the contract. They tell a client what happened without parsing the body. The ones this API uses:</p>
          <table><tbody>
          <tr><td>200 OK</td><td>a read (or an idempotent replay) succeeded</td></tr><tr><td>201 Created</td><td>a new resource was made</td></tr>
          <tr><td>204 No Content</td><td>success, nothing to return</td></tr><tr><td>400 Bad Request</td><td>the body was malformed or failed validation</td></tr>
          <tr><td>401 Unauthorized</td><td>no or invalid credentials ("who are you?")</td></tr><tr><td>403 Forbidden</td><td>authenticated, but not allowed ("not for you")</td></tr>
          <tr><td>404 Not Found</td><td>no such resource (also: hiding someone else's)</td></tr><tr><td>409 Conflict</td><td>the request clashes with current state</td></tr></tbody></table>` },
      { h: 'Meet the live API', req: get('/orders/1', { u: '' }), btn: 'Read order 1 with no token', mark: ['error'],
        html: `<p>The <strong>Try it</strong> tab sends requests to the orders API. There are two demo users: <code>alice-token</code> is Alice, who owns order 1, and <code>bob-token</code> is Bob, who owns order 2.</p><p>First, call it with no token at all.</p>`,
        after: `<p><strong>401.</strong> The server doesn't know who's asking. Now change Token to <code>alice-token</code> and press Send: same URL, but 200.</p>` },
      { ask: { q: 'A create arrives with a valid token but an empty items list. Which status should the server return?', o: ['401 Unauthorized', '404 Not Found', '400 Bad Request', '201 Created'], a: 2,
          x: '400 Bad Request — the credentials were fine, but the body failed validation. (401 is for auth; 404 is for missing resources.)', look: [at(POST + '|responses', 'read each description')] } },
    ] },

  { id: 'author-409', cat: 'Contract-first', title: 'Author an error case (409)',
    why: `Naming your failure modes up front is how callers learn to handle them. "What are all the ways this can fail, and what does each return?" is a design question you answer in the contract, not a thing you discover in production.`,
    steps: [
      { h: 'The missing failure', show: contract(at(POST + '|responses', '201, 400, 401… no 409', 'a'), at('components|parameters|IdempotencyKey', 'the key a client can send', 'b')),
        html: `<p>A contract is only as good as its error cases. ${S('The create endpoint', POST + '|responses', { label: '201, 400, 401… no 409' })} is missing one it will need: a <strong>409 Conflict</strong>, returned when a client reuses an ${S('Idempotency-Key', 'components|parameters|IdempotencyKey', { tone: 'b', label: 'the key a client can send' })} with a <strong>different</strong> body. That's a genuine conflict with existing state.</p>
          <p>This is contract-<strong>first</strong>: you specify the behavior before any handler implements it.</p>` },
      { h: 'Write it into the contract', show: contract(at(POST + '|responses', `add '409' inside this box`, 'a')),
        html: `<p>The contract is now editable. Under <code>paths → /orders → post → responses</code>, add a <code>"409"</code> response with a description. Reuse the Error schema for its body, like the 400 does.</p>`,
        contract: { goal: 'Add a 409 Conflict response to POST /orders.', need: ['409'], tips: ['409desc', '409error'], done: [at(POST + '|responses|409', 'you designed this', 'ok')],
          success: 'POST /orders now documents a 409 Conflict. You designed the error case before writing a line of handler.',
          hints: [`The responses block already lists 201, 400 and 401. Add a sibling "409": at the same indentation.`, `Copy the shape of the existing "400": entry (description + content + Error schema), then change the code and the description.`, `Ask your AI: "add a 409 Conflict response to POST /orders in this OpenAPI file, mirroring the 400 response." The Copy brief button above the contract includes the file.`],
          ask: 'Add a 409 Conflict response to POST /orders (paths → /orders → post → responses), returned when an Idempotency-Key is reused with a different body. Mirror the shape of the existing 400 response, reusing the Error schema.' } },
    ] },

  { id: 'author-cancel', cat: 'Contract-first', title: 'Author a new endpoint',
    why: `Adding an endpoint to the contract first (verbs, path shape, auth, every response) is exactly how you'd brief an AI, or a teammate, to implement it without inventing their own design. Contract first, code second.`,
    steps: [
      { h: 'One path, every order', show: contract(at('paths|/orders/{id}', 'one definition serves every order', 'a', '{id}'), at('paths|/orders/{id}|parameters', 'declared once', 'b', 'in: path')),
        html: `<p>The contract has no way to cancel an order yet. You'll design one: <code>POST /orders/{id}/cancel</code>.</p>
          <p>The <code>{id}</code> is a <strong>path parameter</strong>: a placeholder, not a literal. A real request puts an actual id in the URL. <code>POST /orders/4/cancel</code> cancels order 4; <code>POST /orders/9/cancel</code> cancels order 9.</p>
          <p>The id travels <strong>in the path</strong>, not in the body or a query string. In the contract you ${S('declare it once', 'paths|/orders/{id}|parameters', { tone: 'b', label: 'declared once', mark: 'in: path' })} with <code>in: path</code>; in code it arrives as <code>req.order_id</code>, which your handlers will use later.</p>` },
      { h: 'Why POST, not PUT or DELETE?', show: contract(at('components|schemas|Order|properties|status', 'the server controls this', 'a')),
        html: `<p>Cancel is an <strong>action</strong> (a state transition with rules and side effects), not a plain edit.</p>
          <ul><li><strong>DELETE</strong> would mean "erase the order". But we <em>keep</em> cancelled orders for history, refunds and audit. GET still returns them as <code>status: cancelled</code>.</li>
          <li><strong>PUT</strong> means "replace the resource with what I send". <code>PUT /orders/{id}</code> with <code>status: cancelled</code> would let the <em>client</em> set ${S('status', 'components|schemas|Order|properties|status', { label: 'the server controls this' })}, the exact trust-boundary hole you'll close later. With <code>POST …/cancel</code> the client <em>requests</em> a transition, and the <em>server</em> decides and performs it.</li>
          <li><strong>POST</strong> is the verb for "run this operation". (You still make it idempotent so a retry is safe. POST doesn't forbid that; it just doesn't promise it.)</li></ul>` },
      { h: 'Design it', show: contract(at('paths|/orders/{id}', 'use this block as your model', 'a')),
        html: `<p>Add the new path. Specify it like the rest of the contract: the path parameter <code>id</code>, a <code>post:</code> with a summary, bearerAuth security, and a <code>responses:</code> block. Give it at least a 2xx success (200 returning the Order, or 204 No Content) and the failures that matter (401 no token, 404 not your order).</p>`,
        contract: { goal: 'Add a POST /orders/{id}/cancel path with a 2xx and its failure responses.', need: ['cancelPath', 'cancelPost', 'cancel2xx'], tips: ['cancelId', 'cancelAuth', 'cancel401', 'cancel404'], done: [at('paths|/orders/{id}/cancel', 'your endpoint', 'ok')],
          success: 'POST /orders/{id}/cancel is now in the contract, with a success response. You designed the endpoint before implementing it.',
          hints: [`Model it on the /orders/{id}: block. It already shows the path id parameter and an operation that needs bearerAuth.`, `You need a NEW path key, /orders/{id}/cancel: with a post: under it (summary, security, responses with a 2xx). It goes at the same indentation as /orders/{id}:.`, `Ask your AI: "add a POST /orders/{id}/cancel path to this OpenAPI contract: bearer auth, 200 returning an Order, plus 401 and 404."`],
          ask: 'Add a POST /orders/{id}/cancel path: the id path parameter, a summary, bearerAuth security, a 200 returning an Order, plus 401 (no token) and 404 (not your order).' } },
    ] },

  // ------------------------------------------------------- Validation & codes
  { id: 'lifecycle', cat: 'Validation & codes', title: 'The request lifecycle', watch: ['items'],
    why: `Every exploit in this module works by skipping the frontend and hitting the API. If the server assumes the client already validated, it will happily store garbage, or worse. "The server can't trust the client" is the whole module in one sentence.`,
    steps: [
      { h: 'What a request goes through', req: create({}), btn: 'Send an empty order',
        html: `<p>Before you harden anything, picture the journey of a request on the <strong>server</strong>:</p>
          <p><strong>parse → authenticate</strong> (who are you?) <strong>→ authorize</strong> (may you?) <strong>→ validate</strong> the input <strong>→ do the work → respond</strong></p>
          <p>Send an order with nothing in it, and watch that path light up on the left.</p>`,
        after: `<p>Look at the dashed box. This server <strong>never validated</strong>. It stored an order with no items and called it a success.</p>` },
      { h: 'The last line of defense', req: create({}, { u: '' }), btn: 'Same request, no token',
        html: `<p>The client (a browser, a mobile app, curl, or a hostile script) can send absolutely anything. Any check that lives only in the frontend can be bypassed by talking to the API directly, as you just did.</p><p>So input validation is not a UX nicety. It's the boundary that protects your data.</p><p>See what a check that <em>does</em> exist looks like:</p>`,
        after: `<p>Authentication stopped it: nothing after that step ran, and nothing was stored. You're about to add the missing checks yourself.</p>` },
      { ask: { q: 'Where must input validation happen to actually protect your data?',
          o: ['On the server, at the boundary, before it acts', 'In the browser, before the request is ever sent', 'Only in the database, through column type constraints', 'Nowhere — a well-written contract makes it automatic'], a: 0,
          x: 'On the server. Client-side checks are bypassable with a direct API call; the server is the last line of defense.' } },
    ] },

  { id: 'validate', cat: 'Validation & codes', title: 'Validate at the boundary', drill: 'validate', watch: ['items'],
    why: `Validation is the cheapest bug you'll ever prevent. A server that refuses malformed input with a clear 400 protects every layer behind it, and tells the caller exactly what to fix instead of failing mysteriously later.`,
    steps: [
      { h: 'See the flaw first', req: create(garbage), btn: 'Order zero of an unknown product', mark: ['productId', 'qty'],
        html: `<p>Send the flawed server nonsense, with a valid token: a zero quantity of product 999, which doesn't exist.</p>`,
        after: `<p>It happily created the order. That's a corrupt record the rest of the system will trip over later.</p>` },
      { h: 'Now harden it', html: `<p>Your create handler is open on the left. It's real Python, running in this page. Edit it yourself, or press <strong>Copy brief for my AI</strong> and paste back what it writes.</p>
          <p>Per the contract, reject with <strong>400</strong> and an <code>{"error": …}</code> body when items is empty, any qty &lt; 1, or a productId isn't in the catalog.</p>
          <p><strong>Run checks</strong> fires a battery of requests at your handler: good input, bad input, forged fields, retries. That's more thorough than trying it once by hand.</p>`,
        code: { drill: 'validate', goal: 'Make POST /orders reject bad input with 400.', replay: create(garbage),
          hints: ['The TODO marks exactly where to add checks: before the order is built.', 'Return (400, {"error": "..."}) when items is empty, any qty < 1, or a productId is not in ctx.products.', 'Ask your AI: "implement the validation in this handler per the contract: 400 on empty items, qty<1, or unknown productId."'],
          success: `Your handler now rejects bad input with 400 and accepts good input with a server-computed total. That's the boundary doing its job.`,
          after: `<p>Same garbage, different server: <strong>400</strong>, and nothing was stored.</p>` } },
    ] },

  { id: 'codes', cat: 'Validation & codes', title: 'Return honest status codes', drill: 'codes',
    why: `Codes are how a client (and every proxy, cache, and monitor) reads an outcome without parsing the body. 404-vs-200 is a genuine correctness issue; 201-vs-200 is a convention worth following: precise, self-documenting, and, as you'll see with idempotency, genuinely useful.`,
    steps: [
      { h: 'A missing order that "succeeds"', req: get('/orders/999999'), btn: 'Read order 999999',
        html: `<p>The flawed server is sloppy with two status codes. Here's the first: ask for an order that doesn't exist.</p>`,
        after: `<p>That's a real bug. <code>200</code> with a <code>null</code> body means a client can't tell "not found" from a legitimate empty result. It should be <strong>404</strong>.</p>` },
      { h: 'A create that looks like a read', req: create(widget), btn: 'Create an order',
        html: `<p>The second is subtler. Create an order and look at the status.</p>`,
        after: `<p>Honestly, <code>200</code> on a create is <strong>not "wrong"</strong>. Plenty of real APIs do it, and clients usually just read the body. But the convention, and what this contract promises, is <strong>201 Created</strong>: it self-documents that a <em>new</em> resource now exists.</p><p>It earns its keep very soon. With idempotency, a fresh create returns 201 while a retried, deduped one returns 200, so the code itself tells the client "made a new one" vs. "here's the existing one".</p>` },
      { h: 'Fix both', html: `<p>There are two branches in this handler, one per bug. A create returns <strong>201</strong>, and a GET for a nonexistent order returns <strong>404</strong>.</p>`,
        code: { drill: 'codes', goal: 'Return 201 on create and 404 on a missing order.', replay: get('/orders/999999'),
          hints: ['There are two TODOs: the POST branch and the GET branch.', 'A successful create returns (201, order); a GET with no matching order returns (404, {"error": ...}).'],
          success: 'Create → 201, missing → 404. Your codes now tell the truth about what happened.', after: `<p><strong>404.</strong> Now "not found" and "empty" are different answers. Try a create too.</p>` } },
    ] },

  // -------------------------------------------------------------- Idempotency
  { id: 'retry', cat: 'Idempotency', title: 'A retry creates two orders', net: true, watch: ['dup'],
    why: `Retries are not optional: clients, proxies, and job queues all retry on timeouts. If your create isn't safe to repeat, every flaky network turns into duplicate data. This is the problem idempotency solves.`,
    steps: [
      { h: 'The response goes missing', req: create(widget, { lose: true }), btn: 'Create an order on a bad network',
        html: `<p>Networks fail. A client sends a create, and the response is lost to a timeout.</p><p>Send one order, and compare what the client sees (Response) with what the server did (the orders table).</p>`,
        after: `<p>The client got nothing. But look at the table: <strong>the order landed</strong>. The client has no way to know that.</p>` },
      { h: 'So the client retries', req: create(widget), btn: 'Retry the same request',
        html: `<p>From the client's side, retrying is the only sensible move. The network is healthy again.</p>`,
        after: `<p>Two identical orders: a <strong>double charge</strong> waiting to happen. Each POST makes a brand-new order with a new id. The server has no idea the second one is a repeat.</p>` },
      { ask: { q: 'Why is a plain POST /orders unsafe to retry?',
          o: ['POST is slower than the other HTTP verbs', 'POST responses can never be cached by the client', 'The server already rejects any repeated POST for you', 'Each POST creates a new resource, so a retry duplicates it'], a: 3,
          x: 'Each POST creates another resource. A retry after a lost response makes a second order — unless you add idempotency.' } },
    ] },

  { id: 'methods', cat: 'Idempotency', title: 'Which methods are idempotent',
    why: `Idempotency is what makes retries SAFE. A client (or proxy) can resend an idempotent request after a timeout without fear. Knowing which verbs are naturally idempotent, and making your writes behave that way, is core API design.`,
    steps: [
      { h: 'Do it again, same end state', html: `<p>A request is <strong>idempotent</strong> when doing it again leaves the same end state:</p>
          <table><tbody><tr><td>GET</td><td>read: repeating changes nothing</td></tr><tr><td>PUT</td><td>"set this resource to X": same result every time</td></tr><tr><td>DELETE</td><td>"make it gone": gone stays gone</td></tr><tr><td>POST</td><td>"create a new one": repeating makes <em>another</em> (not idempotent)</td></tr></tbody></table>`, show: { tab: 'api' } },
      { h: 'Cancel an order', req: { m: 'POST', p: '/orders/1/cancel', u: 'alice' }, btn: 'Cancel order 1', mark: ['status'],
        html: `<p>Cancel is a POST, but it behaves like "set to cancelled". Try it.</p>`, after: `<p>Order 1 is now <code>cancelled</code>. On to the interesting part.</p>` },
      { h: 'Cancel it again', req: { m: 'POST', p: '/orders/1/cancel', u: 'alice' }, btn: 'Cancel order 1 again', mark: ['status'],
        html: `<p>Send exactly the same request a second time. Predict what the orders table will show first.</p>`, after: `<p>Same end state, no extra rows. So this POST <em>is</em> idempotent, because of how the server implements it, not because of the verb.</p>` },
      { ask: { q: 'Which HTTP method is NOT naturally idempotent?', o: ['GET', 'PUT', 'DELETE', 'POST'], a: 3,
          x: 'POST. GET/PUT/DELETE leave the same end state when repeated; POST creates another resource each time.' } },
    ] },

  { id: 'idempotent', cat: 'Idempotency', title: 'Make create idempotent', drill: 'idempotent', watch: ['dup'],
    why: `This is the pattern real payment and order APIs use (Stripe's is exactly this). It's the piece that makes "retry on timeout" correct rather than dangerous: the direct payoff of the last two lessons.`,
    steps: [
      { h: 'A key that says "this is a retry"', show: contract(at('components|parameters|IdempotencyKey', 'the promise you must keep', 'a')),
        html: `<p>You can make even a create safe to retry. Let the client send an ${S('Idempotency-Key', 'components|parameters|IdempotencyKey', { label: 'the promise you must keep' })}, and have the server return the <strong>same</strong> order when it sees that key again, instead of making a second one.</p>` },
      { h: 'The flawed server ignores it', req: create(widget, { k: 'k1', times: 2 }), btn: 'Send the same key twice',
        html: `<p>Two POSTs, both with <code>Idempotency-Key: k1</code>.</p>`, after: `<p>Still two orders. The header arrived; the server just never looked at it.</p>` },
      { h: 'Honor the key', html: `<p>Use <code>ctx.idempotency</code> (a dict) to remember key → order. On a repeat key, return the stored order; otherwise create it and store it.</p>
          <p>Here's where 201 vs. 200 pays off. The <strong>first</strong> create returns <code>201 Created</code>: a new order was made. The retried, deduped one returns <code>200 OK</code>: nothing new, here's the existing one. The status code itself tells the caller which happened.</p>`,
        code: { drill: 'idempotent', goal: 'Honor Idempotency-Key, so a retried create returns the same order.', replay: create(widget, { k: 'k1', times: 2 }),
          hints: ['Two TODOs: check the key on the way in, store the order on the way out.', 'If key and key in ctx.idempotency: return (200, ctx.idempotency[key]). Otherwise create, then if key: ctx.idempotency[key] = order.', 'Ask your AI: "make this create handler honor the Idempotency-Key header using ctx.idempotency."'],
          success: 'Same key → same order, no duplicate. A new key → a new order. Creates are now safe to retry.', after: `<p>Sent twice, stored <strong>once</strong>. The second answer was <code>200</code> with the original order. Change the key to <code>k2</code> and send again to get a new one.</p>` } },
    ] },

  // --------------------------------------------------- Never trust the client
  { id: 'exploit-price', cat: 'Never trust the client', title: 'Exploit: forge the price', watch: ['total'],
    why: `Anything the client can set, a malicious client WILL set. Prices, discounts, user ids, "isAdmin" flags: if the server reads them from the request and trusts them, it's exploitable. The fix is always the same idea: the server is authoritative for anything that matters.`,
    steps: [
      { h: 'What a Gadget costs', req: { m: 'GET', p: '/products', u: '' }, btn: 'List the products', mark: ['"priceCents": 1200'],
        html: `<p>Products are public, so no token is needed. Find the Gadget's price.</p>`, after: `<p>1200 cents: $12.00. Remember that number.</p>` },
      { h: 'Buy it for one cent', req: create(forgedPrice), btn: 'Send the forged order', mark: ['totalCents'],
        html: `<p>Order one Gadget, but slip your own <code>totalCents</code> into the body.</p>`, after: `<p>It stored <code>totalCents: 1</code>. <strong>The client decided the price.</strong> This is the single most common, and most expensive, API bug: trusting client-supplied authoritative data.</p>` },
      { ask: { q: `The naive server stored the client's forged total. What's the right fix?`,
          o: [`Trust the client's total but log it for auditing`, 'Ignore any client total and compute it from the catalog', 'Reject any request that includes a totalCents field', `Check that the client's total is a positive whole number`], a: 1,
          x: `Ignore client-supplied totals entirely and compute from the server's catalog. The server owns anything that matters.`, look: [at('components|schemas|NewOrder|description', 'what does the contract say?')] } },
    ] },

  { id: 'price', cat: 'Never trust the client', title: 'Harden: server owns the price', drill: 'price', watch: ['total'],
    why: `"Server-authoritative" is the durable fix, not "validate the client's number". You don't check that the forged price is plausible. You refuse to read it at all, and compute the truth yourself.`,
    steps: [
      { h: 'Close the hole', html: `<p>Make the server compute <code>totalCents</code> itself: the sum of <code>priceCents × qty</code> from <code>ctx.products</code>. <strong>Ignore</strong> any total the client sent. The client sends only items.</p><p>The checks send a forged cheap total and confirm your handler prices the order from the catalog anyway.</p>`,
        code: { drill: 'price', goal: 'Compute totalCents on the server, ignoring the client.', replay: create(forgedPrice), mark: ['totalCents'],
          hints: [`The naive line reads the total from req.body. Replace it: compute the total from ctx.products and the items' quantities.`, `total = sum(ctx.products[it["productId"]]["priceCents"] * it["qty"] for it in items)`, 'Ask your AI: "compute the order total from ctx.products server-side; ignore any client-sent totalCents."'],
          success: 'The forged total is ignored; the server prices the order from its own catalog. The trust boundary holds.', after: `<p>The attacker still <em>asked</em> for one cent. They were charged <strong>$12.00</strong>.</p>` } },
    ] },

  { id: 'status', cat: 'Never trust the client', title: 'Harden: server owns the status', drill: 'status', watch: ['paid'],
    why: `State transitions are authority. If the client can set status, it can skip payment, un-cancel, or re-ship at will. The server must drive the lifecycle from events it trusts. The create just starts it at "pending".`,
    steps: [
      { h: 'Paid, without paying', req: create(forgedPaid), btn: `Create an order that's already paid`, mark: ['status'],
        html: `<p>Same class of bug, higher stakes. This time, forge the <code>status</code>.</p>`, after: `<p>The order is <code>paid</code>, and no money moved.</p><p>The lifecycle (pending → paid → shipped) is the server's to control, through real events such as a payment succeeding. Never through the create payload.</p>` },
      { h: 'Take it back', html: `<p>A new order is <strong>always</strong> <code>pending</code>. Ignore any client-sent status.</p>`,
        code: { drill: 'status', goal: `Force new orders to status "pending", ignoring the client.`, replay: create(forgedPaid), mark: ['status'],
          hints: ['The naive line reads status from req.body. A brand-new order should never take its status from the client.', 'Set status to the literal "pending" when creating; ignore the status in req.body entirely.'],
          success: `A client-sent "paid" is ignored; new orders start "pending". The lifecycle belongs to the server.`, after: `<p>Same forged request, but the order is <code>pending</code>.</p>` } },
    ] },

  { id: 'auth', cat: 'Never trust the client', title: 'Authorization: owner-only', drill: 'auth',
    why: `Authentication without authorization is the most common serious API vulnerability there is. "You're logged in" never means "you may touch THIS." Every resource read or write must check ownership on the server.`,
    steps: [
      { h: `Alice reads Bob's order`, req: get('/orders/2'), btn: `As Alice, read order 2`, mark: ['userId'],
        html: `<p>Authentication asks "who are you?". <strong>Authorization</strong> asks "may you?". Order 2 belongs to Bob. Ask for it with Alice's token.</p>`,
        after: `<p>Alice gets Bob's order. The server authenticated Alice (it checked the token) but never authorized the read: a classic broken-access-control leak. The authorize box shows the missing step.</p>` },
      { h: 'Only the owner may read it', html: `<p>If the order isn't the caller's, return <strong>404</strong>. Don't even confirm it exists.</p>
          <p>Note the choices: <code>401</code> = no or invalid token. <code>403</code> = valid token but not allowed. <code>404</code> = we won't reveal it exists. We use 404 here.</p>`,
        code: { drill: 'auth', goal: `Return 404 when the caller isn't the order's owner.`, replay: get('/orders/2'),
          hints: ['The order dict has a "userId". Compare it to ctx.user (the authenticated caller).', `If order["userId"] != ctx.user, return (404, {"error": "not found"}), the same as if it didn't exist.`, `Ask your AI: "only the owner may read this order; otherwise 404 so we don't leak that it exists."`],
          success: 'Owners read their own orders; everyone else gets 404. Authentication AND authorization: the trust boundary is closed.', after: `<p><strong>404</strong> for Alice. Switch Token to <code>bob-token</code> and send again: Bob still gets his order.</p>` } },
    ] },

  // ---------------------------------------------------------- Scale & failure
  { id: 'pagination', cat: 'Scale & failure', title: 'Paginate the list', drill: 'pagination', seed: 'many',
    why: `Pagination and per-user scoping are how a list endpoint stays fast and private as data grows. "Return the whole table" is one of the most common performance and privacy bugs in AI-generated CRUD.`,
    steps: [
      { h: 'The whole table, every time', req: get('/orders?limit=2&offset=0'), btn: 'As Alice, ask for 2 orders', mark: ['"userId": "bob"'],
        html: `<p>A list endpoint that returns <strong>everything</strong> is a time bomb: fine with a handful of orders, a disaster with 3 million. Ask this one for a page of 2.</p>`,
        after: `<p>All 7 came back. <code>limit</code> was ignored, and Alice can see Bob's orders too.</p>` },
      { h: 'A page of your own orders', show: contract(at('paths|/orders|get|parameters', 'limit and offset, with defaults', 'b'), at('paths|/orders|get|responses|200', 'the promised shape', 'a')),
        html: `<p>Here's what the contract promises: ${S('two query parameters', 'paths|/orders|get|parameters', { tone: 'b', label: 'limit and offset, with defaults' })} and ${S('a response shape', 'paths|/orders|get|responses|200', { label: 'the promised shape' })} of <code>{"total": N, "items": […]}</code>, where <code>total</code> counts all of the <em>caller's</em> orders, not just this page.</p>` },
      { h: 'Make it true', html: `<p>Return only the caller's orders, honoring <code>?limit</code> (default 20) and <code>?offset</code> (default 0), as <code>{"total": N, "items": […]}</code>.</p><p>One catch: <code>req.query</code> values are <strong>strings</strong>. Convert them.</p>`,
        code: { drill: 'pagination', goal: `Return only the caller's orders as {total, items}, honoring limit and offset.`, replay: get('/orders?limit=2&offset=0'), mark: ['total"'],
          hints: [`Three steps in the TODO: filter to ctx.user's orders, slice by offset/limit, return {total, items}.`, `mine = [o for o in ctx.orders.values() if o["userId"] == ctx.user]; then limit = int(req.query.get("limit", 20)) and the same for offset (default 0); return (200, {"total": len(mine), "items": mine[offset:offset+limit]}).`],
          success: `The list is now scoped to the caller and paginated, with an honest total. It'll survive real data volumes.`, after: `<p>Two orders, both Alice's, and an honest <code>total</code> of 5. Change <code>offset</code> to 2, then 4, to page through.</p>` } },
    ] },

  { id: 'versioning', cat: 'Scale & failure', title: 'Versioning the contract', demo: 'versioning',
    why: `Backward compatibility is a promise. Versioning is how you keep that promise while still evolving: you add /v2 instead of silently breaking /v1. It's the difference between shipping a change and causing an outage.`,
    steps: [
      { h: 'You have customers now', show: { tab: 'demo' },
        html: `<p>Once other people depend on your API, you can't just change it. A breaking change, such as renaming a field or tightening a rule, breaks every existing client <strong>at once</strong>.</p>
          <p>You want to rename <code>totalCents</code> to <code>total</code> with a currency. Two apps already use your API. On the left, try <strong>Change it in place</strong> and see who breaks.</p>` },
      { h: 'Let two shapes exist at once', show: { tab: 'demo', set: 'v2' },
        html: `<p>The answer is <strong>versioning</strong>: expose the new, incompatible shape at a new address. That's commonly a path prefix (<code>/v1/orders</code>, <code>/v2/orders</code>), or a version in a header.</p><p>Old clients keep hitting the version they were built against, while new clients opt into the new one.</p>` },
      { ask: { q: 'Why do APIs put a version in the path, like /v1/orders?',
          o: ['Ship a breaking change as /v2 while /v1 clients keep working', 'Because browsers strictly require a version segment in every URL path', `To make the API's URLs look more professional and clean`, 'So the server can skip auth checks on the older versions'], a: 0,
          x: 'Versioning lets an incompatible change ship as /v2 while existing /v1 clients keep working — evolve without breaking anyone.' } },
    ] },

  { id: 'timeouts', cat: 'Scale & failure', title: 'Timeouts & retries', net: true, keys: true, watch: ['dup'],
    why: `You can't prevent timeouts; you can only make the recovery (a retry) safe. That's why "is this write idempotent?" is one of the first questions a senior engineer asks about any endpoint.`,
    steps: [
      { h: 'Did it land or not?', req: create(widget, { lose: true }), btn: 'Create, and lose the response',
        html: `<p>Here's where it all connects. This server supports idempotency keys, the fix you built earlier. But this client <strong>doesn't send one</strong>.</p>`,
        after: `<p>Did the order get created or not? You can see the table. The client can't. Its only sane move is to <strong>retry</strong>.</p>` },
      { h: 'Retry without a key', req: create(widget), btn: 'Retry', html: `<p>Same request again, still with no key.</p>`, after: `<p>A duplicate. The server supports keys, but it can only recognise a retry if the client labels it.</p>` },
      { h: 'Now with a key', req: create({ items: [{ productId: 2, qty: 1 }] }, { k: 'checkout-42', lose: 'first', times: 2 }), btn: 'Create, lose the response, retry',
        html: `<p>Order a Gadget with <code>Idempotency-Key: checkout-42</code>. The first response is lost, and the client retries with the same key.</p>`,
        after: `<p>One Gadget order. The retry got <code>200</code> and the order that was already there. Without the key, every timeout risks a double order. <strong>Failure handling and idempotency are two halves of one idea.</strong></p>` },
      { ask: { q: `A client's create times out with no response. Why is retrying safe ONLY if the endpoint is idempotent?`,
          o: ['Retrying is never actually safe after a timeout occurs', 'Timeouts can only occur on endpoints that are idempotent', 'A non-idempotent retry might create a duplicate order', 'Idempotent endpoints simply answer retries more quickly'], a: 2,
          x: `Because the client can't tell if the first attempt landed. On a non-idempotent endpoint, the retry would create a second order; idempotency makes the repeat harmless.` } },
    ] },

  // --------------------------------------------------------------- Real-time
  { id: 'polling', cat: 'Real-time', title: 'Polling vs. websockets', demo: 'realtime', tick: true,
    why: `Polling is simple and stateless but wastes requests and lags between polls. Websockets give instant, server-initiated updates at the cost of holding a connection and handling reconnects. Choosing correctly is an architecture call.`,
    steps: [
      { h: 'Be the poller', req: get('/orders/1'), btn: `Check order 1's status`, again: true, mark: ['status'],
        html: `<p>Order 1's status now changes every few seconds. To show it live, a client has two options. The first is <strong>polling</strong>: ask again and again.</p><p>Press the button several times, a second or two apart.</p>`,
        after: `<p>Some of those requests told you nothing new, and a change could sit unseen until you next asked.</p>` },
      { h: 'Two ways to stay current', show: { tab: 'demo' },
        html: `<p>The left panel runs both at once against the same order.</p><ul><li><strong>Polling</strong> is the client <em>pulling</em> on a timer. Gray marks are requests that found nothing new.</li><li>A <strong>websocket</strong> is one persistent two-way connection that the server can <em>push</em> over. You didn't ask repeatedly; the server spoke on its own.</li></ul>
          <p>Drag the polling interval. Short means more waste; long means a staler screen.</p>` },
      { ask: { q: 'When is a websocket the better fit than polling?',
          o: ['When updates are frequent and you want them pushed instantly', 'When you fetch the resource only once and never again', 'When you want the simplest possible one-off request', 'When the server must never send anything on its own'], a: 0,
          x: 'Frequent, latency-sensitive updates favor a pushed websocket. For one-off or rare reads, plain polling/requests are simpler and cheaper.' } },
    ] },

  { id: 'ws-caveats', cat: 'Real-time', title: 'Websocket caveats', demo: 'realtime', tick: true, cut: true,
    why: `"It worked on my machine for ten seconds" is not the same as "it's correct under a flaky mobile connection." Knowing what a websocket does NOT guarantee is what lets you verify real-time features instead of trusting them.`,
    steps: [
      { h: 'Cut the connection', show: { tab: 'demo' },
        html: `<p>Websockets are powerful but not magic, and AI-generated real-time code often ignores their failure modes.</p><p>On the left, press <strong>Drop the connection</strong>, wait for the server to push a change or two, then <strong>Reconnect</strong>.</p><p>Red marks are pushes that nobody received. Reconnecting doesn't bring them back, and the client's status stays wrong until the next push happens to arrive.</p>` },
      { h: 'What a websocket does not promise', show: { tab: 'demo' },
        html: `<ul><li>A dropped connection can <strong>miss messages</strong>. There's no built-in replay of what you didn't receive.</li><li>You must handle <strong>reconnection</strong> yourself, and often re-sync state when you do.</li><li><strong>Ordering</strong> guarantees are limited, especially relative to other channels.</li></ul>
          <p>So a common design keeps the REST API as the source of <strong>truth</strong> and treats pushes as a live hint. Drop and reconnect again, but this time press <strong>Re-fetch over REST</strong> straight after.</p>` },
      { ask: { q: `What's a real caveat of websockets vs. plain request/response?`,
          o: ['They can only carry plain text, never JSON data', 'A dropped connection can miss pushes, with no built-in replay', 'They must open a brand-new TCP connection for each message sent', 'They work only between two servers, never with a browser'], a: 1,
          x: 'A disconnect can silently drop pushed messages — nothing replays them automatically, so you reconnect and re-sync from the source of truth.' } },
    ] },

  // ---------------------------------------------------------------- Capstone
  { id: 'capstone', cat: 'Capstone', title: 'Capstone: build a refund endpoint', drill: 'refund', seed: 'paid',
    why: `This is the whole course thesis in one endpoint: you own the contract, an agent can write the code, and you PROVE it's correct, including the hostile cases (forged amount, someone else's order, a retry). That verification is the senior deliverable, not the code itself.`,
    steps: [
      { h: 'Own it end to end', show: contract(at('paths|/orders/{id}', 'your new path belongs near here', 'a')),
        html: `<p>Put it all together: own the contract, direct the build, verify it hard. You'll design and build one new write path, <code>POST /orders/{id}/refund</code>.</p><p>Every senior habit from this module applies at once:</p>
          <ul><li><strong>Owner-only</strong>: a non-owner, or a missing order, gets 404 (no leak)</li><li><strong>Server-authoritative</strong>: refund the order's <em>own</em> totalCents, never a client-supplied amount</li><li><strong>Idempotent</strong>: a retry with the same Idempotency-Key must not refund twice</li><li><strong>Honest codes</strong>: 200 on success, and the status becomes <code>refunded</code></li></ul>` },
      { h: '1. Design it in the contract', show: contract(at('paths|/orders/{id}', 'use this block as your model', 'a')),
        html: `<p>Add <code>/orders/{id}/refund</code> with bearer auth and its responses: 200, 401, 404, and a 409 if you like.</p>`,
        contract: { goal: 'Add a POST /orders/{id}/refund path to the contract.', need: ['refundPath', 'refundPost', 'refund2xx'], tips: ['refundAuth', 'refund401', 'refund404', 'refundKey', 'refundEnum'], done: [at('paths|/orders/{id}/refund', 'your endpoint', 'ok')],
          success: 'Refund is specified. Now anyone, or any AI, can build it to your design.',
          hints: ['The cancel endpoint you designed earlier has almost the same shape: an id path parameter, a post, bearerAuth, responses.', 'The 200 body is new: an object with one integer field, refundedCents.', 'Order.status is an enum. If refund can set a new value, the enum has to list it.'],
          ask: 'Add a POST /orders/{id}/refund path: the id path parameter, the shared IdempotencyKey parameter, bearerAuth security, a 200 returning an object with an integer refundedCents, plus 401 and 404. Also add "refunded" to the Order status enum. The request takes no amount: the server decides it.' } },
      { h: '2. Build it, then prove it', html: `<p>Implement the handler. Drive it with your AI from the contract if you like. Then <strong>verify</strong>: the checks fire the full conformance battery, hostile cases included.</p>`,
        code: { drill: 'refund', goal: 'Implement POST /orders/{id}/refund: owner-only, server-authoritative amount, idempotent, honest codes.',
          replay: { m: 'POST', p: '/orders/1/refund', u: 'alice', k: 'r1', b: { amountCents: 999999 } }, mark: ['refundedCents'], replayBtn: 'Try to refund $9,999.99',
          hints: [`Look up the order with ctx.orders.get(req.order_id). If it's missing OR not ctx.user's, return (404, {...}).`, `Idempotency: if req.header("Idempotency-Key") is set and already in ctx.idempotency, return the stored result; otherwise do the refund and store it.`, `The refund amount is order["totalCents"], never anything from req.body. Set order["status"] = "refunded" and return (200, {"refundedCents": order["totalCents"]}).`, 'Give your AI the brief and ask it to implement handle(req, ctx); then run the checks to verify.'],
          success: 'Refund is owner-only, priced by the server, idempotent, and honest about status codes, proven against good AND hostile requests. You own this endpoint end to end.',
          after: `<p>They asked for $9,999.99 and got back exactly what the order cost: <strong>$10.00</strong>. Try it as Bob, too.</p>` } },
    ] },
  ];
})();
