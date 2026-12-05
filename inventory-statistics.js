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
      stationHelp.hidden = slug !== "holfuy";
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
      return item;
    }));
    list.hidden = false;
    renderStatisticsCharts(inventory, rows, statsEnglish
      ? "Published weather sources by provider"
      : "Veröffentlichte Wetterquellen je Anbieter");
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
