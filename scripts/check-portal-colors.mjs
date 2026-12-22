import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

const TARGET_PATHS = [
  'src/components/portal',
  'src/components/dashboard',
  'src/components/common/ToastContainer.tsx',
];

const EXCLUDED_FILES = new Set([
  // Single source of truth for the portal dark palette
  'src/components/portal/ui/portal-palette.css',
]);

// Explicit documented allow-list for intentional non-dark-theme or print/shadow literals
const ALLOW_LINE_PATTERNS = [
  // Neutral black rgba backdrop/drop-shadow & hairline inset highlight in CSS shadows
  /rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\.\d+\s*\)/,
  /rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*0\.0[1-9]\s*\)/,
  // PDF certificate print ink hexes consumed by pdf-lib (not CSS UI styling)
  /color:\s*['"]#[0-9a-fA-F]{6}['"]/,
  /useState<string>\('#022B3A'\)/,
];

const COLOR_RE =
  /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]+\)|hsla?\([^)]+\)|\b(?:bg|text|border|ring|from|to|via|fill|stroke|accent)-(?:slate|gray|zinc|neutral|stone|sky|cyan|teal|emerald|green|amber|yellow|orange|rose|red|indigo|blue|violet|purple|pink|fuchsia|breeze-sky)-(?:\d{2,3}(?:\/\d+)?)\b|\b(?:bg|text|border|ring|from|to|via|fill|stroke|accent)-\[#[^\]]+\]/g;

function collectFiles(relPath, out) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) return;
  const stat = fs.statSync(full);
  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(full)) {
      collectFiles(path.posix.join(relPath, entry), out);
    }
    return;
  }
  if (!/\.(ts|tsx|css)$/.test(relPath)) return;
  if (EXCLUDED_FILES.has(relPath.replace(/\\/g, '/'))) return;
  out.push(relPath.replace(/\\/g, '/'));
}

function isCommentOnlyLine(trimmed, inBlockComment) {
  if (inBlockComment) return true;
  return trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*');
}

function scanFile(relPath) {
  const content = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
  const lines = content.split(/\r?\n/);
  const offenders = [];

  let inBlockComment = false;
  let inLightTokenBlock = false;
  let lightBraceDepth = 0;

  // In ToastContainer.tsx, allow the non-portal public website toast styling block (lines before portal branch)
  let inPublicToastBlock = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();

    // In ToastContainer.tsx, public-site toast branch (!isPortal) stays untouched
    if (relPath === 'src/components/common/ToastContainer.tsx') {
      if (trimmed.includes('/* @public-toast-start */')) {
        inPublicToastBlock = true;
        continue;
      }
      if (trimmed.includes('/* @public-toast-end */')) {
        inPublicToastBlock = false;
        continue;
      }
      if (inPublicToastBlock) continue;
    }

    if (trimmed.includes('/*')) inBlockComment = true;
    if (isCommentOnlyLine(trimmed, inBlockComment)) {
      if (trimmed.includes('*/')) inBlockComment = false;
      continue;
    }
    if (trimmed.includes('*/')) inBlockComment = false;

    // Skip light-theme CSS rule blocks inside tokens.css so light mode stays untouched
    if (relPath === 'src/components/portal/ui/tokens.css') {
      if (!inLightTokenBlock && /^html(?:\[data-theme="light"\]|\.light)\b/.test(trimmed)) {
        inLightTokenBlock = true;
        lightBraceDepth = 0;
      }
      if (inLightTokenBlock) {
        for (const ch of line) {
          if (ch === '{') lightBraceDepth += 1;
          else if (ch === '}') lightBraceDepth -= 1;
        }
        if (lightBraceDepth <= 0 && line.includes('}')) {
          inLightTokenBlock = false;
        }
        continue;
      }
    }

    // Strip allow-listed fragments from a copy of the line before testing
    let testLine = line;
    for (const allowRe of ALLOW_LINE_PATTERNS) {
      testLine = testLine.replace(new RegExp(allowRe.source, 'g'), '');
    }

    const matches = testLine.match(COLOR_RE);
    if (matches) {
      for (const value of matches) {
        offenders.push(`${relPath}:${i + 1}:${value}`);
      }
    }
  }

  return offenders;
}

const files = [];
for (const target of TARGET_PATHS) {
  collectFiles(target, files);
}

const allOffenders = [];
for (const f of files.sort()) {
  allOffenders.push(...scanFile(f));
}

if (allOffenders.length > 0) {
  for (const hit of allOffenders) {
    console.log(hit);
  }
  console.error(`\nFound ${allOffenders.length} hard-coded color reference(s) outside portal-palette.css.`);
  process.exit(1);
}

console.log(`check:portal-colors passed (${files.length} portal/dashboard files scanned, 0 offenders).`);
