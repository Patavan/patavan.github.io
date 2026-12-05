"use strict";

const tileNumber = new Intl.NumberFormat(document.documentElement.lang);
const directoryBadges = new Map();

for (const tile of document.querySelectorAll(".link-group li > a[href], .hero-apps[href]")) {
  const url = new URL(tile.href);
  const area = /^\/medienverzeichnis(?:\.en)?\.html$/.test(url.pathname) && url.origin === location.origin
    ? url.searchParams.get("bereich")
    : null;
  const badge = document.createElement("span");
  badge.className = "tile-count";
  tile.classList.add("has-tile-count");
  tile.append(badge);
  if (area) directoryBadges.set(area, badge);
  else if (tile.classList.contains("telly-source")) loadTellyCount(url, badge).catch(console.error);
  else badge.textContent = "1";
}

async function loadTellyCount(url, badge) {
  const response = await fetch(url);
  if (!response.ok) return;
  const page = new DOMParser().parseFromString(await response.text(), "text/html");
  const rows = page.querySelectorAll("ul.channel-status[data-media] > li[data-name]");
  if (rows.length) badge.textContent = tileNumber.format(rows.length);
}

async function loadTileCounts() {
  const catalogue = await fetch("/medien-katalog.json?v=source-import");
  if (!catalogue.ok) return;
  const { entries } = await catalogue.json();
  const totals = new Map();
  for (const entry of entries) {
    for (const area of Object.keys(entry.areas)) {
      totals.set(area, (totals.get(area) ?? 0) + 1);
    }
  }
  for (const [area, badge] of directoryBadges) {
    if (area !== "rss") badge.textContent = tileNumber.format(totals.get(area) ?? 0);
  }
}

async function loadFeedCount() {
  const response = await fetch("/rss-verzeichnis.json?v=news-tech-feeds");
  if (!response.ok) return;
  const publishers = await response.json();
  const total = publishers.reduce((sum, publisher) => sum +
    Object.values(publisher.rssSections ?? {}).flat().length, 0);
  directoryBadges.get("rss").textContent = tileNumber.format(total);
}

if (directoryBadges.size) loadTileCounts().catch(console.error);
if (directoryBadges.has("rss")) loadFeedCount().catch(console.error);
