#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";

const DEFAULT_TOKENS_PATH = path.join(process.cwd(), "scripts", "contrast-tokens.json");

function parseHexColor(value) {
  const hex = value.slice(1);
  if (hex.length === 3) {
    return {
      r: parseInt(hex[0] + hex[0], 16),
      g: parseInt(hex[1] + hex[1], 16),
      b: parseInt(hex[2] + hex[2], 16),
      a: 1,
    };
  }
  if (hex.length === 6) {
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
      a: 1,
    };
  }
  if (hex.length === 8) {
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
      a: parseInt(hex.slice(6, 8), 16) / 255,
    };
  }
  throw new Error(`Unsupported hex color format: ${value}`);
}

function parseRgbColor(value) {
  const match = value.match(
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*[,/]\s*([0-9]*\.?[0-9]+%?))?\s*\)$/i
  );
  if (!match) {
    throw new Error(`Unsupported rgb() color format: ${value}`);
  }
  const r = Number(match[1]);
  const g = Number(match[2]);
  const b = Number(match[3]);
  if (r > 255 || g > 255 || b > 255) {
    throw new Error(`RGB channel out of range in color: ${value}`);
  }
  let a = 1;
  if (match[4] !== undefined) {
    a = match[4].endsWith("%")
      ? Number(match[4].slice(0, -1)) / 100
      : Number(match[4]);
    if (Number.isNaN(a) || a < 0 || a > 1) {
      throw new Error(`Alpha out of range in color: ${value}`);
    }
  }
  return { r, g, b, a };
}

export function parseColor(input) {
  if (typeof input !== "string") {
    throw new Error(`Color must be a string, got ${typeof input}`);
  }
  const trimmed = input.trim();
  if (trimmed.startsWith("#")) {
    return parseHexColor(trimmed);
  }
  if (/^rgba?\(/i.test(trimmed)) {
    return parseRgbColor(trimmed);
  }
  throw new Error(`Unsupported color syntax: ${input}`);
}

function compositeOver(fg, bg) {
  if (bg.a < 1) {
    throw new Error("Background color must be opaque for WCAG contrast evaluation");
  }
  if (fg.a >= 1) return fg;
  const inv = 1 - fg.a;
  return {
    r: fg.r * fg.a + bg.r * inv,
    g: fg.g * fg.a + bg.g * inv,
    b: fg.b * fg.a + bg.b * inv,
    a: 1,
  };
}

function srgbToLinear(channel8Bit) {
  const srgb = channel8Bit / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(rgb) {
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(fgInput, bgInput) {
  const bg = parseColor(bgInput);
  const fg = compositeOver(parseColor(fgInput), bg);
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function resolveArgs(argv) {
  let filePath = DEFAULT_TOKENS_PATH;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--file" && argv[i + 1]) {
      filePath = path.resolve(process.cwd(), argv[i + 1]);
      i += 1;
    }
  }
  return { filePath };
}

function main() {
  const { filePath } = resolveArgs(process.argv.slice(2));
  if (!fs.existsSync(filePath)) {
    console.error(`contrast-check: token map not found at ${filePath}`);
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
  if (!raw || !Array.isArray(raw.pairs) || raw.pairs.length === 0) {
    console.error("contrast-check: token map must contain a non-empty 'pairs' array");
    process.exit(1);
  }

  const failures = [];
  for (const pair of raw.pairs) {
    if (!pair.name || !pair.fg || !pair.bg || typeof pair.minRatio !== "number") {
      console.error(`contrast-check: malformed pair entry: ${JSON.stringify(pair)}`);
      process.exit(1);
    }

    const ratio = contrastRatio(pair.fg, pair.bg);
    const passed = ratio >= pair.minRatio;
    const status = passed ? "PASS" : "FAIL";
    const line = `  ${status}  ${pair.name}: ${ratio.toFixed(2)}:1 (min ${pair.minRatio.toFixed(1)}:1) [${pair.fg} on ${pair.bg}]`;
    if (passed) {
      console.log(line);
    } else {
      console.error(line);
      failures.push({ ...pair, ratio });
    }
  }

  if (failures.length > 0) {
    console.error(
      `contrast-check: FAILED (${failures.length} of ${raw.pairs.length} pairs below threshold)`
    );
    process.exit(1);
  }

  console.log(`contrast-check: OK (${raw.pairs.length} pairs passed WCAG thresholds)`);
}

main();
