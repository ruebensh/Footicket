// `.env` faylini HAR QANDAY modul process.env'ni o'qishidan OLDIN yuklaymiz.
// ES import'lar source tartibida baholanadi — shu sababli bu side-effect import
// birinchi turishi SHART (auth moduli JWT_SECRET'ni load paytida o'qiydi).
import 'dotenv/config';
import express from 'express';
import compression from 'compression';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { initDatabase } from './server/db/init.ts';
import { seedDemoData } from './server/db/seed.ts';
import authRoutes from './server/routes/authRoutes.ts';
import { EXPOSED, LOCAL_DEV } from './server/lib/envSecurity.ts';
import { buildRateLimit, resolveTrustProxy } from './server/lib/rateLimit.ts';
import { AUTH_LIMITS, MISC_LIMITS, publicLimits } from './server/lib/limits.ts';
import { verifiedUserIdFromRequest } from './server/auth/session.ts';
import { SPA_SEGMENTS } from './server/hiddenPaths.ts';

const app = express();

// gzip/brotli siqish — HTML/JS/CSS va API JSON javoblari.
app.use(compression({ threshold: 1024 }));

const BOOT_ID = String(Date.now());
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

// trust proxy deployment topologiyasiga mos bo'lishi SHART.
app.set('trust proxy', resolveTrustProxy(process.env.TRUST_PROXY));

// Body parser
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// ── Security headers + CSP ────────────────────────────────────────────────
const CSP_NONCE_PLACEHOLDER = '__CSP_NONCE__';
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'nonce-${CSP_NONCE_PLACEHOLDER}' https://accounts.google.com https://apis.google.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "connect-src 'self' https:",
  "frame-src 'self' https://accounts.google.com",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  'upgrade-insecure-requests',
].join('; ');

// Qat'iy headerlar HAR QANDAY ochiq muhitda qo'llanadi. DISABLE_STRICT_HEADERS=1
// — faqat lokal prod-test uchun (dist'ni oddiy http'da serve qilganda CSP
// `upgrade-insecure-requests` sahifani buzadi).
const IS_PROD_SERVER = EXPOSED && !process.env.DISABLE_STRICT_HEADERS;
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader(
    'Permissions-Policy',
    'geolocation=(self), camera=(self), microphone=(), payment=(self), usb=()'
  );
  if (IS_PROD_SERVER) {
    res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
    res.locals.cspNonce = crypto.randomBytes(16).toString('base64');
    res.setHeader('Content-Security-Policy', CSP.replace(CSP_NONCE_PLACEHOLDER, res.locals.cspNonce));
  }
  next();
});

// ── Rate limiting ─────────────────────────────────────────────────────────
function limiterIdentity(req: express.Request): string {
  if (EXPOSED) {
    const uid = verifiedUserIdFromRequest(req);
    if (uid) return `u:${uid}`;
  }
  return `ip:${req.ip || 'unknown'}`;
}

function rateLimit(opts: { windowMs: number; max: number; message: string; scope: string }) {
  return buildRateLimit({ ...opts, identity: limiterIdentity });
}
function fromLimit(d: { windowMs: number; max: number; message: string }, scope: string) {
  return rateLimit({ windowMs: d.windowMs, max: d.max, message: d.message, scope });
}
function mutateLimiter(opts: { windowMs: number; max: number; message: string; scope: string }) {
  const inner = rateLimit(opts);
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const m = req.method.toUpperCase();
    if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return next();
    return inner(req, res, next);
  };
}
function mutateFromLimit(d: { windowMs: number; max: number; message: string }, scope: string) {
  return mutateLimiter({ windowMs: d.windowMs, max: d.max, message: d.message, scope });
}

const authLimiter = fromLimit(AUTH_LIMITS.authWide, '/api/auth');
const loginLimiter = fromLimit(AUTH_LIMITS.login, '/api/auth/login');
const stepUpLimiter = fromLimit(AUTH_LIMITS.stepup, '/api/auth/stepup');
const codeLimiter = fromLimit(AUTH_LIMITS.codeSend, '/api/code');

// ── Terminal/skriptli mijoz guard'i ────────────────────────────────────────
type ClientClass = 'attacker' | 'bot' | 'scripted' | 'browser';
const ATTACKER_UA = /\b(sqlmap|nikto|nuclei|masscan|zgrab|nmap|dirbuster|gobuster|wfuzz|hydra|nessus|openvas|whatweb|wpscan|joomscan)\b/i;
const KNOWN_BOT_UA = /\b(Googlebot|GoogleOther|Bingbot|DuckDuckBot|Yandex(Bot|Market)?|SeznamBot|Bytespider)\b/;
const SCRIPTED_UA = /\b(curl|wget|httpie|axios|python-urllib|python-httpx|aiohttp|httpx|requests|scrapy|go-http-client|okhttp|java\/|libwww-perl|node-fetch|undici|winhttp|wininet|postmanruntime|insomnia|headlesschrome|puppeteer|playwright)\b|^(python|node|java|ruby|perl|php|go)\b/i;
const BROWSER_UA_START = /^(mozilla|opera)/i;

