#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

const PUBLIC_TEXT_EXTENSIONS = new Set([
  ".html",
  ".txt",
  ".md",
  ".svg",
  ".json",
  ".webmanifest",
]);

const BINARY_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".ico",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".eot",
  ".epub",
  ".pdf",
  ".zip",
  ".gz",
]);

// Exact relative POSIX paths intentionally emitting em dashes in citations
// and unit tests asserting that output.
const COPY_ALLOWLIST = new Set([
  "src/lib/export-markdown.ts",
  "tests/export-markdown.test.ts",
  "tests/reader-enhancements.test.ts",
]);

// Pre-existing <header> or <footer> hits in legacy pages prior to Phase 2.5
// retirement would go here if any existed on main (none found in Phase 0.3).
const PRE_EXISTING_MARKUP_ALLOWLIST = new Set([]);

const EMOJI_REGEX = /\p{Extended_Pictographic}/u;
const MARKUP_TAG_REGEX = /<(header|footer)\b/i;

function toPosixRelative(absPath) {
  return path.relative(ROOT, absPath).split(path.sep).join("/");
}

function walkFiles(relDir, options = {}) {
  const {
    excludePrefixes = [],
    allowedExtensions = null,
  } = options;
  const startDir = path.join(ROOT, relDir);
  if (!fs.existsSync(startDir)) return [];

  const results = [];
  const stack = [startDir];

  while (stack.length > 0) {
    const current = stack.pop();
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const absPath = path.join(current, entry.name);
      const relPath = toPosixRelative(absPath);

      if (excludePrefixes.some((prefix) => relPath === prefix || relPath.startsWith(prefix + "/"))) {
        continue;
      }

      if (entry.isDirectory()) {
        stack.push(absPath);
        continue;
      }

      if (!entry.isFile()) continue;

      const ext = path.extname(entry.name).toLowerCase();
      if (BINARY_EXTENSIONS.has(ext)) continue;
      if (allowedExtensions && !allowedExtensions.has(ext)) continue;

      results.push({ absPath, relPath });
    }
  }

  results.sort((a, b) => a.relPath.localeCompare(b.relPath));
  return results;
}

function isLikelyBinary(buffer) {
  const checkLength = Math.min(buffer.length, 8192);
  for (let i = 0; i < checkLength; i += 1) {
    if (buffer[i] === 0) return true;
  }
  return false;
}

function collectTargets() {
  return [
    ...walkFiles("src"),
    ...walkFiles("public", { allowedExtensions: PUBLIC_TEXT_EXTENSIONS }),
    ...walkFiles("tests"),
    ...walkFiles("docs/redesign", {
      excludePrefixes: ["docs/redesign/logs", "docs/redesign/shots"],
    }),
  ];
}

function scanFile({ absPath, relPath }) {
  const raw = fs.readFileSync(absPath);
  if (isLikelyBinary(raw)) {
    return { skippedBinary: true, violations: [] };
  }

  const text = raw.toString("utf8");
  const lines = text.split(/\r?\n/);
  const violations = [];

  const isCopyAllowlisted = COPY_ALLOWLIST.has(relPath);
  const checkMarkup =
    (relPath.startsWith("src/app/") || relPath.startsWith("src/components/")) &&
    !PRE_EXISTING_MARKUP_ALLOWLIST.has(relPath);

  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx];
    const lineNumber = idx + 1;

    if (!isCopyAllowlisted) {
      const emCol = line.indexOf("\u2014");
      if (emCol !== -1) {
        violations.push({
          relPath,
          line: lineNumber,
          col: emCol + 1,
          rule: "no-em-dash",
          message: "Disallowed em dash (U+2014)",
        });
      }

      const enCol = line.indexOf("\u2013");
      if (enCol !== -1) {
        violations.push({
          relPath,
          line: lineNumber,
          col: enCol + 1,
          rule: "no-en-dash",
          message: "Disallowed en dash (U+2013)",
        });
      }

      const emojiMatch = EMOJI_REGEX.exec(line);
      if (emojiMatch) {
        violations.push({
          relPath,
          line: lineNumber,
          col: emojiMatch.index + 1,
          rule: "no-emoji",
          message: `Disallowed emoji character (${emojiMatch[0]})`,
        });
      }
    }

    if (checkMarkup) {
      const tagMatch = MARKUP_TAG_REGEX.exec(line);
      if (tagMatch) {
        violations.push({
          relPath,
          line: lineNumber,
          col: tagMatch.index + 1,
          rule: "no-header-footer-tag",
          message: `Disallowed <${tagMatch[1].toLowerCase()}> element in app or components`,
        });
      }
    }
  }

  return { skippedBinary: false, violations };
}

function main() {
  const targets = collectTargets();
  const allViolations = [];
  let scannedCount = 0;

  for (const target of targets) {
    const result = scanFile(target);
    if (!result.skippedBinary) {
      scannedCount += 1;
      allViolations.push(...result.violations);
    }
  }

  if (allViolations.length > 0) {
    console.error(
      `guard-copy: FAILED (${allViolations.length} violation(s) across ${scannedCount} scanned files)`
    );
    for (const v of allViolations) {
      console.error(`  ${v.relPath}:${v.line}:${v.col} [${v.rule}] ${v.message}`);
    }
    process.exit(1);
  }

  console.log(
    `guard-copy: OK (${scannedCount} files scanned, ${COPY_ALLOWLIST.size} allowlisted paths)`
  );
}

main();
