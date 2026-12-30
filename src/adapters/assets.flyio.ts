/**
 * Fly.io 静态资源适配器（仅运行于 Node.js，不进入业务层）
 * - 读取 public/dist/manifest.json 内容哈希清单
 * - 提供 /dist/* 与 /assets/* 静态文件服务，自动协商 Brotli (.br) / Gzip (.gz)
 * - 强制路径穿越防护与长期 immutable 缓存头
 */
import fs from 'node:fs';
import path from 'node:path';
import type { MiddlewareHandler } from 'hono';
import type { AssetManifest } from '../lib/assets.js';

const MIME_MAP: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

export function loadAssetManifest(publicDir = path.resolve(process.cwd(), 'public')): AssetManifest {
  const manifestPath = path.join(publicDir, 'dist', 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    return {};
  }
  try {
    const raw = fs.readFileSync(manifestPath, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as AssetManifest;
    }
  } catch {
    return {};
  }
  return {};
}

function resolveSafeFile(baseDir: string, reqPath: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(reqPath);
  } catch {
    return null;
  }
  if (decoded.includes('\0') || decoded.includes('\\')) return null;
  const normalized = path.posix.normalize('/' + decoded).replace(/^\/+/, '');
  const abs = path.resolve(baseDir, normalized);
  const rel = path.relative(baseDir, abs);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return abs;
}

function pickEncoding(acceptEncoding: string): 'br' | 'gzip' | null {
  const lower = acceptEncoding.toLowerCase();
  if (/\bbr\b/.test(lower)) return 'br';
  if (/\bgzip\b/.test(lower)) return 'gzip';
  return null;
}

export function createStaticMiddleware(
  publicDir = path.resolve(process.cwd(), 'public'),
): MiddlewareHandler {
  const distDir = path.join(publicDir, 'dist');
  const assetsDir = path.join(publicDir, 'assets');

  return async (c, next) => {
    const method = c.req.method;
    if (method !== 'GET' && method !== 'HEAD') {
      return next();
    }
    const reqPath = c.req.path;
    let baseDir: string | null = null;
    let subPath = '';
    let isImmutable = false;

    if (reqPath.startsWith('/dist/')) {
      baseDir = distDir;
      subPath = reqPath.slice('/dist/'.length);
      isImmutable = !subPath.endsWith('manifest.json');
    } else if (reqPath.startsWith('/assets/')) {
      baseDir = assetsDir;
      subPath = reqPath.slice('/assets/'.length);
      isImmutable = true;
    } else if (reqPath === '/favicon.ico' || reqPath === '/favicon.svg') {
      baseDir = path.join(assetsDir, 'static');
      subPath = 'favicon.svg';
      isImmutable = false;
    } else {
      return next();
    }

    const filePath = resolveSafeFile(baseDir, subPath);
    if (!filePath || filePath.endsWith('.br') || filePath.endsWith('.gz')) {
      return c.text('Not Found', 404);
    }
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      return c.text('Not Found', 404);
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_MAP[ext] ?? 'application/octet-stream';
    const stat = fs.statSync(filePath);
    const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
    const cacheControl = isImmutable
      ? 'public, max-age=31536000, immutable'
      : 'public, max-age=3600';

    if (c.req.header('if-none-match') === etag) {
      return c.body(null, 304, {
        ETag: etag,
        'Cache-Control': cacheControl,
        Vary: 'Accept-Encoding',
      });
    }

    const headers: Record<string, string> = {
      'Content-Type': contentType,
      'Cache-Control': cacheControl,
      ETag: etag,
      Vary: 'Accept-Encoding',
      'X-Content-Type-Options': 'nosniff',
    };

    const preferred = pickEncoding(c.req.header('accept-encoding') ?? '');
    let servePath = filePath;
    if (preferred === 'br' && fs.existsSync(`${filePath}.br`)) {
      servePath = `${filePath}.br`;
      headers['Content-Encoding'] = 'br';
    } else if (preferred === 'gzip' && fs.existsSync(`${filePath}.gz`)) {
      servePath = `${filePath}.gz`;
      headers['Content-Encoding'] = 'gzip';
    }

    const bodyStat = servePath === filePath ? stat : fs.statSync(servePath);
    headers['Content-Length'] = String(bodyStat.size);

    if (method === 'HEAD') {
      return new Response(null, { status: 200, headers });
    }
    const data = fs.readFileSync(servePath);
    return new Response(data, { status: 200, headers });
  };
}