function classifyClient(req: express.Request): ClientClass {
  const ua = String(req.headers['user-agent'] || '');
  if (!ua) return 'scripted';
  if (ATTACKER_UA.test(ua)) return 'attacker';
  if (KNOWN_BOT_UA.test(ua)) return 'bot';
  if (SCRIPTED_UA.test(ua)) return 'scripted';
  if (BROWSER_UA_START.test(ua)) return 'browser';
  if (!req.headers['sec-fetch-mode']) return 'scripted';
  return 'browser';
}

const scriptedLimiter = fromLimit(MISC_LIMITS.scripted, '/api/scripted');
const scriptedBurstLimiter = fromLimit(MISC_LIMITS.scriptedBurst, '/api/scripted:burst');
const botLimiter = fromLimit(MISC_LIMITS.bot, '/api/bot');

app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.path === '/health') return next();
  const cls = classifyClient(req);
  if (cls === 'attacker') return res.status(404).json({ error: 'Not found' });
  if (cls === 'bot') return botLimiter(req, res, next);
  if (cls === 'scripted') {
    return scriptedBurstLimiter(req, res, (err?: unknown) => {
      if (err) return next(err);
      return scriptedLimiter(req, res, next);
    });
  }
  return next();
});

// Static public assets
const publicDir = path.resolve(process.cwd(), 'public');
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir, {
    setHeaders: (res, filePath) => {
      if (/\.(png|jpe?g|webp|avif|svg|ico|woff2?)$/i.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=604800');
      }
    },
  }));
}

// ── API marshrutlari ───────────────────────────────────────────────────────
// Mount tartibi: aniq yo'l avval (qattiq limiter), so'ng umumiy '/api/auth'.
app.use('/api/auth/register/send-code', codeLimiter);
app.use('/api/auth/forgot-password/send-code', codeLimiter);
app.use('/api/auth/login', loginLimiter);
app.use('/api/auth/stepup', stepUpLimiter);
app.use('/api/auth', authLimiter, authRoutes);

// Ochiq sozlamalar (limiter raqamlari UI'ga ko'rsatiladi).
app.get('/api/security', (_req, res) => {
  res.json({ limits: publicLimits() });
});

// Health check — DB'ga urilmaydi (faqat "web instance tirik").
app.get('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ status: 'ok', time: new Date().toISOString(), boot: BOOT_ID });
});

// Markazlashtirilgan API xato handler'i.
app.use('/api', (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('API Error:', err);
  const status = err.status || 500;
  const expose = status >= 400 && status < 500;
  res.status(status).json({
    error: expose ? (err.message || "So'rovni bajarib bo'lmadi") : 'Serverda ichki xatolik yuz berdi',
  });
});

async function startServer() {
  try {
    if (EXPOSED) {
      const hasMail = Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
      if (!hasMail) console.warn("⚠️  [exposed] SMTP YO'Q — ro'yxatdan o'tish/parol tiklash ishlamaydi.");
    }

    // 1. Sxema
    await initDatabase();

    // 2. Demo ma'lumotlar — FAQAT lokal dev'da (prod'da seed qilinmaydi).
    if (LOCAL_DEV) {
      await seedDemoData({ reset: false });
    }

    // 3. Vite dev middleware yoki build qilingan dist/.
    if (LOCAL_DEV) {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true, host: '0.0.0.0', port: PORT },
        appType: 'spa',
        configFile: 'vite.config.js',
      });
      app.use(vite.middlewares);
    } else {
      const distDir = path.resolve(process.cwd(), 'dist');
      app.use(express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (/\.(png|jpe?g|webp|avif|svg|ico|woff2?)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=604800');
          }
        },
      }));
      app.get('*', async (req, res) => {
        if (!SPA_SEGMENTS.has(req.path.split('/').filter(Boolean)[0] || '')) {
          res.status(404);
        }
        const htmlFile = path.resolve(distDir, 'index.html');
        try {
          const html = fs.readFileSync(htmlFile, 'utf8');
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
          res.send(html);
        } catch {
          res.sendFile(htmlFile);
        }
      });
    }

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Footicket server http://0.0.0.0:${PORT} da ishga tushdi`);
    });
  } catch (error) {
    console.error('Footicket serverni ishga tushirib bo\'lmadi:', error);
    process.exit(1);
  }
}

export { app };

const isMainModule = process.argv[1]
  ? path.resolve(process.argv[1]).replace(/\.[cm]?[jt]s$/, '') === path.resolve('server.ts').replace(/\.[cm]?[jt]s$/, '')
  : true;
if (isMainModule) {
  startServer();
}
