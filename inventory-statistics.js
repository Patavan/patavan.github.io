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
  const name = document.createElement("span");
  name.className = "stats-detail-name";
  name.textContent = title;
  const count = document.createElement("span");
  count.className = "stats-detail-count";
  count.textContent = number.format(rows.length);
  count.setAttribute("aria-label", `${count.textContent} ${statsEnglish ? "entries" : "Einträge"}`);
  summary.append(name, document.createTextNode(" "), count);
  const list = document.createElement("ul");
  for (const { label, href, note, cost } of rows) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.textContent = label;
    link.href = href;
    item.append(link);
    if (note) {
      const description = document.createElement("span");
      description.textContent = note;
      if (cost) description.dataset.planCost = cost;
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

function renderWeatherStationList(stations, browser) {
  const search = browser.querySelector("input");
  const result = browser.querySelector("[data-station-results]");
  const list = browser.querySelector("ul");
  const normalize = value => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const indexed = [...stations].sort((a, b) => a.name.localeCompare(b.name, language))
    .map(station => ({ ...station, search: normalize(`${station.name} ${station.region} ${station.id ?? ""} ${station.postcode ?? ""} ${station.country ?? ""}`) }));

  function showStations() {
    const query = normalize(search.value.trim());
    const matches = indexed.filter(station => station.search.includes(query));
    result.textContent = statsEnglish
      ? `${number.format(matches.length)} of ${number.format(stations.length)} stations`
      : `${number.format(matches.length)} von ${number.format(stations.length)} Stationen`;
    list.replaceChildren(...matches.map(station => {
      const row = document.createElement("li");
      const coordinates = Number.isFinite(station.latitude) && Number.isFinite(station.longitude);
      const href = station.url || (coordinates
        ? `https://www.openstreetmap.org/?mlat=${station.latitude}&mlon=${station.longitude}#map=12/${station.latitude}/${station.longitude}`
        : "");
      const link = document.createElement(href ? "a" : "strong");
      if (href) link.href = href;
      link.textContent = station.name;
      const location = document.createElement("span");
      const archived = station.archived ? (statsEnglish ? "Archived" : "Archivstand") : null;
      location.textContent = [station.region, station.id, archived].filter(Boolean).join(" · ");
      row.append(link, location);
      return row;
    }));
  }

  search.addEventListener("input", showStations);
  showStations();
  browser.hidden = false;
}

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
    const stationInventory = await fetchInventory("/wetter-stationen.json", "json").catch(() => ({}));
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
      const stationData = stationInventory[slug];
      if (stationData?.stations.length) {
        const stationCount = number.format(stationData.stations.length);
        const description = inventory.querySelector("[data-weather-station-count]");
        if (slug === "dwd") {
          const date = new Intl.DateTimeFormat(language, { dateStyle: "long", timeZone: "UTC" })
            .format(new Date(stationData.date));
          description.textContent = statsEnglish
            ? `${stationCount} stations reporting hourly air temperature on ${date} in the DWD dataset, including partner stations.`
            : `${stationCount} Stationen mit stündlichen Lufttemperaturdaten am ${date} im DWD-Datensatz, einschließlich Partnerstationen.`;
          const dataLink = document.createElement("a");
          dataLink.href = stationData.source;
          dataLink.textContent = statsEnglish ? "DWD station data" : "DWD-Stationsdaten";
          description.after(dataLink);
        } else {
          description.textContent = statsEnglish
            ? `${stationCount} locations in this directory, from the international Holfuy catalogue dated 28 August 2026. Archived locations and current availability may differ.`
            : `${stationCount} Standorte im Verzeichnis, aus dem internationalen Holfuy-Katalog vom 28. August 2026. Archivangaben können vom heutigen Stationsstand abweichen.`;
        }
        renderWeatherStationList(stationData.stations, inventory.querySelector("[data-station-browser]"));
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
      const recorded = stationInventory[row.slug]?.stations.length;
      const note = document.createElement("span");
      if (row.slug === "dwd" && recorded) {
        note.textContent = statsEnglish ? `${number.format(recorded)} stations in the DWD dataset` : `${number.format(recorded)} Stationen im DWD-Datensatz`;
      } else if (recorded) {
        note.textContent = statsEnglish ? `${number.format(recorded)} listed locations (including archive)` : `${number.format(recorded)} gelistete Standorte (inkl. Archiv)`;
      } else if (stationSource?.count) {
        note.textContent = statsEnglish ? `About ${number.format(stationSource.count)} stations, according to the provider` : `Rund ${number.format(stationSource.count)} Stationen laut Anbieter`;
      } else {
        note.textContent = statsEnglish ? "Station count not documented here" : "Stationszahl hier noch offen";
      }
      item.append(note);
      return item;
    }));
    list.hidden = false;
    const stationRows = rows.flatMap(row => {
      const count = stationInventory[row.slug]?.stations.length;
      if (!count) return [];
      const qualifier = row.slug === "holfuy" ? (statsEnglish ? " (including archive)" : " (inkl. Archiv)") : "";
      return [{ ...row, label: row.label + qualifier, count }];
    });
    renderStatisticsCharts(inventory, stationRows, statsEnglish
      ? "Share of station locations listed here"
      : "Anteile der hier gelisteten Messstationen");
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
        label: title, href: planUrl.href, cost,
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
