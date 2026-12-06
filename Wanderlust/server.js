const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const stays = require('./stays.json');

// Store demo reservations locally in data/bookings.json (no database needed).
const dataDir = process.env.DATA_DIR || path.join(__dirname, 'data');
const bookingFile = path.join(dataDir, 'bookings.json');
const publicDir = path.join(__dirname, 'public');

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png'
};

// Explicitly allow only our bundled static frontend files and property photos.
const staticFiles = new Map([
  ['/', ['index.html', mimeTypes['.html']]],
  ['/style.css', ['style.css', mimeTypes['.css']]],
  ['/app.js', ['app.js', mimeTypes['.js']]],
  ['/images/hero.webp', ['images/hero.webp', mimeTypes['.webp']]]
]);

for (const stay of stays) {
  const photos = Array.isArray(stay.photos) ? stay.photos : ['/images/' + stay.id + '.webp'];
  for (const photoPath of photos) {
    const ext = path.extname(photoPath).toLowerCase();
    const relPath = photoPath.replace(/^\/+/, '');
    if (mimeTypes[ext]) {
      staticFiles.set(photoPath, [relPath, mimeTypes[ext]]);
    }
  }
}

function readBookings() {
  if (!fs.existsSync(bookingFile)) return [];
  return JSON.parse(fs.readFileSync(bookingFile, 'utf8'));
}

function saveBookings(bookings) {
  fs.mkdirSync(dataDir, { recursive: true });
  const tempFile = bookingFile + '.tmp';
  fs.writeFileSync(tempFile, JSON.stringify(bookings, null, 2));
  fs.renameSync(tempFile, bookingFile);
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  let body = '';
  for await (const chunk of req.setEncoding('utf8')) {
    body += chunk;
    if (body.length > 4096) return null;
  }
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

// Validate YYYY-MM-DD format and ensure calendar dates like 2026-02-30 are rejected.
function parseIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const stamp = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === value ? stamp : NaN;
}

function todayInIndia() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');

    // Return all sample stays.
    if (req.method === 'GET' && url.pathname === '/api/stays') {
      return sendJson(res, 200, stays);
    }

    // Return saved reservations (optionally filtered by stayId so the UI can show booked dates).
    if (req.method === 'GET' && url.pathname === '/api/bookings') {
      const stayId = url.searchParams.get('stayId');
      let bookings = readBookings();
      if (stayId) {
        bookings = bookings.filter(item => item.stayId === stayId);
      }
      bookings.sort((a, b) => a.checkIn.localeCompare(b.checkIn));
      return sendJson(res, 200, bookings);
    }

    // Validate dates, capacity, overlap, compute total on the server, and save locally.
    if (req.method === 'POST' && url.pathname === '/api/bookings') {
      const body = await readJsonBody(req);
      const stay = stays.find(item => item.id === body?.stayId);
      if (!stay) {
        return sendJson(res, 400, { error: 'Choose a valid stay.' });
      }

      const { checkIn, checkOut, guests } = body;
      const checkInStamp = parseIsoDate(checkIn);
      const checkOutStamp = parseIsoDate(checkOut);
      const nights = (checkOutStamp - checkInStamp) / 86400000;
      const today = todayInIndia();

      if (!Number.isFinite(checkInStamp) || !Number.isFinite(checkOutStamp) || checkIn < today) {
        return sendJson(res, 400, { error: 'Choose current or future check-in and check-out dates.' });
      }
      if (!Number.isInteger(nights) || nights < 1 || nights > 30) {
        return sendJson(res, 400, { error: 'Stay duration must be between 1 and 30 nights.' });
      }
      if (!Number.isInteger(guests) || guests < 1 || guests > stay.guests) {
        return sendJson(res, 400, { error: `This stay accommodates 1 to ${stay.guests} guests.` });
      }

      // Keep the availability check and file write synchronous for this single-process server.
      const bookings = readBookings();
      const hasOverlap = bookings.some(
        item => item.stayId === stay.id && checkIn < item.checkOut && checkOut > item.checkIn
      );
      if (hasOverlap) {
        return sendJson(res, 409, { error: 'This stay is already reserved on some of those dates.' });
      }

      // Always calculate final price on the server using the stay's nightly rate.
      const booking = {
        id: randomUUID(),
        stayId: stay.id,
        stayName: stay.name,
        checkIn,
        checkOut,
        guests,
        nights,
        pricePerNight: stay.price,
        total: nights * stay.price,
        createdAt: new Date().toISOString()
      };

      bookings.push(booking);
      saveBookings(bookings);
      return sendJson(res, 201, booking);
    }

    // Serve frontend assets and stay photos.
    if (req.method === 'GET' && staticFiles.has(url.pathname)) {
      const [filename, contentType] = staticFiles.get(url.pathname);
      const content = fs.readFileSync(path.join(publicDir, filename));
      res.writeHead(200, { 'Content-Type': contentType });
      return res.end(content);
    }

    sendJson(res, 404, { error: 'Page not found.' });
  } catch (error) {
    console.error(error);
    if (!res.headersSent && !res.destroyed) {
      sendJson(res, 500, { error: 'Something went wrong. Please try again.' });
    }
  }
});

const port = Number(process.env.PORT || 3000);
server.listen(port, '127.0.0.1', () => {
  console.log('Wanderlust is running at http://localhost:' + server.address().port);
});
