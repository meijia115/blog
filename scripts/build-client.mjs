#!/usr/bin/env node
/**
 * 岁月博客 Hono 重构版 · 前端静态资源构建与预压缩流水线
 * - 使用 Lightning CSS 合并并压缩原生 CSS（shell / front / admin）
 * - 使用 esbuild 打包并压缩原生 TypeScript 为 ESM（core / modules）
 * - 使用 Node 内置 zlib 预生成 .br（Brotli q11）与 .gz（Gzip l9）
 * - 输出带内容哈希指纹的 public/dist/manifest.json
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import * as esbuild from 'esbuild';
import { transform as lightningTransform } from 'lightningcss';

const ROOT = process.cwd();
const CLIENT_DIR = path.join(ROOT, 'src', 'client');
const OUT_DIR = path.join(ROOT, 'public', 'dist');
const TARGETS = {
  chrome: 100 << 16,
  safari: 15 << 16,
  ios_saf: 15 << 16,
  firefox: 100 << 16,
  edge: 100 << 16,
};

function shortHash(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 10);
}

function writeWithPrecompress(relPathNoExt, ext, contentBuf) {
  const hash = shortHash(contentBuf);
  const outRel = `${relPathNoExt}.${hash}${ext}`;
  const outAbs = path.join(OUT_DIR, outRel);
  fs.mkdirSync(path.dirname(outAbs), { recursive: true });
  fs.writeFileSync(outAbs, contentBuf);

  const brBuf = zlib.brotliCompressSync(contentBuf, {
    params: {
      [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
      [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: contentBuf.length,
    },
  });
  fs.writeFileSync(`${outAbs}.br`, brBuf);

  const gzBuf = zlib.gzipSync(contentBuf, { level: 9 });
  fs.writeFileSync(`${outAbs}.gz`, gzBuf);

  return {
    publicPath: `/dist/${outRel.replaceAll('\\', '/')}`,
    rawBytes: contentBuf.length,
    brBytes: brBuf.length,
    gzBytes: gzBuf.length,
  };
}

function minifyCss(filename, source) {
  const result = lightningTransform({
    filename,
    code: Buffer.from(source, 'utf8'),
    minify: true,
    targets: TARGETS,
  });
  return Buffer.from(result.code);
}

function listFiles(dir, ext) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(ext))
    .map((entry) => entry.name)
    .sort();
}

async function bundleTs(entryPath) {
  const res = await esbuild.build({
    entryPoints: [entryPath],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: ['es2020', 'safari15', 'chrome100', 'firefox100'],
    minify: true,
    treeShaking: true,
    write: false,
    logLevel: 'silent',
  });
  const first = res.outputFiles[0];
  if (!first) throw new Error(`esbuild 未产出文件: ${entryPath}`);
  return Buffer.from(first.contents);
}

async function main() {
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const manifest = {};
  const stats = [];

  // 1. L1 CSS: src/client/css/shell/*.css -> shell.css
  const shellCssDir = path.join(CLIENT_DIR, 'css', 'shell');
  const shellFiles = listFiles(shellCssDir, '.css');
  if (shellFiles.length > 0) {
    // tokens.css 和 reset.css 固定置于最前，其余按字母序拼接
    const priority = ['tokens.css', 'reset.css', 'layout.css', 'spine.css', 'components.css'];
    const ordered = [
      ...priority.filter((n) => shellFiles.includes(n)),
      ...shellFiles.filter((n) => !priority.includes(n)),
    ];
    const combined = ordered
      .map((name) => fs.readFileSync(path.join(shellCssDir, name), 'utf8'))
      .join('\n');
    const minified = minifyCss('shell.css', combined);
    const written = writeWithPrecompress('shell', '.css', minified);
    manifest['shell.css'] = written.publicPath;
    stats.push({ name: 'shell.css', ...written });
  }

  // 2. L2 CSS: src/client/css/{front,admin}/*.css
  for (const group of ['front', 'admin']) {
    const dir = path.join(CLIENT_DIR, 'css', group);
    for (const file of listFiles(dir, '.css')) {
      const base = file.slice(0, -4);
      const source = fs.readFileSync(path.join(dir, file), 'utf8');
      const minified = minifyCss(`${group}/${file}`, source);
      const written = writeWithPrecompress(`${group}/${base}`, '.css', minified);
      manifest[`${group}/${file}`] = written.publicPath;
      stats.push({ name: `${group}/${file}`, ...written });
    }
  }

  // 3. L1 JS: src/client/ts/core.ts -> core.js
  const coreEntry = path.join(CLIENT_DIR, 'ts', 'core.ts');
  if (fs.existsSync(coreEntry)) {
    const bundled = await bundleTs(coreEntry);
    const written = writeWithPrecompress('core', '.js', bundled);
    manifest['core.js'] = written.publicPath;
    stats.push({ name: 'core.js', ...written });
  }

  // 4. L2/L3 JS modules: src/client/ts/modules/*.ts
  const modulesDir = path.join(CLIENT_DIR, 'ts', 'modules');
  for (const file of listFiles(modulesDir, '.ts')) {
    const base = file.slice(0, -3);
    const bundled = await bundleTs(path.join(modulesDir, file));
    const written = writeWithPrecompress(`modules/${base}`, '.js', bundled);
    manifest[`modules/${base}.js`] = written.publicPath;
    stats.push({ name: `modules/${base}.js`, ...written });
  }

  fs.writeFileSync(
    path.join(OUT_DIR, 'manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n',
    'utf8',
  );

  if (stats.length === 0) {
    console.log('[build-client] 当前尚无前端源码（M0 骨架阶段），已生成空 manifest.json');
    return;
  }

  console.log('[build-client] 构建与预压缩完成：');
  for (const item of stats) {
    const raw = (item.rawBytes / 1024).toFixed(2);
    const br = (item.brBytes / 1024).toFixed(2);
    const gz = (item.gzBytes / 1024).toFixed(2);
    console.log(`  - ${item.name} -> ${item.publicPath} (raw ${raw} KB | gz ${gz} KB | br ${br} KB)`);
  }
}

main().catch((err) => {
  console.error('[build-client] 构建失败:', err);
  process.exit(1);
});
