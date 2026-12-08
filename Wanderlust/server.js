const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const createAuth = require('./auth');
const samples = require('./stays.json').map(stay => ({
  ...stay, image: '/images/' + stay.id + '.webp', sample: true
}));

const dataDir = process.env.DATA_DIR || path.join(__dirname, 'data');
const appOrigin = process.env.APP_ORIGIN ? new URL(process.env.APP_ORIGIN).origin : null;
const listenHost = process.env.HOST || (appOrigin ? '0.0.0.0' : '127.0.0.1');
const bookingFile = path.join(dataDir, 'bookings.json');
const listingFile = path.join(dataDir, 'listings.json');
const readRecords = file => fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
const readBookings = () => readRecords(bookingFile);
const readListings = () => readRecords(listingFile);
const publicDir = path.join(__dirname, 'public');
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/account', ['account.html', 'text/html; charset=utf-8']],
  ['/account.js', ['account.js', 'text/javascript; charset=utf-8']],
  ['/host', ['host.html', 'text/html; charset=utf-8']],
  ['/host.js', ['host.js', 'text/javascript; charset=utf-8']],
  ['/messages.js', ['messages.js', 'text/javascript; charset=utf-8']],
  ['/images/hero.webp', ['images/hero.webp', 'image/webp']],
  ...samples.flatMap(stay => (stay.photos || [stay.image]).map(photo => [
    photo, [photo.slice(1), photo.endsWith('.jpg') ? 'image/jpeg' : 'image/webp']
  ]))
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

const todayInIndia = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());
const duration = (checkIn, checkOut) => (parseDate(checkOut) - parseDate(checkIn)) / 86400000;
const overlaps = (booking, checkIn, checkOut) => checkIn < booking.checkOut && checkOut > booking.checkIn;

function writeRecords(file, records) {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(file + '.tmp', JSON.stringify(records, null, 2));
  fs.renameSync(file + '.tmp', file);
}

const auth = createAuth(dataDir, send, readBody, appOrigin?.startsWith('https:'));
const categories = ['Cabins', 'Beach', 'Heritage', 'Mountains', 'Waterfront', 'Pools', 'Apartments', 'Homes'];

function listingInput(body) {
  const fields = { name: 100, location: 120, description: 1000, amenities: 300, image: 600 };
  const listing = {};
  for (const [name, limit] of Object.entries(fields)) {
    if (typeof body?.[name] !== 'string' || body[name].trim().length > limit) return null;
    listing[name] = body[name].trim();
  }
  if (!listing.name || !listing.location || !listing.description ||
      !categories.includes(body.category) || !Number.isInteger(body.price) || body.price < 1 || body.price > 1000000 ||
      !Number.isInteger(body.guests) || body.guests < 1 || body.guests > 16 || typeof body.published !== 'boolean') return null;
  if (listing.image) {
    let image;
    try { image = new URL(listing.image); } catch { return null; }
    if (image.protocol !== 'https:' || image.username || image.password) return null;
    listing.image = image.href;
  }
  return { ...listing, category: body.category, price: body.price, guests: body.guests, published: body.published };
}

function publicListings(bookings) {
  return [...readListings().filter(stay => stay.published).map(({ hostId, published, ...stay }) => {
    const reviews = bookings.filter(item => item.stayId === stay.id && item.review).map(item => item.review);
    const rating = reviews.length ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length : null;
    return { ...stay, rating, reviewCount: reviews.length };
  }), ...samples];
}

