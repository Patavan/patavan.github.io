"use strict";

const inventory = document.querySelector("[data-inventory]");
const language = document.documentElement.lang;
const number = new Intl.NumberFormat(language);

async function fetchInventory(path, format) {
  const response = await fetch(path, { cache: "no-cache" });
  if (!response.ok) throw new Error(`Inventory unavailable: ${path}`);
  return response[format]();
}

function makeInventoryList(title, rows) {
  const section = document.createElement("details");
  section.className = "stats-detail";
  const summary = document.createElement("summary");
  summary.textContent = `${title} · ${number.format(rows.length)}`;
  const list = document.createElement("ul");
  for (const { label, href, note } of rows) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.textContent = label;
    link.href = href;
    item.append(link);
    if (note) {
      const description = document.createElement("span");
      description.textContent = note;
      item.append(description);
    }
    list.append(item);
  }
  section.append(summary, list);
  return section;
}

const weatherStationSources = {
  dwd: { url: "https://geoportal.dwd.de/", label: ["Messnetz im DWD-Geoportal", "DWD observation network"], },
  "geosphere-austria": { url: "https://www.geosphere.at/de/daten/datengrundlage/messnetze", label: ["Messnetze und Stationsbestand", "Observation networks and station count"], count: 280 },
  holfuy: { url: "https://holfuy.com/en/support/find-holfuy-station-id", label: ["Holfuy-Station finden", "Find a Holfuy station"] },
};

