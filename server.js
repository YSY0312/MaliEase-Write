// MaliEase Write · AI 统一服务后端（FunctionWeb / Node 20，零第三方依赖）
// 职责：
//   1) 托管现有静态前端（index.html / analytics / assets）。
//   2) 提供同源 /api/ai/*：配置读写（带教师密码鉴权）、AI 代理转发（服务端注入 Key，前端永不可见 Key）、连接测试。
// 配置存储：优先 Supabase（service_role，环境变量注入）；未配置时降级为内存存储（仅用于本地开发/冒烟，不持久）。
// 安全：任何响应/日志都不输出明文 Key；api_key 仅在服务端进程内使用。

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8000;
const HOST = '0.0.0.0';

const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim();
const SUPABASE_SERVICE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const ENV_TEACHER_PASSWORD = process.env.TEACHER_PASSWORD || ''; // 服务端覆盖密码（可选，不入前端）
const AI_PROXY_TIMEOUT_MS = 180_000;
const AI_TEST_TIMEOUT_MS = 20_000;

// ---------- 工具 ----------
function maskKey(k) {
  if (!k) return '';
  const s = String(k);
  if (s.length <= 8) return '****';
  return s.slice(0, 4) + '****' + s.slice(-4);
}
function isHttpUrl(u) {
  return /^https?:\/\//i.test(String(u || '').trim());
}
function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}
function readBody(req, limitBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let data = '';
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limitBytes) { reject(new Error('PAYLOAD_TOO_LARGE')); req.destroy(); return; }
      data += c;
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch (e) { reject(new Error('BAD_JSON')); }
    });
    req.on('error', reject);
  });
}

