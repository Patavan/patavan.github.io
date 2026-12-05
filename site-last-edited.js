"use strict";

(async () => {
  const request = await fetch("/site-last-edited.json", {cache: "no-cache"});
  if (!request.ok) return;
  const {pages, links} = await request.json();
  const current = new URL(location.href);
  const ownStamp = pageStamp(current);
  const {t} = (await window.moFeatureTranslation) ?? {
    t: (de, en) => document.documentElement.lang.startsWith("en") ? en : de,
  };
  const home = /^\/(?:index(?:\.en)?\.html)?$/.test(current.pathname);
  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = "/site-last-edited.css?v=1";
  document.head.append(stylesheet);

  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin", calendar: "gregory", numberingSystem: "latn",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });

  function pageStamp(url) {
    const area = url.searchParams.get("bereich");
    return (area ? pages[url.pathname + "?bereich=" + area] : null) || pages[url.pathname];
  }

  function writeTime(target, stamp, label) {
    if (!stamp) return false;
    const date = new Date(stamp);
    if (!Number.isFinite(date.getTime())) return false;
    const {year, month, day, hour, minute} = Object.fromEntries(
      formatter.formatToParts(date).map(({type, value}) => [type, value])
    );
    target.dateTime = date.toISOString();
    target.textContent = `${year}/${month}/${day}-${hour}:${minute}`;
    target.title = label;
    target.setAttribute("aria-label", `${label}: ${target.textContent}`);
    return true;
  }

  const pageLabel = t("Zuletzt bearbeitet, Berliner Zeit", "Last edited, Berlin time");
  const linkLabel = t("Link bei uns zuletzt bearbeitet, Berliner Zeit", "Link last edited on our site, Berlin time");
  const siteBadge = document.createElement("time");
  siteBadge.className = "site-edited-badge";
  if (writeTime(siteBadge, ownStamp, pageLabel)) {
    if (home) {
      const account = document.querySelector("#account-preview-open");
      if (account) {
        siteBadge.classList.add("site-edited-home");
        account.before(siteBadge);
      }
    } else {
      const footer = document.querySelector(".site-footer");
      if (footer) {
        const bottom = document.querySelector(".page-nav-bottom");
        const row = bottom && bottom.nextElementSibling === footer ? bottom : document.createElement("div");
        row.classList.add("site-edited-row");
        row.append(siteBadge);
        if (!row.isConnected) footer.before(row);
      }
    }
  }

  const navigationTiles = [
    ".link-group li > a[href]", ".hero-apps[href]", ".home-traffic[href]", ".directory-cards > li > a[href]",
    ".platform li > a[href]", ".support-links > a[href]", ".purchase-links > a[href]",
  ];
  const contentTiles = [
    ".about-card", ".ideas-card", ".support-panel", ".access-panel",
    ".vpn-country-card", ".stats-totals > div", ".traffic-overview-card",
  ];
  const selector = [...navigationTiles, ...contentTiles].join(", ");
  const rendered = new WeakSet();

  function labelTile(tile) {
    if (rendered.has(tile)) return;
    const destination = tile.matches("a[href]") ? tile : tile.querySelector("[data-vpn-country-link], h3 a[href]");
    const url = destination?.href ? new URL(destination.href, current) : null;
    const external = url && url.origin !== current.origin && ["http:", "https:"].includes(url.protocol);
    const stamp = external ? links[current.pathname === "/" ? "/index.html" : current.pathname]?.[url.href] || ownStamp :
      url && url.origin === current.origin ? pageStamp(url) || ownStamp : ownStamp;
    const existing = tile.querySelector(":scope > .tile-edited");
    const time = existing || document.createElement("time");
    time.className = "tile-edited";
    if (!writeTime(time, stamp, external ? linkLabel : pageLabel)) return;
    const originalPadding = parseFloat(getComputedStyle(tile).paddingBlockEnd);
    tile.style.paddingBlockEnd = `${Math.max(20, originalPadding || 0)}px`;
    tile.classList.add("site-edited-tile");
    if (!existing && tile.parentElement?.matches("dl")) {
      const row = document.createElement("dd");
      row.className = "site-edited-term";
      row.append(time);
      tile.append(row);
    } else if (!existing) {
      tile.append(time);
    }
    rendered.add(tile);
  }

  function scan(root) {
    if (root instanceof Element && root.matches(selector)) labelTile(root);
    for (const tile of root.querySelectorAll(selector)) labelTile(tile);
  }

  const main = document.querySelector("main");
  if (!main) return;
  scan(main);
  document.addEventListener("mo-app-catalog-rendered", () => scan(main));
  const observer = new MutationObserver(records => {
    for (const mutation of records) {
      for (const node of mutation.addedNodes) {
        if (node instanceof Element && !node.matches(".tile-edited")) scan(node);
      }
    }
  });
  for (const area of main.querySelectorAll("[data-overview-charts], #traffic-country-bars")) {
    observer.observe(area, {childList: true, subtree: true});
  }
})().catch(console.error);
