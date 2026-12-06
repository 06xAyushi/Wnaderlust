const fs = require('node:fs');
const path = require('node:path');
const { randomBytes, randomUUID, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');

const deriveKey = promisify(scrypt);
const sessionAge = 60 * 60 * 24 * 7;
const cookie = 'wanderlust_session';

module.exports = function createAuth(dataDir, send, readBody, secureCookie) {
  const usersFile = path.join(dataDir, 'users.json');
  const users = fs.existsSync(usersFile) ? JSON.parse(fs.readFileSync(usersFile, 'utf8')) : [];
  const sessions = new Map();
  let attemptWindow = Date.now();
  let attempts = 0;
  let active = 0;

  const tokenFor = req => req.headers.cookie?.match(/(?:^|;\s*)wanderlust_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  const publicUser = ({ id, name, email }) => ({ id, name, email });
  const setCookie = (res, token, age) => {
    const attributes = '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + age;
    res.setHeader('Set-Cookie', cookie + '=' + token + attributes + (secureCookie ? '; Secure' : ''));
  };

  function currentUser(req) {
    const token = tokenFor(req);
    const session = sessions.get(token);
    if (!session) return null;
    if (session.expires <= Date.now()) {
      sessions.delete(token);
      return null;
    }
    return session.user;
  }

  async function handle(req, res, route) {
    if (req.method === 'GET' && route === '/api/auth/session') {
      const user = currentUser(req);
      return send(res, 200, { user: user && publicUser(user) });
    }
    if (req.method !== 'POST') return send(res, 404, { error: 'Page not found.' });
    if (route === '/api/auth/sign-out') {
      sessions.delete(tokenFor(req));
      setCookie(res, '', 0);
      return send(res, 200, { user: null });
    }
    const signingUp = route === '/api/auth/sign-up';
    if (!signingUp && route !== '/api/auth/sign-in') return send(res, 404, { error: 'Page not found.' });

    if (Date.now() - attemptWindow >= 60000) {
      attempts = 0;
      attemptWindow = Date.now();
    }
    if (attempts >= 30 || active >= 4) {
      res.setHeader('Retry-After', '60');
      return send(res, 429, { error: 'Too many attempts. Try again in a minute.' });
    }
    attempts++;
    active++;
    try {
      const body = await readBody(req);
      const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
      const name = typeof body?.name === 'string' ? body.name.trim() : '';
      const password = body?.password;
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          typeof password !== 'string' || password.length > 128 ||
          (signingUp && (!name || name.length > 80 || password.length < 10))) {
        return send(res, 400, { error: signingUp
          ? 'Enter a name, a valid email, and a password with 10–128 characters.'
          : 'Enter a valid email and password.' });
      }
      let user = users.find(item => item.email === email);
      const salt = signingUp ? randomBytes(16).toString('hex') : user?.salt || 'wanderlust-invalid-account';
      const key = await deriveKey(password, salt, 64);
      if (signingUp) {
        if (users.some(item => item.email === email)) {
          return send(res, 409, { error: 'An account already exists for that email. Try signing in.' });
        }
        user = { id: randomUUID(), name, email, salt, hash: key.toString('hex') };
        fs.mkdirSync(dataDir, { recursive: true });
        fs.writeFileSync(usersFile + '.tmp', JSON.stringify([...users, user], null, 2), { mode: 0o600 });
        fs.renameSync(usersFile + '.tmp', usersFile);
        users.push(user);
      } else if (!user || !timingSafeEqual(key, Buffer.from(user.hash, 'hex'))) {
        return send(res, 401, { error: 'The email or password is incorrect.' });
      }

      for (const [token, session] of sessions) {
        if (session.expires <= Date.now()) sessions.delete(token);
      }
      sessions.delete(tokenFor(req));
      const token = randomBytes(32).toString('hex');
      sessions.set(token, { user, expires: Date.now() + sessionAge * 1000 });
      setCookie(res, token, sessionAge);
      send(res, signingUp ? 201 : 200, { user: publicUser(user) });
    } finally {
      active--;
    }
  }

  return { currentUser, handle };
};
