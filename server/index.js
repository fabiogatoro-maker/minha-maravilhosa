'use strict';

const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');

const { PUBLIC_DIR, PORT, HOST, BASE_URL, IS_PROD } = require('./config');
const { getSession, cleanupSessions } = require('./auth');
const { resolveInside, serveFile, sendError, redirect } = require('./util');
const { Router, wrap } = require('./router');

const registerAuthRoutes = require('./routes/auth-routes');
const registerAccountRoutes = require('./routes/account-routes');
const registerGiftRoutes = require('./routes/gift-routes');
const registerPublicRoutes = require('./routes/public-routes');

const router = new Router();
registerAuthRoutes(router);
registerAccountRoutes(router);
registerGiftRoutes(router);
registerPublicRoutes(router);
for (const route of router.routes) route.handler = wrap(route.handler);

const PAGES = {
  '/': 'index.html',
  '/modelos': 'modelos.html',
  '/entrar': 'entrar.html',
  '/criar-conta': 'criar-conta.html',
  '/termos': 'termos.html',
  '/privacidade': 'privacidade.html',
  '/contato': 'contato.html',
};

const PROTECTED_PAGES = new Set(['/criar', '/painel']);
const GUEST_PAGES = new Set(['/entrar', '/criar-conta']);

function setSecurityHeaders(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'"
  );
  if (IS_PROD) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true; // clientes que não são navegador
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

function servePage(req, res, file) {
  const full = path.join(PUBLIC_DIR, file);
  return serveFile(req, res, full, { cache: 'no-cache' });
}

function notFoundPage(req, res) {
  const full = path.join(PUBLIC_DIR, '404.html');
  fs.readFile(full, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Página não encontrada.');
      return;
    }
    res.writeHead(404, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': data.length,
      'Cache-Control': 'no-store',
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

const server = http.createServer(async (req, res) => {
  setSecurityHeaders(req, res);
  let pathname = '/';
  let search = '';
  try {
    const parsed = new URL(req.url, 'http://localhost');
    pathname = parsed.pathname;
    search = parsed.search;
  } catch {
    res.writeHead(400);
    res.end();
    return;
  }

  const isApi = pathname.startsWith('/api/') || pathname.startsWith('/media/');

  if (isApi) {
    if (!['GET', 'HEAD'].includes(req.method) && !sameOrigin(req)) {
      sendError(res, 403, 'Origem da requisição não permitida.');
      return;
    }
    const method = req.method === 'HEAD' ? 'GET' : req.method;
    const match = router.match(method, pathname);
    if (!match) {
      sendError(res, 404, 'Rota não encontrada.');
      return;
    }
    await match.handler(req, res, match.params);
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end();
    return;
  }

  try {
    const user = getSession(req);

    if (PROTECTED_PAGES.has(pathname) && !user) {
      redirect(res, `/entrar?next=${encodeURIComponent(pathname + search)}`);
      return;
    }
    if (GUEST_PAGES.has(pathname) && user) {
      redirect(res, '/painel');
      return;
    }

    if (PAGES[pathname]) {
      if (!servePage(req, res, PAGES[pathname])) notFoundPage(req, res);
      return;
    }

    if (pathname === '/criar' || pathname === '/painel') {
      if (!servePage(req, res, pathname === '/criar' ? 'criar.html' : 'painel.html')) notFoundPage(req, res);
      return;
    }

    if (/^\/p\/[a-f0-9]{32}\/?$/.test(pathname)) {
      if (!user) {
        redirect(res, `/entrar?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (!servePage(req, res, 'gift.html')) notFoundPage(req, res);
      return;
    }
    if (/^\/g\/[A-Za-z0-9_-]{6,40}\/?$/.test(pathname) || /^\/demo\/[a-z-]+\/?$/.test(pathname)) {
      if (!servePage(req, res, 'gift.html')) notFoundPage(req, res);
      return;
    }

    const file = resolveInside(PUBLIC_DIR, pathname);
    if (file && serveFile(req, res, file, { cache: pathname.startsWith('/assets/') ? 'public, max-age=86400' : 'no-cache' })) {
      return;
    }
    notFoundPage(req, res);
  } catch (err) {
    console.error('[erro página]', err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Algo deu errado por aqui.');
    } else {
      res.destroy();
    }
  }
});

function maintenance() {
  try {
    cleanupSessions();
  } catch (err) {
    console.error('[manutenção]', err);
  }
}
maintenance();
setInterval(maintenance, 60 * 60 * 1000).unref();

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`A porta ${PORT} já está em uso. Feche o outro processo ou defina PORT no .env.`);
  } else {
    console.error(err);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log('');
  console.log('  ♥ Entrelaços está no ar');
  console.log(`  → ${BASE_URL}`);
  if (HOST === '0.0.0.0') console.log(`  → também acessível pela rede local na porta ${PORT}`);
  console.log('');
});
