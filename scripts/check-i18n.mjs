#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const I18N_FILE = path.join(ROOT_DIR, 'src', 'lib', 'i18n.ts');
const SRC_DIR = path.join(ROOT_DIR, 'src');
const PORTAL_DIR = path.join(SRC_DIR, 'components', 'portal');

const BRAND_AND_GLOSSARY_EXACT = new Set([
  'digihust',
  'blog',
  'portal',
  'email',
  'github',
  'linkedin',
  'whatsapp',
  'calendly',
  'ui/ux',
  'devops',
  'saas',
  'nda',
  'faq',
  'faqs',
  'seo',
  'api',
  'bi',
  'gdpr',
]);

function parseArgs(argv) {
  let langFilter = null;
  let jsonMode = false;
  let strictMode = false;

  for (const arg of argv) {
    if (arg === '--json') {
      jsonMode = true;
    } else if (arg === '--strict') {
      strictMode = true;
    } else if (arg.startsWith('--lang=')) {
      langFilter = arg.slice('--lang='.length).trim();
    } else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/check-i18n.mjs [--lang=<code>] [--json] [--strict]');
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${arg}`);
      process.exit(1);
    }
  }

  return { langFilter, jsonMode, strictMode };
}

function loadI18nModule() {
  const source = fs.readFileSync(I18N_FILE, 'utf8');
  const transpiled = ts.transpileModule(source, {
    fileName: I18N_FILE,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  });

  const exportsObj = {};
  const moduleObj = { exports: exportsObj };
  const context = vm.createContext({
    exports: exportsObj,
    module: moduleObj,
    console,
  });

  vm.runInNewContext(transpiled.outputText, context, { filename: 'i18n.ts' });
  const mod = moduleObj.exports;

  if (!mod || !Array.isArray(mod.LANGUAGES) || !mod.TRANSLATIONS || !mod.TRANSLATIONS.en) {
    throw new Error('Failed to extract LANGUAGES and TRANSLATIONS.en from src/lib/i18n.ts');
  }

  return { LANGUAGES: mod.LANGUAGES, TRANSLATIONS: mod.TRANSLATIONS };
}

function getKeyPrefix(key) {
  const idxUnderscore = key.indexOf('_');
  const idxDot = key.indexOf('.');
  let idx = -1;
  if (idxUnderscore !== -1 && idxDot !== -1) {
    idx = Math.min(idxUnderscore, idxDot);
  } else {
    idx = Math.max(idxUnderscore, idxDot);
  }
  return idx > 0 ? key.slice(0, idx) : '(none)';
}

function groupByPrefix(keys) {
  const groups = new Map();
  for (const key of keys) {
    const prefix = getKeyPrefix(key);
    if (!groups.has(prefix)) groups.set(prefix, []);
    groups.get(prefix).push(key);
  }
  return Array.from(groups.entries())
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .map(([prefix, items]) => ({ prefix, count: items.length, keys: items }));
}

function extractPlaceholders(str) {
  const matches = str.match(/\{([a-zA-Z0-9_.-]+)\}/g);
  if (!matches) return [];
  return Array.from(new Set(matches)).sort();
}

function isIgnorableIdenticalValue(value) {
  const trimmed = value.trim();
  if (trimmed.length <= 3) return true;
  if (/^[\d\s.,+%$€£:/-]+$/.test(trimmed)) return true;
  if (BRAND_AND_GLOSSARY_EXACT.has(trimmed.toLowerCase())) return true;
  return false;
}

function collectSourceFiles(dir, files = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (fullPath === PORTAL_DIR) continue;
    if (entry.isDirectory()) {
      collectSourceFiles(fullPath, files);
    } else if (entry.isFile() && /\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

function scanSourceLiteralKeys(enDict) {
  const files = collectSourceFiles(SRC_DIR);
  const literalRefs = new Map();
  const callRegex = /(?:^|[^a-zA-Z0-9_$])t\(\s*(['"`])([a-zA-Z0-9_.-]+)\1/gm;

  for (const filePath of files) {
    const content = fs.readFileSync(filePath, 'utf8');
    const relPath = path.relative(ROOT_DIR, filePath).replace(/\\/g, '/');
    const lines = content.split(/\r?\n/);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      callRegex.lastIndex = 0;
      let match;
      while ((match = callRegex.exec(line)) !== null) {
        const key = match[2];
        if (!literalRefs.has(key)) literalRefs.set(key, []);
        literalRefs.get(key).push({ file: relPath, line: i + 1 });
      }
    }
  }

  const missingInEn = [];
  for (const [key, locations] of Array.from(literalRefs.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
    if (!Object.prototype.hasOwnProperty.call(enDict, key)) {
      missingInEn.push({ key, locations });
    }
  }

  const enKeys = Object.keys(enDict);
  const unreferencedKeys = enKeys.filter((key) => !literalRefs.has(key));
  const unreferencedByPrefix = groupByPrefix(unreferencedKeys).map(({ prefix, count }) => ({
    prefix,
    count,
  }));

  return {
    scannedFiles: files.length,
    uniqueLiteralKeysInCode: literalRefs.size,
    missingInEn,
    unreferencedInCode: {
      total: unreferencedKeys.length,
      byPrefix: unreferencedByPrefix,
      examples: unreferencedKeys.slice(0, 20),
    },
  };
}

