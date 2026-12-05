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
    for (const count of inventory.querySelectorAll("[data-platform]")) {
      count.textContent = number.format(apps.filter(app => app.platforms.includes(count.dataset.platform)).length);
    }
    return;
  }

  const html = await fetchInventory(source, "text");
  const directory = new DOMParser().parseFromString(html, "text/html");
  if (inventory.dataset.inventory === "weather") {
    const sources = [...directory.querySelectorAll("[data-weather-sources] > li > a")];
    if (!sources.length) return;
    inventory.querySelector("[data-total]").textContent = number.format(sources.length);
    const list = inventory.querySelector("[data-weather-list]");
    list.replaceChildren(...sources.map(source => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = new URL(source.getAttribute("href"), location.origin).href;
      link.textContent = source.textContent.trim();
      item.append(link);
      return item;
    }));
    list.hidden = false;
    return;
  }

  for (const card of inventory.querySelectorAll("[data-country]")) {
    const section = directory.querySelector(`[data-vpn-country="${card.dataset.country}"]`);
    if (!section) continue;
    const plans = [...section.querySelectorAll(".vpn-plan")];
    const providers = new Set(plans.map(plan => plan.dataset.vpnProvider));
    if (!plans.length || providers.has(undefined)) continue;
    const free = plans.filter(plan => plan.closest("[data-cost]").dataset.cost === "free").length;
    const labels = language.startsWith("en") ? ["providers", "plans", "free", "paid"] :
      ["Anbieter", "Tarife", "kostenlos", "kostenpflichtig"];
    card.querySelector("[data-vpn-count]").textContent =
      `${number.format(providers.size)} ${labels[0]} · ${number.format(plans.length)} ${labels[1]}`;
    card.querySelector("[data-vpn-cost]").textContent =
      `${number.format(free)} ${labels[2]} · ${number.format(plans.length - free)} ${labels[3]}`;
  }
}

updateInventory().catch(console.error);
