import fs from "node:fs";
import path from "node:path";

const ROOT_DIR = process.cwd();
const CONFIG_FILE = path.join(ROOT_DIR, "nav-config.json");
const OUTPUT_FILE = path.join(ROOT_DIR, "pages.json");

// 默认忽略的目录和文件
const DEFAULT_IGNORE = [
  ".git/",
  ".github/",
  "node_modules/",
  "index.html",
  "404.html"
];

function loadConfig() {
  if (!fs.existsSync(CONFIG_FILE)) {
    return { ignore: [], overrides: {}, extraLinks: [] };
  }
  const raw = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
  return {
    ignore: Array.isArray(raw.ignore) ? raw.ignore : [],
    overrides: raw.overrides || {},
    extraLinks: Array.isArray(raw.extraLinks) ? raw.extraLinks : []
  };
}

function decodeEntities(str) {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function extractMeta(html, relPath) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const metaTag = html.match(/<meta\s+[^>]*name=["']description["'][^>]*>/i);
  const descMatch = metaTag?.[0].match(/content=["']([^"']*)["']/i);

  const parts = relPath.split("/");
  const fileName = parts[parts.length - 1];
  const parentDir = parts.length > 1 ? parts[parts.length - 2] : "";

  const fallbackTitle =
    fileName.toLowerCase() === "index.html" && parentDir
      ? parentDir
      : fileName.replace(/\.html$/i, "");

  return {
    title: titleMatch ? decodeEntities(titleMatch[1].trim()) || fallbackTitle : fallbackTitle,
    desc: descMatch ? decodeEntities(descMatch[1].trim()) : ""
  };
}

function isIgnored(relPath, ignoreRules) {
  const normalized = relPath.replace(/^\/+/, "");
  return ignoreRules.some((rule) => {
    const cleanRule = rule.replace(/^\/+/, "");
    return cleanRule.endsWith("/")
      ? normalized.startsWith(cleanRule) || `${normalized}/` === cleanRule
      : normalized === cleanRule;
  });
}

function walk(dir, ignoreRules, results = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;

    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(ROOT_DIR, fullPath).split(path.sep).join("/");

    if (entry.isDirectory()) {
      if (!isIgnored(`${relPath}/`, ignoreRules)) {
        walk(fullPath, ignoreRules, results);
      }
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".html")) {
      if (!isIgnored(relPath, ignoreRules)) {
        results.push({ fullPath, relPath });
      }
    }
  }
  return results;
}

function main() {
  const config = loadConfig();
  const ignoreRules = [...DEFAULT_IGNORE, ...config.ignore];
  const files = walk(ROOT_DIR, ignoreRules);

  const scannedPages = files.map(({ fullPath, relPath }) => {
    const html = fs.readFileSync(fullPath, "utf8");
    const { title, desc } = extractMeta(html, relPath);
    const parts = relPath.split("/");
    const defaultCategory = parts.length > 1 ? parts.slice(0, -1).join(" / ") : "根目录";
    const override = config.overrides[relPath] || {};

    return {
      title: override.title || title,
      desc: override.desc ?? desc,
      category: override.category || defaultCategory,
      path: relPath,
      external: false
    };
  });

  const extraPages = config.extraLinks.map((item) => ({
    title: item.title,
    desc: item.desc || "",
    category: item.category || "外部链接",
    path: item.url,
    external: true
  }));

  const pages = [...scannedPages, ...extraPages].sort((a, b) =>
    a.category.localeCompare(b.category, "zh-CN") ||
    a.title.localeCompare(b.title, "zh-CN")
  );

  const output = {
    generatedAt: new Date().toISOString(),
    total: pages.length,
    pages
  };

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2), "utf8");
  console.log(`Generated pages.json with ${pages.length} entries.`);
}

main();