"use strict";

const statsEnglish = document.documentElement.lang.startsWith("en");
const statsLocale = window.moFeatureLocale || document.documentElement.lang;
const statsFormat = new Intl.NumberFormat(statsLocale);
const statsColors = ["#237a70", "#375eb2", "#8649a1", "#b25217", "#b33469", "#557520", "#8c5a14", "#276d94", "#6750a4"];

const statsPercentFormat = new Intl.NumberFormat(statsLocale, {
  style: "percent", maximumFractionDigits: 2,
});

function statisticValue(count, total, href) {
  const ratio = count / total;
  const percentage = statsPercentFormat.format(ratio);
  const value = document.createElement(href ? "a" : "span");
  if (href) value.href = href;
  value.className = "stats-value";
  const amount = document.createElement("span");
  amount.className = "stats-value-count";
  amount.textContent = statsFormat.format(count);
  const share = document.createElement("span");
  share.className = "stats-value-share";
  share.textContent = percentage;
  value.append(amount, share);
  value.setAttribute("aria-label", statsEnglish
    ? `${statsFormat.format(count)} of ${statsFormat.format(total)}, ${percentage}`
    : `${statsFormat.format(count)} von ${statsFormat.format(total)}, ${percentage}`);
  return value;
}

function renderStatisticsCharts(section, rows, caption, hasBars = false) {
  section.querySelector(".stats-visuals")?.remove();
  section.querySelector(".stats-comparison")?.remove();
  rows = rows.filter(row => Number.isFinite(row.count) && row.count >= 0);
  const sum = rows.reduce((total, row) => total + row.count, 0);
  if (!sum) return;

  const panel = document.createElement("figure");
  panel.className = "stats-visuals";
  const title = document.createElement("figcaption");
  title.textContent = `${caption} · ${statsFormat.format(sum)} = ${statsPercentFormat.format(1)}`;
  const pie = document.createElement("div");
  pie.className = "stats-pie";
  pie.setAttribute("aria-hidden", "true");
  const legend = document.createElement("ul");
  legend.className = "stats-chart-legend";
  const comparison = document.createElement("div");
  comparison.className = "stats-comparison";
  const heading = document.createElement("h3");
  heading.textContent = section.dataset.comparisonTitle ||
    (statsEnglish ? "Count and share by group" : "Bestand und Anteil je Gruppe");
  const bars = document.createElement("ul");
  bars.className = "stats-chart-legend stats-comparison-bars";
  comparison.append(heading, bars);
  let start = 0;
  const stops = [];

  rows.forEach(({ label, count, href, color: rowColor }, index) => {
    const color = rowColor || statsColors[index % statsColors.length];
    const end = start + count / sum * 100;
    if (count) stops.push(`${color} ${start}% ${end}%`);
    start = end;

    const item = document.createElement("li");
    item.style.setProperty("--chart-color", color);
    const name = document.createElement(href ? "a" : "span");
    if (href) name.href = href;
    name.textContent = label;
    item.append(name, statisticValue(count, sum, href));
    legend.append(item);

    if (!hasBars) {
      const row = item.cloneNode(true);
      const meter = document.createElement("span");
      meter.className = "stats-chart-track";
      meter.setAttribute("aria-hidden", "true");
      meter.style.setProperty("--chart-width", `${100 * count / sum}%`);
      row.append(meter);
      bars.append(row);
    }
  });

  if (stops.length === 1) pie.style.backgroundColor = stops[0].split(" ")[0];
  else pie.style.backgroundImage = `conic-gradient(${stops.join(", ")})`;
  panel.append(title, pie, legend);
  section.querySelector("h2").after(panel);
  if (!hasBars) {
    const details = section.querySelector("[data-inventory-details], [data-weather-list]");
    const headingBeforeDetails = details?.previousElementSibling;
    if (headingBeforeDetails?.matches("h3")) headingBeforeDetails.before(comparison);
    else if (details) details.before(comparison);
    else section.append(comparison);
  }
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
