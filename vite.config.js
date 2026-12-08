import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { checkEmailAddress } from './server/emailVerifier.js';
import { sendWhatsAppNotification, buildSafeLead } from './server/whatsappNotifier.js';
import { sendNotificationEmail, buildSafeEmailRequest } from './server/emailNotifier.js';
import { getPublicExpertsSummary } from './server/publicExperts.js';
import { requireUser } from './api/_lib/auth.js';
import { handleAdminCreateMember } from './api/admin-create-member.js';

// Dev-only CORS: allow localhost / loopback origins only (any port).
const LOCAL_ORIGIN_RE = /^https?:\/\/(?:(?:[^:]+\.)?localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/;

function setLocalCors(req, res) {
  const origin = req.headers.origin;
  if (origin && LOCAL_ORIGIN_RE.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Vary', 'Origin');
}

// SEC-006: reject requests from non-local origins (same rule as api/_lib/auth.js, localhost only).
function rejectForeignOrigin(req, res) {
  const origin = req.headers.origin;
  if (origin && !LOCAL_ORIGIN_RE.test(origin)) {
    res.statusCode = 403;
    res.end(JSON.stringify({ success: false, error: 'Forbidden' }));
    return true;
  }
  return false;
}

function serverApiPlugin() {
  return {
    name: 'server-api-middleware',
    configureServer(server) {
      // Dev only: give the server/* helpers the non-VITE_ values from .env (shell values win)
      const fileEnv = loadEnv(server.config.mode, process.cwd(), '');
      for (const [key, value] of Object.entries(fileEnv)) {
        if (process.env[key] === undefined) process.env[key] = value;
      }

      server.middlewares.use(async (req, res, next) => {
        const reqPath = req.url ? req.url.split('?')[0] : '';
        if (reqPath === '/api/public-experts') {
          res.setHeader('Content-Type', 'application/json');
          setLocalCors(req, res);
          res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');

          if (req.method === 'OPTIONS') {
            res.statusCode = 204;
            res.end();
            return;
          }
          if (req.method !== 'GET') {
            res.statusCode = 405;
            res.end(JSON.stringify({ error: 'Method not allowed' }));
            return;
          }
          if (rejectForeignOrigin(req, res)) return;

          try {
            const summary = await getPublicExpertsSummary();
            res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
            res.statusCode = 200;
            res.end(JSON.stringify(summary));
          } catch {
            res.setHeader('Cache-Control', 'no-store');
            res.statusCode = 500;
            res.end(JSON.stringify({ error: 'unavailable' }));
          }
        } else if (req.url && req.url.startsWith('/api/verify-email')) {
          try {
            const url = new URL(req.url, 'http://localhost:3000');
            res.setHeader('Content-Type', 'application/json');
            setLocalCors(req, res);
            if (rejectForeignOrigin(req, res)) return;

            const { status, body } = await checkEmailAddress(url.searchParams.get('email'));
            res.statusCode = status;
            res.end(JSON.stringify(body));
          } catch (err) {
            res.statusCode = 503;
            res.end(JSON.stringify({ reason: 'unavailable' }));
          }
        } else if (req.url && req.url.startsWith('/api/send-whatsapp')) {
          res.setHeader('Content-Type', 'application/json');
          setLocalCors(req, res);
          res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

          if (req.method === 'OPTIONS') {
            res.statusCode = 200;
            res.end();
            return;
          }
          if (req.method !== 'POST') {
            res.statusCode = 405;
            res.end(JSON.stringify({ error: 'Method not allowed' }));
            return;
          }
          const auth = await requireUser(req);
          if (auth.error) {
            res.statusCode = auth.error.status;
            res.end(JSON.stringify({ success: false, error: auth.error.message }));
            return;
          }

          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', async () => {
            try {
              // SEC-006 / SEC-001: same validation as api/send-whatsapp.js; respond with { success } only
              const leadData = buildSafeLead(body ? JSON.parse(body) : null);
              if (!leadData) {
                res.statusCode = 400;
                res.end(JSON.stringify({ success: false, error: 'Missing or invalid fields: name, email.' }));
                return;
              }
              if (leadData.isTest && !['ceo', 'manager'].includes(auth.roleTier)) {
                res.statusCode = 403;
                res.end(JSON.stringify({ success: false, error: 'Forbidden' }));
                return;
              }
              const result = await sendWhatsAppNotification(leadData);
              res.statusCode = 200;
              res.end(JSON.stringify({ success: Boolean(result.success) }));
            } catch (err) {
              console.error('[Vite Dev Server] WhatsApp API error:', err?.message);
              res.statusCode = 500;
              res.end(JSON.stringify({ success: false, error: 'Internal error.' }));
            }
          });
        } else if (req.url && req.url.startsWith('/api/send-email')) {
          // SEC-012 / SEC-001: same validation & auth as api/send-email.js
          res.setHeader('Content-Type', 'application/json');
          setLocalCors(req, res);
          res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

          if (req.method === 'OPTIONS') {
            res.statusCode = 200;
            res.end();
            return;
          }
          if (req.method !== 'POST') {
            res.statusCode = 405;
            res.end(JSON.stringify({ error: 'Method not allowed' }));
            return;
          }
          const auth = await requireUser(req);
          if (auth.error) {
            res.statusCode = auth.error.status;
            res.end(JSON.stringify({ success: false, error: auth.error.message }));
            return;
          }

          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', async () => {
            try {
              let parsed = null;
              try { parsed = body ? JSON.parse(body) : null; } catch (_) {}
              const safe = buildSafeEmailRequest(parsed);
              if (!safe) {
                res.statusCode = 400;
                res.end(JSON.stringify({ success: false, error: 'Missing or invalid fields.' }));
                return;
              }
              const result = await sendNotificationEmail(safe, { origin: req.headers.origin });
              res.statusCode = 200;
              res.end(JSON.stringify({ success: Boolean(result.success) }));
            } catch (err) {
              console.error('[Vite Dev Server] Email API error:', err?.message);
              res.statusCode = 500;
              res.end(JSON.stringify({ success: false, error: 'Internal error.' }));
            }
          });
        } else if (req.url && req.url.startsWith('/api/admin-create-member')) {
          setLocalCors(req, res);
          if (rejectForeignOrigin(req, res)) return;

          const chunks = [];
          req.on('data', (c) => chunks.push(c));
          req.on('end', async () => {
            try {
              const raw = Buffer.concat(chunks).toString('utf8');
              let parsed = {};
              if (raw) {
                try {
                  parsed = JSON.parse(raw);
                } catch {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify({ success: false, error: 'Invalid JSON request body.' }));
                  return;
                }
              }
              const vReq = { method: req.method, headers: req.headers, body: parsed, query: {}, socket: req.socket };
              const vRes = {
                setHeader: (k, v) => res.setHeader(k, v),
                status: (code) => {
                  res.statusCode = code;
                  return {
                    json: (obj) => {
                      res.setHeader('Content-Type', 'application/json');
                      res.end(JSON.stringify(obj));
                    },
                    end: () => res.end(),
                  };
                },
              };
              await handleAdminCreateMember(vReq, vRes);
            } catch (err) {
              console.error('[Vite Dev Server] Admin create member error:', err?.message);
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Internal error.' }));
            }
          });
        } else {
          next();
        }
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), serverApiPlugin()],
  base: '/',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3000,
    open: false,
    cors: { origin: LOCAL_ORIGIN_RE },
  },
  build: {
    sourcemap: false, // S12: No .map files in production
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          motion: ['framer-motion'],
          icons: ['lucide-react'],
        },
      },
    },
  },
});
