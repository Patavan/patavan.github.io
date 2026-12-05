"use strict";

const mediaStatistics = document.querySelector("[data-media-statistics]");
const mediaRows = Array.from(mediaStatistics.querySelectorAll("[data-media-area]"));
const mediaNumber = new Intl.NumberFormat(document.documentElement.lang);

function renderMediaStatistics(counts) {
  const values = mediaRows.map(row => counts.get(row.dataset.mediaArea) ?? 0);
  const total = values.reduce((sum, value) => sum + value, 0);

  mediaRows.forEach((row, index) => {
    const value = values[index];
    const countCell = row.querySelector("[data-media-count]");
    countCell.replaceChildren(total ? statisticValue(value, total, row.querySelector("a").href) : mediaNumber.format(value));
    row.querySelector(".stats-bar-fill").style.inlineSize = `${total ? 100 * value / total : 0}%`;
  });

  mediaStatistics.querySelector("[data-media-total]").textContent =
    mediaNumber.format(total);
  renderStatisticsCharts(mediaStatistics, mediaRows.map((row, index) => ({
    label: row.querySelector("a").textContent,
    href: row.querySelector("a").href,
    count: values[index],
    color: getComputedStyle(row).getPropertyValue("--bar-color").trim(),
  })), statsEnglish ? "Share of all media entries" : "Anteile am Medienbestand", true);

}

async function loadMediaStatistics() {
  const responses = await Promise.all([
    fetch("/medien-katalog.json", { cache: "no-cache" }),
    fetch("/rss-verzeichnis.json", { cache: "no-cache" }),
  ]);
  if (responses.some(response => !response.ok)) return;
  const [catalogue, publishers] = await Promise.all(responses.map(response => response.json()));
  const counts = new Map();

  for (const entry of catalogue.entries) {
    for (const area of Object.keys(entry.areas)) {
      counts.set(area, (counts.get(area) ?? 0) + 1);
    }
  }

  counts.set("rss", publishers.reduce((sum, publisher) => sum +
    Object.values(publisher.rssSections ?? {}).reduce((total, topics) => total + topics.length, 0), 0));

  renderMediaStatistics(counts);
}

const fallbackCounts = new Map(mediaRows.map(row => [
  row.dataset.mediaArea,
  Number(row.querySelector("[data-media-count]").textContent.replace(/[^0-9]/g, "")),
]));
renderMediaStatistics(fallbackCounts);
loadMediaStatistics().catch(console.error);
