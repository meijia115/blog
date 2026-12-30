#!/usr/bin/env node
/**
 * 岁月博客 Hono 重构版 · 自动质检门禁脚本（Node 26 LTS）
 * 检查项：
 * 1. TypeScript 类型检查（若存在 tsconfig.json）
 * 2. CF 双端隔离扫描：禁止 src/services、src/routes、src/views、src/lib 导入 Node 专属模块
 * 3. 严格 CSP 扫描：禁止模板与前端代码出现内联事件处理器或危险内联脚本
 * 4. 代码卫生扫描：单文件行数 > 350 警告，> 500 阻断
 * 5. 构建产物过磅检查（若存在 public/dist/manifest.json）：校验 .br 体积红线
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
let failures = 0;
let warnings = 0;

function pass(msg) { console.log(`✅ [PASS] ${msg}`); }
function warn(msg) { warnings++; console.warn(`⚠️ [WARN] ${msg}`); }
function fail(msg) { failures++; console.error(`❌ [FAIL] ${msg}`); }

function walk(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, exts));
    else if (!exts || exts.some((e) => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}

console.log('=== 岁月博客 · 自动质检门禁 (check-gates) ===\n');

// 1. TypeScript Type Check
if (fs.existsSync(path.join(ROOT, 'tsconfig.json'))) {
  try {
    execSync('npx tsc --noEmit', { stdio: 'pipe', cwd: ROOT });
    pass('TypeScript 类型检查通过 (tsc --noEmit)');
  } catch (err) {
    fail('TypeScript 类型检查失败:\n' + (err.stdout?.toString() || err.message));
  }
} else {
  warn('尚未发现 tsconfig.json（M0 初始化后将自动启用 TS 检查）');
}

// 2. CF Isolation Scan (strictly no node:* or native SQLite in platform-agnostic dirs)
const cfSafeDirs = ['src/services', 'src/routes', 'src/views', 'src/lib'];
const forbiddenImports = [
  /from\s+['"]node:(fs|path|crypto|zlib|child_process|os|net|tls|http|https|stream)['"]/,
  /from\s+['"](fs|path|crypto|zlib|child_process|better-sqlite3|nodemailer|sharp)['"]/,
  /require\s*\(\s*['"](node:)?(fs|path|crypto|better-sqlite3|nodemailer|sharp)['"]\s*\)/,
];
let cfViolations = 0;
for (const relDir of cfSafeDirs) {
  for (const file of walk(path.join(ROOT, relDir), ['.ts', '.tsx', '.js', '.mjs'])) {
    const content = fs.readFileSync(file, 'utf8');
    for (const re of forbiddenImports) {
      if (re.test(content)) {
        fail(`CF 隔离违规: ${path.relative(ROOT, file)} 引入了非 Web 标准模块 (${re})`);
        cfViolations++;
      }
    }
  }
}
if (cfViolations === 0) pass('CF 双端隔离检查通过（业务/路由/视图/工具层无 Node 专属依赖）');

// 3. Strict CSP Scan
const cspDirs = ['src/views', 'src/client/ts'];
const cspForbidden = [
  { re: /\son(click|change|input|submit|load|error|mouseover|focus)\s*=/i, name: '内联事件处理器 (on*=)' },
  { re: /javascript\s*:/i, name: 'javascript: 伪协议' },
  { re: /<script(?![^>]*\bsrc=)(?![^>]*type=["']application\/(ld\+json|json)["'])/i, name: '未外置的内联 <script>' },
];
let cspViolations = 0;
for (const relDir of cspDirs) {
  for (const file of walk(path.join(ROOT, relDir), ['.ts', '.tsx', '.html'])) {
    const content = fs.readFileSync(file, 'utf8');
    for (const rule of cspForbidden) {
      if (rule.re.test(content)) {
        fail(`严格 CSP 违规: ${path.relative(ROOT, file)} 包含 ${rule.name}`);
        cspViolations++;
      }
    }
  }
}
if (cspViolations === 0) pass('严格 CSP 检查通过（零内联脚本与内联事件）');

// 4. File Size Hygiene (lines)
const srcFiles = walk(path.join(ROOT, 'src'), ['.ts', '.tsx', '.css']);
let oversizedFail = 0;
for (const file of srcFiles) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).length;
  const rel = path.relative(ROOT, file);
  if (lines > 500) {
    fail(`代码卫生超限: ${rel} 共 ${lines} 行（硬上限 500 行，请拆分组件/模块）`);
    oversizedFail++;
  } else if (lines > 350) {
    warn(`文件偏长: ${rel} 共 ${lines} 行（建议控制在 350 行以内）`);
  }
}
if (oversizedFail === 0 && srcFiles.length > 0) {
  pass(`代码卫生检查通过（已扫描 ${srcFiles.length} 个源码文件，均 ≤ 500 行）`);
}

// 5. Bundle Weight Audit (.br sizes via public/dist/manifest.json)
const manifestPath = path.join(ROOT, 'public', 'dist', 'manifest.json');
if (fs.existsSync(manifestPath)) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const KB = 1024;
  let shellBytes = 0;
  let weightFail = 0;

  for (const [logicalName, hashedRel] of Object.entries(manifest)) {
    const distFile = path.join(ROOT, 'public', hashedRel.replace(/^\/+/, ''));
    const brFile = distFile + '.br';
    if (!fs.existsSync(brFile)) {
      fail(`缺少预压缩 Brotli 文件: ${path.relative(ROOT, brFile)}`);
      weightFail++;
      continue;
    }
    const size = fs.statSync(brFile).size;
    if (logicalName === 'shell.css' || logicalName === 'core.js') {
      shellBytes += size;
    } else if (logicalName.startsWith('front/') && logicalName.endsWith('.css') && size > 6 * KB) {
      fail(`前台页面样式超重: ${logicalName} (.br) = ${(size / KB).toFixed(2)} KB（红线 ≤ 6 KB）`);
      weightFail++;
    } else if (logicalName.startsWith('front/') && logicalName.endsWith('.js') && size > 10 * KB) {
      fail(`前台页面脚本超重: ${logicalName} (.br) = ${(size / KB).toFixed(2)} KB（红线 ≤ 10 KB）`);
      weightFail++;
    }
  }
  if (shellBytes > 20 * KB) {
    fail(`公共书壳超重: shell.css + core.js (.br) = ${(shellBytes / KB).toFixed(2)} KB（红线 ≤ 20 KB）`);
    weightFail++;
  } else if (shellBytes > 0) {
    pass(`公共书壳过磅通过: shell.css + core.js (.br) = ${(shellBytes / KB).toFixed(2)} KB / 20 KB`);
  }
  if (weightFail === 0) pass('构建产物 Brotli 预压缩与体积红线全部达标');
} else {
  warn('尚未生成 public/dist/manifest.json（M0/M1 运行构建后将自动启用过磅检查）');
}

console.log(`\n=== 门禁汇总：失败 ${failures} 项，警告 ${warnings} 项 ===`);
process.exit(failures > 0 ? 1 : 0);