function analyzeLanguage(code, label, enDict, langDict) {
  const enKeys = Object.keys(enDict);
  const langKeys = Object.keys(langDict || {});
  const missingKeys = [];
  const emptyValues = [];
  const possiblyUntranslated = [];
  const placeholderMismatches = [];
  const longStrings = [];

  for (const key of enKeys) {
    const enVal = enDict[key];
    if (!langDict || !Object.prototype.hasOwnProperty.call(langDict, key)) {
      missingKeys.push(key);
      continue;
    }

    const val = langDict[key];
    if (typeof val !== 'string' || val === '') {
      emptyValues.push(key);
      continue;
    }

    if (val === enVal && !isIgnorableIdenticalValue(enVal)) {
      possiblyUntranslated.push({ key, value: val });
    }

    const enPlaceholders = extractPlaceholders(enVal);
    const langPlaceholders = extractPlaceholders(val);
    const missingPlaceholders = enPlaceholders.filter((p) => !langPlaceholders.includes(p));
    const extraPlaceholders = langPlaceholders.filter((p) => !enPlaceholders.includes(p));
    if (missingPlaceholders.length > 0 || extraPlaceholders.length > 0) {
      placeholderMismatches.push({
        key,
        missingPlaceholders,
        extraPlaceholders,
      });
    }

    if (enVal.length > 0 && enVal.length <= 40 && val.length > 1.6 * enVal.length) {
      longStrings.push({
        key,
        enLength: enVal.length,
        langLength: val.length,
        ratio: Number((val.length / enVal.length).toFixed(2)),
        en: enVal,
        value: val,
      });
    }
  }

  const extraKeys = langKeys.filter((key) => !Object.prototype.hasOwnProperty.call(enDict, key));
  const coveredCount = enKeys.length - missingKeys.length;
  const coveragePercent = enKeys.length > 0 ? Number(((coveredCount / enKeys.length) * 100).toFixed(1)) : 100;

  return {
    code,
    label,
    englishKeyCount: enKeys.length,
    totalKeysInLanguage: langKeys.length,
    coveredCount,
    coveragePercent,
    missingCount: missingKeys.length,
    missingKeys,
    missingByPrefix: groupByPrefix(missingKeys),
    extraKeys,
    emptyValues,
    possiblyUntranslated,
    placeholderMismatches,
    longStrings,
  };
}

