"use strict";

const inventory = document.querySelector("[data-inventory]");
const language = document.documentElement.lang;
const number = new Intl.NumberFormat(language);

async function fetchInventory(path, format) {
  const response = await fetch(path, { cache: "no-cache" });
  if (!response.ok) throw new Error(`Inventory unavailable: ${path}`);
  return response[format]();
}

async function updateInventory() {
  const source = inventory.dataset.source;
  if (inventory.dataset.inventory === "apps") {
    const { apps } = await fetchInventory(source, "json");
    inventory.querySelector("[data-total]").textContent = number.format(apps.length);
    const rows = [...inventory.querySelectorAll("[data-platform]")].map(cell => {
      const count = apps.filter(app => app.platforms.includes(cell.dataset.platform)).length;
      cell.textContent = number.format(count);
      return { label: cell.dataset.platform, count, href: inventory.querySelector(".stats-totals a").href };
    });
    renderStatisticsCharts(inventory, rows, statsEnglish ? "Platform listings" : "Verfügbarkeiten je Plattform");
    return;
  }

  const html = await fetchInventory(source, "text");
  const directory = new DOMParser().parseFromString(html, "text/html");
  if (inventory.dataset.inventory === "weather") {
    const sources = [...directory.querySelectorAll("[data-weather-sources] > li > a")];
    if (!sources.length) return;
    inventory.querySelector("[data-total]").textContent = number.format(sources.length);
    const list = inventory.querySelector("[data-weather-list]");
    const rows = sources.map(source => {
      const label = source.textContent.trim();
      const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const item = document.createElement("li");
      const details = document.createElement("details");
      details.id = `wetter-${slug}`;
      const summary = document.createElement("summary");
      summary.textContent = label;
      const stationCount = document.createElement("p");
      stationCount.textContent = statsEnglish
        ? "Station count: no verified total recorded"
        : "Messstationen: keine bestätigte Gesamtzahl erfasst";
      const link = document.createElement("a");
      link.href = new URL(source.getAttribute("href"), location.origin).href;
      link.textContent = statsEnglish ? "Open provider" : "Anbieter öffnen";
      details.append(summary, stationCount, link);

      if (slug === "holfuy") {
        const stationHelp = document.createElement("p");
        const stationLink = document.createElement("a");
        stationLink.href = "https://holfuy.com/en/support/find-holfuy-station-id";
        stationLink.textContent = statsEnglish ? "Find a Holfuy station" : "Holfuy-Station finden";
        stationHelp.append(stationLink);
        details.append(stationHelp);
      }
      item.append(details);
      return { label, href: `#${details.id}`, count: 1, item, details };
    });
    list.replaceChildren(...rows.map(row => row.item));
    list.hidden = false;
    renderStatisticsCharts(inventory, rows, statsEnglish
      ? "Published weather sources by provider"
      : "Veröffentlichte Wetterquellen je Anbieter");
    function openWeatherSource() {
      const row = rows.find(row => row.href === location.hash);
      if (row) row.details.open = true;
    }
    openWeatherSource();
    window.addEventListener("hashchange", openWeatherSource);
    return;
  }

  const countryRows = [];
  for (const card of inventory.querySelectorAll("[data-country]")) {
    const section = directory.querySelector(`[data-vpn-country="${card.dataset.country}"]`);
    if (!section) continue;
    const plans = [...section.querySelectorAll(".vpn-plan")];
    const providers = new Set(plans.map(plan => plan.dataset.vpnProvider));
    if (!plans.length || providers.has(undefined)) continue;
    countryRows.push({ label: card.querySelector("dt").textContent, count: plans.length });
    const free = plans.filter(plan => plan.closest("[data-cost]").dataset.cost === "free").length;
    const labels = language.startsWith("en") ? ["providers", "plans", "free", "paid"] :
      ["Anbieter", "Tarife", "kostenlos", "kostenpflichtig"];
    card.querySelector("[data-vpn-count]").textContent =
      `${number.format(providers.size)} ${labels[0]} · ${number.format(plans.length)} ${labels[1]}`;
    card.querySelector("[data-vpn-cost]").textContent =
      `${number.format(free)} ${labels[2]} · ${number.format(plans.length - free)} ${labels[3]}`;
  }
  const total = countryRows.reduce((sum, row) => sum + row.count, 0);
  renderStatisticsCharts(inventory, countryRows, statsEnglish
    ? `Plans across all countries · ${number.format(total)}`
    : `Tarife über alle Länder · ${number.format(total)}`);
}

updateInventory().catch(console.error);
