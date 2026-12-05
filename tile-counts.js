"use strict";

const tileNumber = new Intl.NumberFormat(document.documentElement.lang);
const directoryBadges = new Map();
const statisticsBadges = new Map();

for (const tile of document.querySelectorAll(".link-group li > a[href], .hero-apps[href]")) {
  const url = new URL(tile.href);
  const area = /^\/medienverzeichnis(?:\.en)?\.html$/.test(url.pathname) && url.origin === location.origin
    ? url.searchParams.get("bereich")
    : null;
  let badge = tile.querySelector(".tile-count");
  if (!badge) {
    badge = document.createElement("span");
    badge.className = "tile-count";
    tile.classList.add("has-tile-count");
    tile.append(badge);
  }
  if (tile.closest("[data-weather-sources]")) {
    badge.textContent = "1";
  } else if (tile.closest("#statistik")) statisticsBadges.set(url.pathname.replace(/(?:\.en)?\.html$/, ""), badge);
  else if (area) directoryBadges.set(area, badge);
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

function setStatistic(path, count) {
  const badge = statisticsBadges.get(path);
  if (badge) badge.textContent = tileNumber.format(count);
}

async function loadTileCounts() {
  const catalogue = await fetch("/medien-katalog.json", { cache: "no-cache" });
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
  return [...totals].reduce((sum, [area, count]) => sum + (area === "rss" ? 0 : count), 0);
}

async function loadFeedCount() {
  const response = await fetch("/rss-verzeichnis.json", { cache: "no-cache" });
  if (!response.ok) return;
  const publishers = await response.json();
  const total = publishers.reduce((sum, publisher) => sum +
    Object.values(publisher.rssSections ?? {}).flat().length, 0);
  const badge = directoryBadges.get("rss");
  if (badge) badge.textContent = tileNumber.format(total);
  return total;
}

if (directoryBadges.size || statisticsBadges.size) {
  Promise.all([loadTileCounts(), loadFeedCount()]).then(([catalog, feeds]) => {
    if (Number.isFinite(catalog) && Number.isFinite(feeds)) setStatistic("/statistik", catalog + feeds);
  }).catch(console.error);
}

async function loadTotalViews() {
  const config = await fetch("/traffic-service.json", {cache: "no-cache"});
  if (!config.ok) return;
  const {base, routeParameter} = await config.json();
  if (!base) return;
  const service = new URL(base, location.origin);
  if (service.protocol !== "https:" && service.origin !== location.origin) return;
  const url = routeParameter ? new URL(service) : new URL("summary", service);
  if (routeParameter) url.searchParams.set(routeParameter, "summary");
  const response = await fetch(url, {cache: "no-cache"});
  if (!response.ok) return;
  const rows = await response.json();
  const total = rows.reduce((sum, {count}) => sum + count, 0);
  if (Number.isFinite(total)) setStatistic("/statistik-zugriffe", total);
}

if (statisticsBadges.size) {
  if (statisticsBadges.has("/statistik-zugriffe")) loadTotalViews().catch(console.error);
  fetch("/webcam-standorte.json", { cache: "no-cache" }).then(async response => {
    if (!response.ok) return;
    setStatistic("/statistik-webcams", (await response.json()).length);
  }).catch(console.error);
  fetch("/app-katalog.json", { cache: "no-cache" }).then(r => r.json())
    .then(({ apps }) => setStatistic("/statistik-apps", apps.length)).catch(console.error);
  fetch("/vpn-server.html", { cache: "no-cache" }).then(r => r.text())
    .then(html => setStatistic("/statistik-vpn", new DOMParser().parseFromString(html, "text/html").querySelectorAll(".vpn-plan").length))
    .catch(console.error);
  Promise.all([
    fetch("/wetter-stationen.json", { cache: "no-cache" }).then(r => r.json()),
    fetch("https://raw.githubusercontent.com/Patavan/patavan.github.io/weather-stations/dwd-stationen.json", {
      signal: AbortSignal.timeout(3500),
    }).then(r => r.ok ? r.json() : null).catch(() => null),
  ]).then(([catalog, dwd]) => {
    if (dwd?.stations?.length && dwd.date >= (catalog.dwd?.date || "")) catalog.dwd = dwd;
    setStatistic("/statistik-wetter", Object.values(catalog).reduce((sum, provider) => sum + provider.stations.length, 0));
  }).catch(console.error);
}