function printHumanReport(report) {
  console.log(`i18n Coverage Check (reference: en = ${report.reference.keyCount} keys)`);
  console.log('='.repeat(68));

  for (const lang of report.languages) {
    console.log(
      `\n[${lang.code}] ${lang.label} — ${lang.coveredCount}/${lang.englishKeyCount} (${lang.coveragePercent}%) | total defined: ${lang.totalKeysInLanguage}`
    );

    if (lang.missingCount > 0) {
      const prefixSummary = lang.missingByPrefix.map((g) => `${g.prefix}: ${g.count}`).join(', ');
      console.log(`  Missing keys (${lang.missingCount}): ${prefixSummary}`);
      for (const group of lang.missingByPrefix) {
        console.log(`    - ${group.prefix} (${group.count}): ${group.keys.join(', ')}`);
      }
    } else {
      console.log('  Missing keys: 0');
    }

    console.log(
      `  Extra keys (not in en): ${lang.extraKeys.length}${lang.extraKeys.length ? ` -> ${lang.extraKeys.join(', ')}` : ''}`
    );
    console.log(
      `  Empty values (""): ${lang.emptyValues.length}${lang.emptyValues.length ? ` -> ${lang.emptyValues.join(', ')}` : ''}`
    );

    if (lang.possiblyUntranslated.length > 0) {
      console.log(`  Possibly untranslated (identical to en, ${lang.possiblyUntranslated.length}):`);
      for (const item of lang.possiblyUntranslated) {
        console.log(`    - ${item.key}: "${item.value}"`);
      }
    } else {
      console.log('  Possibly untranslated: 0');
    }

    if (lang.placeholderMismatches.length > 0) {
      console.log(`  Placeholder mismatches (${lang.placeholderMismatches.length}):`);
      for (const item of lang.placeholderMismatches) {
        console.log(
          `    - ${item.key} (missing: [${item.missingPlaceholders.join(', ')}], extra: [${item.extraPlaceholders.join(', ')}])`
        );
      }
    } else {
      console.log('  Placeholder mismatches: 0');
    }

    if (lang.longStrings.length > 0) {
      console.log(`  Long translations (>1.6x en where en <= 40 chars, ${lang.longStrings.length}):`);
      for (const item of lang.longStrings) {
        console.log(
          `    - ${item.key} (${item.enLength} -> ${item.langLength}, ${item.ratio}x): "${item.en}" -> "${item.value}"`
        );
      }
    } else {
      console.log('  Long translations (>1.6x en where en <= 40 chars): 0');
    }
  }

  console.log('\nCode Scan (src/ excluding src/components/portal)');
  console.log('='.repeat(68));
  console.log(
    `  Scanned ${report.codeScan.scannedFiles} files; found ${report.codeScan.uniqueLiteralKeysInCode} unique literal t('...') keys.`
  );

  if (report.codeScan.missingInEn.length > 0) {
    console.log(`  Literal keys missing from TRANSLATIONS.en (${report.codeScan.missingInEn.length}):`);
    for (const item of report.codeScan.missingInEn) {
      const locs = item.locations.map((l) => `${l.file}:${l.line}`).join(', ');
      console.log(`    - ${item.key} (${locs})`);
    }
  } else {
    console.log('  Literal keys missing from TRANSLATIONS.en: 0');
  }

  console.log(
    `  en keys never referenced literally in code (${report.codeScan.unreferencedInCode.total}) — note: dynamic t(var) calls such as hero/service keys are excluded from literal matching:`
  );
  if (report.codeScan.unreferencedInCode.byPrefix.length > 0) {
    const prefixLine = report.codeScan.unreferencedInCode.byPrefix
      .map((g) => `${g.prefix}: ${g.count}`)
      .join(', ');
    console.log(`    By prefix: ${prefixLine}`);
    console.log(`    First 20 examples: ${report.codeScan.unreferencedInCode.examples.join(', ')}`);
  }
}

function main() {
  const { langFilter, jsonMode, strictMode } = parseArgs(process.argv.slice(2));
  const { LANGUAGES, TRANSLATIONS } = loadI18nModule();
  const enDict = TRANSLATIONS.en;

  const validCodes = LANGUAGES.map((l) => l.code);
  if (langFilter && !validCodes.includes(langFilter)) {
    console.error(`Unknown language "${langFilter}". Available languages: ${validCodes.join(', ')}`);
    process.exit(1);
  }

  const targetLanguages = LANGUAGES.filter((l) => l.code !== 'en').filter(
    (l) => !langFilter || l.code === langFilter
  );

  const languagesReport = targetLanguages.map((l) =>
    analyzeLanguage(l.code, l.label, enDict, TRANSLATIONS[l.code] || {})
  );

  const codeScan = scanSourceLiteralKeys(enDict);

  const report = {
    reference: {
      code: 'en',
      keyCount: Object.keys(enDict).length,
    },
    filter: langFilter,
    languages: languagesReport,
    codeScan,
  };

  if (jsonMode) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printHumanReport(report);
  }

  if (strictMode) {
    const hasStrictFailure = languagesReport.some(
      (lang) => lang.missingCount > 0 || lang.placeholderMismatches.length > 0
    );
    if (hasStrictFailure) {
      process.exit(1);
    }
  }
}

main();
