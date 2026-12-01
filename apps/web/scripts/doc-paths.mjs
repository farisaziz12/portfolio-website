#!/usr/bin/env node
/**
 * Fails when an agent or contributor doc names a repo path or a `pnpm` script that no longer exists.
 * Checks Markdown links, backticked paths from the repo root, and `pnpm <script>`
 * at the start of a code line. Run via `pnpm --filter web lint`.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DOCS = ['README.md', 'AGENTS.md', 'CLAUDE.md', 'docs/*.md', 'apps/*/README.md', 'apps/*/AGENTS.md', 'apps/*/CLAUDE.md', '.cursor/**/*.md', '.cursor/**/*.mdc'];
const ROOT_PATH = /^(apps|packages|docs|scripts|\.cursor|\.github)\//;
const PATTERN = /[*<>{}$]|\.\.\.|My[A-Z]|\.env/;
const PNPM_BUILTINS = new Set(['install', 'exec', 'add', 'run', 'dlx']);

const scriptsOf = (dir) => Object.keys(JSON.parse(readFileSync(join(ROOT, dir, 'package.json'), 'utf8')).scripts);
const rootScripts = scriptsOf('.');
const files = execFileSync('git', ['ls-files', '--', ...DOCS], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n');
const errors = [];
/** Paths may be written from the repo root or from the doc's own folder. */
const found = (file, path) => existsSync(join(ROOT, path)) || existsSync(join(ROOT, dirname(file), path));

for (const file of files.filter((f) => existsSync(join(ROOT, f)))) {
  const text = readFileSync(join(ROOT, file), 'utf8');
  const bad = (what) => errors.push(`${file}: ${what}`);

  for (const [, path] of text.matchAll(/`([^`\s]+)`/g)) {
    if (ROOT_PATH.test(path) && !PATTERN.test(path) && !found(file, path)) bad(`missing path \`${path}\``);
  }
  for (const [, href] of text.matchAll(/\]\(([^)#\s]+)[^)]*\)/g)) {
    if (!/^(https?:|\/|data:|\.{3})/.test(href) && !existsSync(join(ROOT, dirname(file), href))) bad(`broken link ${href}`);
  }
  const workspace = file.startsWith('apps/') ? scriptsOf(file.split('/').slice(0, 2).join('/')) : [];
  for (const [, script] of text.matchAll(/^(?:[A-Z_]+=\S+ )?pnpm ([a-z][\w:-]*)/gm)) {
    if (!PNPM_BUILTINS.has(script) && !rootScripts.includes(script) && !workspace.includes(script)) bad(`no script "pnpm ${script}"`);
  }
}

if (errors.length) {
  console.error(`Docs point at things that do not exist:\n${errors.map((e) => `  ${e}`).join('\n')}`);
  process.exit(1);
}
console.log('✓ Docs: every path, link and pnpm script exists');
