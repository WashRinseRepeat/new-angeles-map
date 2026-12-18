// The live review-notes service on Nic's VPS (vps_infrastructure map-feedback). Caddy routes
// ultraturbo.net/beanstalkarchive/api/feedback* here behind Nic's login and strips /beanstalkarchive.
// deploy.sh copies this file and feedback-store.mjs to the box.
//
//   FEED_DIR=/data PORT=8080 node feedback-server.mjs

import { createServer } from 'node:http';
import { feedbackApi } from './feedback-store.mjs';

const DIR = process.env.FEED_DIR ?? '/data', PORT = +(process.env.PORT ?? 8080);
const ORIGINS = (process.env.ORIGINS ?? 'https://ultraturbo.net').split(',');
const api = feedbackApi(DIR, o => !o || ORIGINS.includes(o));

createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === '/api/feedback' || path.startsWith('/api/feedback/')) return await api(req, res, path);
    res.writeHead(404); res.end();
  } catch (e) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: String(e.message) }));
  }
}).listen(PORT, () => console.log(`map feedback on :${PORT}, notes in ${DIR}`));