async function updateInventory() {
  const source = inventory.dataset.source;
  if (inventory.dataset.inventory === "apps") {
    const { apps } = await fetchInventory(source, "json");
    inventory.querySelector("[data-total]").textContent = number.format(apps.length);
    const details = inventory.querySelector("[data-inventory-details]");
    const sortedApps = [...apps].sort((a, b) => a.name.localeCompare(b.name, language));
    const appRows = records => records.map(app => ({
      label: app.name, href: app.storeURL, note: app.platforms.join(" · "),
    }));
    details.append(makeInventoryList(statsEnglish ? "All apps" : "Alle Apps", appRows(sortedApps)));
    const rows = [...inventory.querySelectorAll("[data-platform]")].map(cell => {
      const platform = cell.dataset.platform;
      const available = sortedApps.filter(app => app.platforms.includes(platform));
      cell.textContent = number.format(available.length);
      const group = makeInventoryList(platform, appRows(available));
      group.id = `apps-${platform.toLowerCase()}`;
      details.append(group);
      return { label: platform, count: available.length, href: `#${group.id}` };
    });
    renderStatisticsCharts(inventory, rows, statsEnglish ? "Share of platform listings (apps can count more than once)" : "Anteile an Plattform-Zuordnungen (Apps können mehrfach zählen)");
    return;
  }

  const html = await fetchInventory(source, "text");
  const directory = new DOMParser().parseFromString(html, "text/html");
  if (inventory.dataset.inventory === "weather") {
    const sources = [...directory.querySelectorAll("[data-weather-sources] > li > a")];
    if (!sources.length) return;
    const total = inventory.querySelector("[data-total]");
    if (total) total.textContent = number.format(sources.length);
    const list = inventory.querySelector("[data-weather-list]");
    const detailRoute = statsEnglish ? "/wetterquelle.en.html" : "/wetterquelle.html";
    const rows = sources.map(source => {
      const label = source.textContent.trim();
      const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      return {
        label, slug, count: 1,
        href: `${detailRoute}?anbieter=${encodeURIComponent(slug)}`,
        provider: new URL(source.getAttribute("href"), location.origin).href,
      };
    });

    if (inventory.hasAttribute("data-weather-detail")) {
      const slug = new URLSearchParams(location.search).get("anbieter");
      const source = rows.find(row => row.slug === slug);
      if (!source) return;
      document.querySelector("h1").textContent = source.label;
      document.title = `${source.label} · MO Apps`;
      const provider = inventory.querySelector("[data-weather-provider]");
      provider.href = source.provider;
      const stationHelp = inventory.querySelector("[data-weather-help]");
      const stationSource = weatherStationSources[slug];
      stationHelp.hidden = !stationSource;
      if (stationSource) {
        const link = stationHelp.querySelector("a");
        link.href = stationSource.url;
        link.textContent = stationSource.label[statsEnglish ? 1 : 0];
        if (stationSource.count) {
          inventory.querySelector("[data-weather-station-count]").textContent = statsEnglish
            ? `About ${number.format(stationSource.count)} weather stations in the provider’s meteorological network.`
            : `Rund ${number.format(stationSource.count)} Wetterstationen im meteorologischen Messnetz des Anbieters.`;
        }
      }
      inventory.hidden = false;
      inventory.previousElementSibling.hidden = true;
      return;
    }

    list.replaceChildren(...rows.map(row => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.textContent = row.label;
      link.href = row.href;
      item.append(link);
      const stationSource = weatherStationSources[row.slug];
      if (stationSource) {
        const note = document.createElement("span");
        note.textContent = stationSource.count
          ? (statsEnglish ? `About ${number.format(stationSource.count)} weather stations` : `Rund ${number.format(stationSource.count)} Wetterstationen`)
          : stationSource.label[statsEnglish ? 1 : 0];
        item.append(note);
      }
      return item;
    }));
    list.hidden = false;
    renderStatisticsCharts(inventory, rows, statsEnglish
      ? "Published weather sources by provider"
      : "Veröffentlichte Wetterquellen je Anbieter");
    return;
  }

  const countryRows = [];
  const uniqueProviders = new Set();
  const details = inventory.querySelector("[data-inventory-details]");
  for (const card of inventory.querySelectorAll("[data-country]")) {
    const section = directory.querySelector(`[data-vpn-country="${card.dataset.country}"]`);
    if (!section) continue;
    const plans = [...section.querySelectorAll(".vpn-plan")];
    const providers = new Set(plans.map(plan => plan.dataset.vpnProvider));
    if (!plans.length || providers.has(undefined)) continue;
    for (const provider of providers) uniqueProviders.add(provider);
    const label = card.querySelector("dt").textContent;
    const directoryUrl = new URL(source, location.origin);
    directoryUrl.searchParams.set("land", card.dataset.country);
    const planRows = plans.map(plan => {
      const title = plan.querySelector("summary strong").textContent.trim();
      const planUrl = new URL(directoryUrl);
      planUrl.searchParams.set("tarif", title);
      const cost = plan.closest("[data-cost]").dataset.cost;
      return {
        label: title, href: planUrl.href,
        note: cost === "free" ? (statsEnglish ? "Free" : "Kostenlos") : (statsEnglish ? "Paid" : "Kostenpflichtig"),
      };
    }).sort((a, b) => a.label.localeCompare(b.label, language));
    const group = makeInventoryList(label, planRows);
    group.id = `vpn-${card.dataset.country}`;
    details.append(group);
    countryRows.push({ label, count: plans.length, href: `#${group.id}` });
    const countryLink = document.createElement("a");
    countryLink.href = directoryUrl.href;
    countryLink.textContent = label;
    card.querySelector("dt").replaceChildren(countryLink);
    const free = plans.filter(plan => plan.closest("[data-cost]").dataset.cost === "free").length;
    const labels = language.startsWith("en") ? ["providers", "plans", "free", "paid"] :
      ["Anbieter", "Tarife", "kostenlos", "kostenpflichtig"];
    card.querySelector("[data-vpn-count]").textContent =
      `${number.format(providers.size)} ${labels[0]} · ${number.format(plans.length)} ${labels[1]}`;
    card.querySelector("[data-vpn-cost]").textContent =
      `${number.format(free)} ${labels[2]} · ${number.format(plans.length - free)} ${labels[3]}`;
  }
  const total = countryRows.reduce((sum, row) => sum + row.count, 0);
  inventory.querySelector("[data-vpn-total]").textContent = number.format(total);
  inventory.querySelector("[data-vpn-providers]").textContent = number.format(uniqueProviders.size);
  renderStatisticsCharts(inventory, countryRows, statsEnglish
    ? "Share of country plan listings"
    : "Anteile an den Tarif-Einträgen aller Länder");
}

function openInventorySection() {
  const id = location.hash.slice(1);
  const target = id && document.getElementById(id);
  if (target?.matches(".stats-detail")) target.open = true;
}

window.addEventListener("hashchange", openInventorySection);
updateInventory().then(openInventorySection).catch(console.error);