// ---------- 密码（scrypt） ----------
function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(pw), salt, 64);
  return salt.toString('hex') + ':' + hash.toString('hex');
}
function verifyPassword(pw, stored) {
  if (!stored || typeof stored !== 'string' || !stored.includes(':')) return false;
  const [saltHex, hashHex] = stored.split(':');
  try {
    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(hashHex, 'hex');
    const actual = crypto.scryptSync(String(pw), salt, expected.length);
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

// ---------- 配置存储（Supabase REST 或内存） ----------
let memConfig = null; // 仅本地无 Supabase 时使用

async function sbFetch(pathname, init = {}) {
  const url = SUPABASE_URL.replace(/\/+$/, '') + pathname;
  const headers = Object.assign({
    apikey: SUPABASE_SERVICE_KEY,
    Authorization: 'Bearer ' + SUPABASE_SERVICE_KEY,
    'Content-Type': 'application/json',
  }, init.headers || {});
  const res = await fetch(url, Object.assign({}, init, { headers }));
  return res;
}

async function loadConfig() {
  if (SUPABASE_URL && SUPABASE_SERVICE_KEY) {
    try {
      const res = await sbFetch('/rest/v1/ai_config?select=*&limit=1');
      if (!res.ok) throw new Error('supabase ' + res.status);
      const arr = await res.json();
      const row = Array.isArray(arr) ? arr[0] : null;
      return row || null;
    } catch (e) {
      console.error('[ai] loadConfig supabase error:', e.message);
      return null;
    }
  }
  return memConfig;
}

async function saveConfig(row) {
  const payload = Object.assign({ id: 1 }, row);
  if (SUPABASE_URL && SUPABASE_SERVICE_KEY) {
    const res = await sbFetch('/rest/v1/ai_config', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => '');
      throw new Error('supabase upsert ' + res.status + ' ' + t.slice(0, 200));
    }
    return;
  }
  memConfig = Object.assign({}, memConfig, payload);
}

function isConfigured(row) {
  return !!(row && isHttpUrl(row.base_url) && String(row.model || '').trim() && String(row.api_key || '').trim());
}
function publicConfig(row) {
  if (!row) return { configured: false, baseUrl: '', model: '', visionModel: '', enabled: false, keyMasked: '' };
  return {
    configured: isConfigured(row) && row.enabled !== false,
    baseUrl: row.base_url || '',
    model: row.model || '',
    visionModel: row.vision_model || '',
    enabled: row.enabled !== false,
    keyMasked: maskKey(row.api_key),
  };
}

// ---------- AI 上游转发 ----------
async function callUpstream(row, messages, temperature, timeoutMs) {
  const base = String(row.base_url || '').replace(/\/+$/, '');
  const url = base + '/chat/completions';
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + row.api_key,
      },
      body: JSON.stringify({
        model: row.model,
        temperature: typeof temperature === 'number' ? temperature : 0.2,
        messages,
      }),
      signal: ctrl.signal,
    });
    const text = await res.text();
    if (!res.ok) {
      let detail = '';
      try { const j = JSON.parse(text); detail = (j.error && (j.error.message || j.error.code)) || ''; } catch {}
      throw Object.assign(new Error('UPSTREAM_HTTP'), { status: res.status, detail });
    }
    let payload;
    try { payload = JSON.parse(text); } catch (e) { throw Object.assign(new Error('UPSTREAM_BAD_JSON'), {}); }
    const content = payload && payload.choices && payload.choices[0] && payload.choices[0].message && payload.choices[0].message.content;
    if (content === undefined || content === null || content === '') {
      throw Object.assign(new Error('UPSTREAM_EMPTY'), {});
    }
    return { content: String(content) };
  } catch (e) {
    if (e.name === 'AbortError') throw Object.assign(new Error('UPSTREAM_TIMEOUT'), {});
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

// ---------- 路由 ----------
async function handleApi(req, res, pathname) {
  if (req.method === 'GET' && pathname === '/api/ai/config') {
    const row = await loadConfig();
    return sendJson(res, 200, publicConfig(row));
  }

  if (req.method === 'POST' && pathname === '/api/ai/config') {
    let body;
    try { body = await readBody(req, 256 * 1024); } catch { return sendJson(res, 400, { error: { code: 'BAD_REQUEST', message: '请求格式不正确' } }); }
    const submitted = String(req.headers['x-teacher-password'] || '');
    const row = await loadConfig();
    const envPw = ENV_TEACHER_PASSWORD;
    const requiredHash = envPw ? hashPassword(envPw) : (row && row.teacher_password_hash) || null;

    if (requiredHash) {
      if (!submitted || !verifyPassword(submitted, requiredHash)) {
        return sendJson(res, 401, { error: { code: 'UNAUTHORIZED', message: '教师管理密码不正确' } });
      }
    } else if (!submitted) {
      // 首次初始化：要求设置一个密码
      return sendJson(res, 400, { error: { code: 'PASSWORD_REQUIRED', message: '请设置教师管理密码（首次保存时生效）' } });
    }

    const baseUrl = String(body.baseUrl || '').trim();
    const model = String(body.model || '').trim();
    const apiKey = String(body.apiKey || '').trim();
    const visionModel = String(body.visionModel || '').trim();

    if (!isHttpUrl(baseUrl)) return sendJson(res, 400, { error: { code: 'BAD_REQUEST', message: 'API 地址必须以 http:// 或 https:// 开头' } });
    if (!model) return sendJson(res, 400, { error: { code: 'BAD_REQUEST', message: '模型名称不能为空' } });

    const existingKey = row && row.api_key ? row.api_key : '';
    const finalKey = apiKey || existingKey;
    if (!finalKey) return sendJson(res, 400, { error: { code: 'BAD_REQUEST', message: '首次配置必须填写 API Key' } });

    const update = {
      id: 1,
      base_url: baseUrl,
      model,
      api_key: finalKey,
      vision_model: visionModel,
      enabled: true,
    };
    // 密码哈希：环境变量覆盖时不改动库中哈希；否则用提交的密码初始化/更新
    if (!envPw) update.teacher_password_hash = hashPassword(submitted);

    try {
      await saveConfig(update);
    } catch (e) {
      console.error('[ai] saveConfig error:', e.message);
      return sendJson(res, 500, { error: { code: 'STORE_ERROR', message: '配置保存失败，请稍后重试' } });
    }
    const saved = await loadConfig();
    return sendJson(res, 200, { ok: true, config: publicConfig(saved) });
  }

  if (req.method === 'POST' && (pathname === '/api/ai/chat-completions' || pathname === '/api/ai/test')) {
    const row = await loadConfig();
    if (!isConfigured(row) || row.enabled === false) {
      return sendJson(res, 503, { error: { code: 'NOT_CONFIGURED', message: 'AI 尚未配置，请联系老师在「写作数据分析 → 接口设置」中配置' } });
    }
    const isTest = pathname === '/api/ai/test';
    let messages;
    if (isTest) {
      messages = [{ role: 'user', content: '只回复 OK' }];
    } else {
      let body;
      try { body = await readBody(req, 2 * 1024 * 1024); } catch { return sendJson(res, 400, { error: { code: 'BAD_REQUEST', message: '请求格式不正确' } }); }
      if (!Array.isArray(body.messages) || !body.messages.length) {
        return sendJson(res, 400, { error: { code: 'BAD_REQUEST', message: '缺少 messages' } });
      }
      messages = body.messages;
    }
    const timeout = isTest ? AI_TEST_TIMEOUT_MS : AI_PROXY_TIMEOUT_MS;
    try {
      const out = await callUpstream(row, messages, isTest ? 0 : undefined, timeout);
      if (isTest) return sendJson(res, 200, { ok: true, message: '连接正常' });
      return sendJson(res, 200, { content: out.content });
    } catch (e) {
      const code = e.message;
      if (code === 'UPSTREAM_TIMEOUT') return sendJson(res, 504, { error: { code: 'TIMEOUT', message: '模型响应超时，请稍后重试' } });
      if (code === 'UPSTREAM_HTTP') return sendJson(res, 502, { error: { code: 'UPSTREAM', message: '模型服务返回错误（' + (e.status || '?') + '），请检查配置或稍后重试' } });
      if (code === 'UPSTREAM_EMPTY') return sendJson(res, 502, { error: { code: 'EMPTY', message: '模型返回为空，请稍后重试' } });
      if (code === 'UPSTREAM_BAD_JSON') return sendJson(res, 502, { error: { code: 'PARSE', message: '模型返回格式异常，请稍后重试' } });
      return sendJson(res, 502, { error: { code: 'NETWORK', message: '无法连接模型服务，请检查网络或配置后重试' } });
    }
  }

  return sendJson(res, 404, { error: { code: 'NOT_FOUND', message: '接口不存在' } });
}

// ---------- 静态文件 ----------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf',
  '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.map': 'application/json; charset=utf-8',
};
function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  // 防穿越
  const safe = path.normalize(rel).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(__dirname, safe);
  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403); return res.end('Forbidden');
  }
  fs.stat(filePath, (err, stat) => {
    if (!err && stat.isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      const isHtml = ext === '.html' || filePath.endsWith('/index.html');
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': isHtml ? 'no-store' : 'public, max-age=3600',
      });
      fs.createReadStream(filePath).pipe(res);
      return;
    }
    // SPA 回退：非文件、非 /api 路径 → index.html（保持 hash 路由）
    if (!pathname.startsWith('/api/')) {
      const idx = path.join(__dirname, 'index.html');
      fs.readFile(idx, (e2, data) => {
        if (e2) { res.writeHead(404); return res.end('Not found'); }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(data);
      });
      return;
    }
    res.writeHead(404); res.end('Not found');
  });
}

// ---------- 服务器 ----------
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const pathname = url.pathname;
  if (pathname.startsWith('/api/')) {
    handleApi(req, res, pathname).catch((e) => {
      console.error('[ai] api error:', e && e.message);
      sendJson(res, 500, { error: { code: 'UNKNOWN', message: '服务异常，请稍后重试' } });
    });
    return;
  }
  serveStatic(req, res, pathname);
});

server.listen(PORT, HOST, () => {
  console.log(`[maliease] listening on http://${HOST}:${PORT} (supabase=${SUPABASE_URL ? 'on' : 'off, memory mode'})`);
});
