const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const stays = require('./stays.json');

const dataDir = process.env.DATA_DIR || path.join(__dirname, 'data');
const bookingFile = path.join(dataDir, 'bookings.json');
const readBookings = () => fs.existsSync(bookingFile)
  ? JSON.parse(fs.readFileSync(bookingFile, 'utf8'))
  : [];
const publicDir = path.join(__dirname, 'public');
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/images/hero.webp', ['images/hero.webp', 'image/webp']],
  ...stays.map(stay => ['/images/' + stay.id + '.webp', ['images/' + stay.id + '.webp', 'image/webp']])
]);

function send(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(payload));
}

async function readBody(req) {
  let body = '';
  for await (const chunk of req.setEncoding('utf8')) {
    body += chunk;
    if (body.length > 4096) return null;
  }
  try { return JSON.parse(body); } catch { return null; }
}

function parseDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const stamp = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === value ? stamp : NaN;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/api/stays') return send(res, 200, stays);
    if (req.method === 'POST' && url.pathname === '/api/bookings') {
      const body = await readBody(req);
      const stay = stays.find(item => item.id === body?.stayId);
      if (!stay) return send(res, 400, { error: 'Choose a valid stay.' });
      const { checkIn, checkOut, guests } = body;
      const nights = (parseDate(checkOut) - parseDate(checkIn)) / 86400000;
      const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());
      if (checkIn < today || !(nights >= 1 && nights <= 30) || !Number.isInteger(guests) || guests < 1 || guests > stay.guests) {
        return send(res, 400, { error: 'Choose future or current dates for 1–30 nights and a valid guest count.' });
      }

      // Keep the availability check and write synchronous for this local, single-process server.
      const bookings = readBookings();
      if (bookings.some(item => item.stayId === stay.id && checkIn < item.checkOut && checkOut > item.checkIn)) {
        return send(res, 409, { error: 'This stay is already reserved on some of those dates.' });
      }
      const booking = { id: randomUUID(), stayId: stay.id, checkIn, checkOut, guests, nights, total: nights * stay.price };
      bookings.push(booking);
      fs.mkdirSync(dataDir, { recursive: true });
      fs.writeFileSync(bookingFile + '.tmp', JSON.stringify(bookings, null, 2));
      fs.renameSync(bookingFile + '.tmp', bookingFile);
      return send(res, 201, booking);
    }
    if (req.method === 'GET' && files.has(url.pathname)) {
      const [filename, type] = files.get(url.pathname);
      const content = fs.readFileSync(path.join(publicDir, filename));
      res.writeHead(200, { 'Content-Type': type });
      return res.end(content);
    }
    send(res, 404, { error: 'Page not found.' });
  } catch (error) {
    console.error(error);
    if (!res.headersSent && !res.destroyed) send(res, 500, { error: 'Something went wrong. Please try again.' });
  }
});

const port = Number(process.env.PORT || 3000);
server.listen(port, '127.0.0.1', () => console.log('Wanderlust is running at http://localhost:' + server.address().port));
