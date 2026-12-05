"use strict";

const statsEnglish = document.documentElement.lang.startsWith("en");
const statsFormat = new Intl.NumberFormat(document.documentElement.lang);
const statsColors = ["#237a70", "#375eb2", "#8649a1", "#b25217", "#b33469", "#557520", "#8c5a14", "#276d94", "#6750a4"];

function renderStatisticsCharts(section, rows, caption, hasBars = false) {
  section.querySelector(".stats-visuals")?.remove();
  rows = rows.filter(row => Number.isFinite(row.count) && row.count >= 0);
  const sum = rows.reduce((total, row) => total + row.count, 0);
  if (!sum) return;

  const panel = document.createElement("figure");
  panel.className = "stats-visuals";
  const title = document.createElement("figcaption");
  title.textContent = caption;
  const pie = document.createElement("div");
  pie.className = "stats-pie";
  pie.setAttribute("aria-hidden", "true");
  const legend = document.createElement("ul");
  legend.className = "stats-chart-legend";
  const max = Math.max(...rows.map(row => row.count));
  let start = 0;
  const stops = [];

  rows.forEach(({ label, count, href }, index) => {
    const color = statsColors[index % statsColors.length];
    const end = start + count / sum * 100;
    if (count) stops.push(`${color} ${start}% ${end}%`);
    start = end;

    const item = document.createElement("li");
    item.style.setProperty("--chart-color", color);
    const name = document.createElement(href ? "a" : "span");
    if (href) name.href = href;
    name.textContent = label;
    const value = document.createElement("strong");
    value.textContent = statsFormat.format(count);
    item.append(name, value);
    if (!hasBars) {
      const meter = document.createElement("span");
      meter.className = "stats-chart-track";
      meter.setAttribute("aria-hidden", "true");
      meter.style.setProperty("--chart-width", `${100 * count / max}%`);
      item.append(meter);
    }
    legend.append(item);
  });

  pie.style.backgroundImage = `conic-gradient(${stops.join(", ")})`;
  panel.append(title, pie, legend);
  section.querySelector(".stats-totals, .vpn-statistics-grid, h2").after(panel);
}

for (const back of document.querySelectorAll("[data-stats-back]")) {
  const referrer = document.referrer && new URL(document.referrer);
  back.addEventListener("click", event => {
    if (!referrer || referrer.origin !== location.origin || history.length < 2 ||
        event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.back();
  });
}
