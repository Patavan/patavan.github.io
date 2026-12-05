"use strict";

(async () => {
  const panel = document.querySelector("[data-showcase-statistics]");
  const badge = document.querySelector("[data-showcase-count]");
  if (!panel && !badge) return;
  const english = document.documentElement.lang.startsWith("en");
  const locale = new URLSearchParams(location.search).get("lang") || document.documentElement.lang;
  const format = new Intl.NumberFormat(locale);
  const alphabet = new Intl.Collator(locale);
  const message = panel?.querySelector("[role=status]");

  async function load(url) {
    const response = await fetch(url, {cache: "no-cache"});
    if (!response.ok) throw new Error("Showcase statistics unavailable");
    return response.json();
  }

  try {
    const [channels, profileData] = await Promise.all([
      load("/publikationskanaele.json"),
      load("/app-profile-data.json"),
    ]);
    const results = new Map(channels.map(channel => [channel.id, {...channel, published: 0, pending: 0}]));
    for (const app of Object.values(profileData.showcases ?? {})) {
      for (const [channel, events] of Object.entries(app)) {
        const result = results.get(channel);
        if (!result || events.length === 0) continue;
        if (events.some(event => event.status === "published")) {
          result.published++;
        } else {
          const latest = events.reduce((current, event) => event.date >= current.date ? event : current);
          if (latest.status === "submitted" || latest.status === "accepted") result.pending++;
        }
      }
    }

    const rows = [...results.values()].sort((a, b) =>
      b.published - a.published || b.pending - a.pending || alphabet.compare(a.name, b.name));
    const total = field => rows.reduce((sum, row) => sum + row[field], 0);
    const published = total("published");
    if (badge) badge.textContent = format.format(published);
    if (!panel) return;

    panel.querySelector("[data-showcase-published]").textContent = format.format(published);
    panel.querySelector("[data-showcase-pending]").textContent = format.format(total("pending"));
    message.hidden = published > 0;
    message.textContent = english ? "No publications have been confirmed yet." : "Bisher ist keine Veröffentlichung bestätigt.";
    const body = panel.querySelector("tbody");
    for (const row of rows) {
      const item = body.insertRow();
      const heading = document.createElement("th");
      heading.scope = "row";
      const link = document.createElement("a");
      link.href = row.url;
      link.textContent = row.name;
      heading.append(link);
      item.append(heading);
      item.insertCell().textContent = format.format(row.published);
      item.insertCell().textContent = format.format(row.pending);
    }

    if (published) {
      const chart = panel.querySelector("[data-showcase-chart]");
      renderStatisticsCharts(chart, rows.filter(row => row.published).map(row => ({
        label: row.name, count: row.published, href: row.url,
      })), english ? "Share of published showcases" : "Anteil an den veröffentlichten App-Vorstellungen");
    }
  } catch {
    if (message) message.textContent = english ? "Statistics are temporarily unavailable." : "Die Statistik ist gerade nicht verfügbar.";
  }
})();
