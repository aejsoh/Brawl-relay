// Street Brawler relay server. One "room" = one host + up to 7 clients.
// It only passes messages around; the game logic still runs on the host's phone.
const http = require('http');
const { WebSocketServer } = require('ws');
const { BrSim } = require('./brsim.js');

const PORT = process.env.PORT || 8080;
const MAX_ROOMS = 300, MAX_CLIENTS = 8, MAX_MSG = 64 * 1024, MAX_PER_SEC = 400;
const rooms = new Map(); // id -> { host, hostRp, clients: Map(cid -> {ws, rp}), n, sim, ids }
const MAX_SIMS = 40;

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.url.startsWith('/health')) { res.end('ok ' + rooms.size + ' rooms'); return; }
  res.statusCode = 404; res.end('Street Brawler relay');
});
const wss = new WebSocketServer({ server, maxPayload: MAX_MSG });

const put = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
const bcast = (R, m) => {
  const o = JSON.stringify({ s: 'sim', m });
  if (R.host.readyState === 1) R.host.send(o);
  for (const c of R.clients.values()) if (c.ws.readyState === 1) c.ws.send(o);
};
const idOf = (R, ws) => R.ids ? R.ids.get(ws) : null;
const startSim = (R, cfg) => {
  if (!cfg || typeof cfg !== 'object' || !Array.isArray(cfg.ro) || cfg.ro.length < 2 || cfg.ro.length > 6) return;
  if (typeof cfg.map !== 'string' || !/^[0-6]{1536}$/.test(cfg.map)) return;
  let n = 0; for (const r of rooms.values()) if (r.sim && !r.sim.dead) n++;
  if (n >= MAX_SIMS && !(R.sim && !R.sim.dead)) return;
  const ids = new Map(), ro = [];
  for (const r of cfg.ro) {
    if (!r || typeof r.id !== 'string' || r.id.length > 8) return;
    const e = { id: r.id, nm: String(r.nm || '').slice(0, 16), br: (r.br | 0), bot: r.bot ? 1 : 0, team: r.team | 0 };
    if (!e.bot) {
      if (r.id === 'H') ids.set(R.host, 'H');
      else { const c = R.clients.get(r.cid); if (!c) continue; ids.set(c.ws, r.id); }
    }
    ro.push(e);
  }
  if (ro.length < 2) return;
  R.ids = ids;
  R.sim = new BrSim({ mode: cfg.mode, map: cfg.map, mn: String(cfg.mn || '').slice(0, 20), ro }, m => bcast(R, m));
  bcast(R, { t: 'bgo', srv: 1, mode: cfg.mode === 'team' ? 'team' : 'show', map: cfg.map, mn: String(cfg.mn || '').slice(0, 20), ro });
};
const simInput = (R, ws, m) => {
  const id = idOf(R, ws);
  if (id && R.sim && !R.sim.dead && m && typeof m === 'object') R.sim.input(id, m);
};
setInterval(() => {
  const now = Date.now();
  for (const R of rooms.values()) if (R.sim && !R.sim.dead) { try { R.sim.tick(now); } catch (e) { console.error('sim error', e); R.sim.dead = 1; } }
}, 8);
const rate = ws => {                       // simple per-socket flood limit
  const t = Date.now();
  if (t - ws._w > 1000) { ws._w = t; ws._c = 0; }
  return ++ws._c <= MAX_PER_SEC;
};

wss.on('connection', (ws, req) => {
  ws._w = Date.now(); ws._c = 0; ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  let u; try { u = new URL(req.url, 'http://x'); } catch (e) { ws.close(); return; }
  const room = u.searchParams.get('room') || '', role = u.searchParams.get('role');
  const rp = (u.searchParams.get('rp') || '').slice(0, 60);
  if (!/^[A-Za-z0-9_-]{3,40}$/.test(room)) { put(ws, { s: 'err', e: 'bad-room' }); ws.close(); return; }

  if (role === 'host') {
    if (rooms.has(room)) { put(ws, { s: 'err', e: 'unavailable-id' }); ws.close(); return; }
    if (rooms.size >= MAX_ROOMS) { put(ws, { s: 'err', e: 'busy' }); ws.close(); return; }
    const R = { host: ws, hostRp: rp || room, clients: new Map(), n: 0 };
    rooms.set(room, R);
    put(ws, { s: 'hok', k: R.hostRp });
    ws.on('message', raw => {
      if (!rate(ws)) return;
      let o; try { o = JSON.parse(raw); } catch (e) { return; }
      if (o.s === 'sim' && o.a === 'start') { startSim(R, o.cfg); return; }
      if (o.s === 'in') { simInput(R, ws, o.m); return; }
      const c = R.clients.get(o.c);
      if (!c) return;
      if (o.s === 'd' && o.m && typeof o.m === 'object') put(c.ws, { s: 'd', m: o.m });
      else if (o.s === 'k') { put(c.ws, { s: 'kick' }); c.ws.close(); }
    });
    ws.on('close', () => {
      for (const c of R.clients.values()) { put(c.ws, { s: 'hx' }); c.ws.close(); }
      if (R.sim) R.sim.dead = 1;
      if (rooms.get(room) === R) rooms.delete(room);
    });
    return;
  }

  if (role === 'client') {
    const R = rooms.get(room);
    if (!R) { put(ws, { s: 'err', e: 'peer-unavailable' }); ws.close(); return; }
    if (R.clients.size >= MAX_CLIENTS) { put(ws, { s: 'err', e: 'full' }); ws.close(); return; }
    const cid = ++R.n;
    R.clients.set(cid, { ws, rp });
    put(ws, { s: 'ok', k: R.hostRp, c: cid });
    put(R.host, { s: 'c', c: cid, rp });
    ws.on('message', raw => {
      if (!rate(ws)) return;
      let o; try { o = JSON.parse(raw); } catch (e) { return; }
      if (o.s === 'in') { simInput(R, ws, o.m); return; }
      if (o.s === 'd' && o.m && typeof o.m === 'object') put(R.host, { s: 'd', c: cid, m: o.m });
    });
    ws.on('close', () => {
      if (R.sim && !R.sim.dead) { const id = idOf(R, ws); if (id) R.sim.drop(id); }
      R.clients.delete(cid);
      put(R.host, { s: 'x', c: cid });
    });
    return;
  }
  ws.close();
});

// keep connections alive (free hosts drop idle sockets) and clean dead ones
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false; try { ws.ping(); } catch (e) {}
  }
}, 25000);

server.listen(PORT, () => console.log('Street Brawler relay on port ' + PORT));