async function hostRoute(req, res, pathname, user) {
  if (!user) return send(res, 401, { error: 'Sign in to manage listings.' });
  const key = pathname.match(/^\/api\/host\/listings\/([0-9a-f-]{36})$/);
  const collection = pathname === '/api/host/listings';
  if (req.method === 'GET' && collection) {
    const listings = readListings().filter(item => item.hostId === user.id);
    const ids = new Set(listings.map(stay => stay.id));
    const reservations = readBookings().filter(item => ids.has(item.stayId)).map(({ userId, ...item }) => item);
    return send(res, 200, { listings, reservations });
  }
  if (!(req.method === 'POST' && collection) && !(req.method === 'PUT' && key)) {
    return send(res, 404, { error: 'Page not found.' });
  }
  const input = listingInput(await readBody(req));
  if (!input) return send(res, 400, { error: 'Check the listing details. Use an HTTPS address for an optional photo.' });
  const listings = readListings();
  if (key) {
    const index = listings.findIndex(item => item.id === key[1] && item.hostId === user.id);
    if (index < 0) return send(res, 404, { error: 'Listing not found.' });
    listings[index] = { ...listings[index], ...input };
    writeRecords(listingFile, listings);
    return send(res, 200, listings[index]);
  }
  const listing = { ...input, id: randomUUID(), hostId: user.id, hostName: user.name };
  writeRecords(listingFile, [...listings, listing]);
  send(res, 201, listing);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (['POST', 'PUT', 'DELETE'].includes(req.method) && url.pathname.startsWith('/api/')) {
      const origin = req.headers.origin;
      const fetchSite = req.headers['sec-fetch-site'];
      const expectedOrigin = appOrigin || 'http://' + req.headers.host;
      // Browsers set this header based on the public URL, even behind a proxy.
      const browserSameOrigin = fetchSite === 'same-origin' && /^https?:\/\//.test(origin);
      if (fetchSite === 'cross-site' || (origin && origin !== expectedOrigin && !browserSameOrigin)) {
        return send(res, 403, { error: 'This action must come from Wanderlust.' });
      }
      if (req.method !== 'DELETE' && req.headers['content-type']?.split(';')[0] !== 'application/json') {
        return send(res, 415, { error: 'Send this request as JSON.' });
      }
    }
    if (url.pathname.startsWith('/api/auth/')) return await auth.handle(req, res, url.pathname);
    const user = auth.currentUser(req);
    if (url.pathname.startsWith('/api/host/')) return await hostRoute(req, res, url.pathname, user);
    if (req.method === 'GET' && url.pathname === '/api/stays') {
      const bookings = readBookings();
      const stays = publicListings(bookings);
      const checkIn = url.searchParams.get('checkIn');
      const checkOut = url.searchParams.get('checkOut');
      if (checkIn === null && checkOut === null) return send(res, 200, stays);
      const nights = duration(checkIn, checkOut);
      if (checkIn < todayInIndia() || !(nights >= 1 && nights <= 30)) {
        return send(res, 400, { error: 'Choose current or future dates for 1–30 nights.' });
      }
      const unavailable = new Set(bookings.filter(item => overlaps(item, checkIn, checkOut)).map(item => item.stayId));
      return send(res, 200, stays.filter(stay => !unavailable.has(stay.id)));
    }
    const reviewStay = url.pathname.match(/^\/api\/stays\/([0-9a-f-]{36})\/reviews$/);
    if (req.method === 'GET' && reviewStay) {
      return send(res, 200, readBookings().filter(item => item.stayId === reviewStay[1] && item.review).map(item => item.review));
    }
    const reservation = url.pathname.match(/^\/api\/bookings\/([0-9a-f-]{36})$/);
    const reviewBooking = url.pathname.match(/^\/api\/bookings\/([0-9a-f-]{36})\/review$/);
    const conversation = url.pathname.match(/^\/api\/bookings\/([0-9a-f-]{36})\/messages$/);
    if ((url.pathname === '/api/bookings' || reservation || reviewBooking || conversation) && !user) {
      return send(res, 401, { error: 'Sign in to manage reservations.' });
    }
    if (conversation && ['GET', 'POST'].includes(req.method)) {
      const body = req.method === 'POST' ? await readBody(req) : null;
      const bookings = readBookings();
      const item = bookings.find(booking => booking.id === conversation[1]);
      const host = item && readListings().find(stay => stay.id === item.stayId);
      if (!host || (user.id !== host.hostId && user.id !== item.userId)) {
        return send(res, 404, { error: 'Conversation not found.' });
      }
      const messages = item.messages || [];
      if (req.method === 'GET') return send(res, 200, messages);
      const text = typeof body?.text === 'string' ? body.text.trim() : '';
      if (!text || text.length > 1000) return send(res, 400, { error: 'Enter a message of up to 1,000 characters.' });
      if (messages.length >= 100) return send(res, 409, { error: 'This conversation has reached 100 messages.' });
      messages.push({ role: user.id === host.hostId ? 'Host' : 'Guest', text, sentAt: new Date().toISOString() });
      item.messages = messages;
      writeRecords(bookingFile, bookings);
      return send(res, 201, messages);
    }
    if (req.method === 'GET' && url.pathname === '/api/bookings') {
      return send(res, 200, readBookings().filter(item => item.userId === user.id));
    }
    if (req.method === 'POST' && reviewBooking) {
      const body = await readBody(req);
      const text = typeof body?.text === 'string' ? body.text.trim() : '';
      if (!text || text.length > 500 || !Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5) {
        return send(res, 400, { error: 'Give a rating from 1 to 5 and a review of up to 500 characters.' });
      }
      const bookings = readBookings();
      const item = bookings.find(booking => booking.id === reviewBooking[1] && booking.userId === user.id);
      if (!item) return send(res, 404, { error: 'Reservation not found.' });
      if (item.checkOut > todayInIndia() || item.review || samples.some(stay => stay.id === item.stayId)) {
        return send(res, 409, { error: 'You can review a hosted stay once after checkout.' });
      }
      item.review = { rating: body.rating, text, date: todayInIndia() };
      writeRecords(bookingFile, bookings);
      return send(res, 201, item.review);
    }
    if (reservation && (req.method === 'GET' || req.method === 'DELETE')) {
      const bookings = readBookings();
      const index = bookings.findIndex(item => item.id === reservation[1] && item.userId === user.id);
      if (index < 0) return send(res, 404, { error: 'Reservation not found.' });
      const item = bookings[index];
      if (req.method === 'GET') return send(res, 200, item);
      if (item.checkIn < todayInIndia()) return send(res, 409, { error: 'This trip has already started.' });
      bookings.splice(index, 1);
      writeRecords(bookingFile, bookings);
      return send(res, 200, { cancelled: true });
    }
    if (req.method === 'POST' && url.pathname === '/api/bookings') {
      const body = await readBody(req);
      const stay = [...samples, ...readListings().filter(item => item.published)].find(item => item.id === body?.stayId);
      if (!stay) return send(res, 400, { error: 'Choose a valid stay.' });
      if (stay.hostId === user.id) return send(res, 409, { error: 'You cannot reserve your own listing.' });
      if (body.expectedPrice !== undefined && body.expectedPrice !== stay.price) {
        return send(res, 409, { error: 'The nightly price has changed. Refresh the page to see the current price.' });
      }
      const { checkIn, checkOut, guests } = body;
      const nights = duration(checkIn, checkOut);
      if (checkIn < todayInIndia() || !(nights >= 1 && nights <= 30) || !Number.isInteger(guests) || guests < 1 || guests > stay.guests) {
        return send(res, 400, { error: 'Choose future or current dates for 1–30 nights and a valid guest count.' });
      }

      // Keep the availability check and write synchronous for this local, single-process server.
      const bookings = readBookings();
      if (bookings.some(item => item.stayId === stay.id && overlaps(item, checkIn, checkOut))) {
        return send(res, 409, { error: 'This stay is already reserved on some of those dates.' });
      }
      const booking = {
        id: randomUUID(), userId: user.id, stayId: stay.id, stayName: stay.name,
        sample: Boolean(stay.sample), checkIn, checkOut, guests, nights, total: nights * stay.price
      };
      bookings.push(booking);
      writeRecords(bookingFile, bookings);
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
server.listen(port, listenHost, () => console.log('Wanderlust is running at ' + (appOrigin || 'http://localhost:' + server.address().port)));
