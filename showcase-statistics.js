"use strict";

(async () => {
  const panel = document.querySelector("[data-showcase-statistics]");
  const badge = document.querySelector("[data-showcase-count]");
  if (!panel && !badge) return;
  const english = document.documentElement.lang.startsWith("en");
  const locale = new URLSearchParams(location.search).get("lang") || document.documentElement.lang;
  const format = new Intl.NumberFormat(locale);
  const alphabet = new Intl.Collator(locale, {numeric: true, sensitivity: "base"});
  const message = panel?.querySelector("[role=status]");

  const dates = new Intl.DateTimeFormat(locale, {dateStyle: "medium", timeZone: "UTC"});
  const statusLabels = {
    submitted: english ? "Submitted" : "Eingereicht",
    accepted: english ? "Accepted" : "Angenommen",
    published: english ? "Published" : "Veröffentlicht",
    declined: english ? "Declined" : "Abgelehnt",
  };

  function element(tag, value) {
    const node = document.createElement(tag);
    if (value) node.textContent = value;
    return node;
  }

  function dateCell(date) {
    if (!date) return element("span", "–");
    const time = element("time", dates.format(new Date(date + "T00:00:00Z")));
    time.dateTime = date;
    return time;
  }

  function articleURL(event) {
    if (!event?.url) return null;
    try {
      const url = new URL(event.url);
      return ["https:", "http:"].includes(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  }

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
    const results = new Map(channels.map(channel => [channel.id, {...channel, published: 0, submitted: 0, accepted: 0, declined: 0, apps: []}]));
    for (const [id, app] of Object.entries(profileData.showcases ?? {})) {
      for (const [channel, events] of Object.entries(app)) {
        const result = results.get(channel);
        if (!result) continue;
        const history = events.filter(event => Object.hasOwn(statusLabels, event.status))
          .sort((a, b) => a.date.localeCompare(b.date));
        if (!history.length) continue;
        const latest = history.at(-1);
        const publication = history.findLast(event => event.status === "published");
        const article = history.findLast(event => event.status === "published" && articleURL(event));
        const submission = history.findLast(event => event.status === "submitted");
        const current = publication ?? latest;
        result.apps.push({id, latest, submission, publication, article, current});
        result[current.status]++;
      }
    }

    const rows = [...results.values()].sort((a, b) => alphabet.compare(a.name, b.name));
    const total = field => rows.reduce((sum, row) => sum + row[field], 0);
    const published = total("published");
    if (badge) badge.textContent = format.format(published);
    if (!panel) return;

    const colors = {
      submitted: "#7651a5",
      accepted: "#a6731a",
      published: "#217a66",
      declined: "#a23e68",
    };
    const columns = Object.keys(colors);
    for (const kind of columns) {
      panel.querySelector(`[data-showcase-${kind}]`).textContent = format.format(total(kind));
    }
    message.hidden = published > 0;
    message.textContent = english ? "No publications have been confirmed yet." : "Bisher ist keine Veröffentlichung bestätigt.";
    const catalog = await load("/app-katalog.json").catch(() => ({apps: []}));
    const names = new Map(Object.entries(profileData.showcaseAppNames ?? {}));
    for (const app of catalog.apps) names.set(app.id, app.name.replaceAll("_", " "));
    const duplicateNames = new Set([...names.values()].filter((name, index, all) => all.indexOf(name) !== index));
    const [{appProfileURL}, {showcaseChannelLabel}] = await Promise.all([
      import("./app-catalog.js"), import("./showcase-channel-icons.js"),
    ]);
    const body = panel.querySelector("tbody");
    for (const row of rows) {
      const item = body.insertRow();
      item.className = "showcase-website-row";
      const heading = document.createElement("th");
      heading.scope = "row";
      const toggle = element("button");
      const label = showcaseChannelLabel(row);
      const article = row.apps.reduce((newest, app) =>
        app.article && (!newest || app.article.date > newest.date) ? app.article : newest, null);
      const target = articleURL(article);
      if (target) {
        const nameLink = element("a");
        nameLink.href = target;
        nameLink.className = "showcase-article-link";
        nameLink.append(label);
        heading.append(toggle, nameLink);
        toggle.setAttribute("aria-label", english ? `Show apps for ${row.name}` : `Apps für ${row.name} anzeigen`);
        toggle.classList.add("showcase-details-toggle");
      } else {
        toggle.append(label);
        heading.append(toggle);
      }
      toggle.type = "button";
      toggle.classList.add("showcase-website-toggle");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-controls", "showcase-details-" + row.id);
      item.append(heading);
      for (const kind of columns) {
        const count = element("span", format.format(row[kind]));
        count.className = "showcase-stat-number";
        count.dataset.kind = kind;
        count.toggleAttribute("data-empty", row[kind] === 0);
        item.insertCell().append(count);
      }

      const detailRow = body.insertRow();
      detailRow.id = "showcase-details-" + row.id;
      detailRow.className = "showcase-details";
      detailRow.hidden = true;
      const cell = detailRow.insertCell();
      cell.colSpan = columns.length + 1;
      toggle.addEventListener("click", () => {
        detailRow.hidden = !detailRow.hidden;
        toggle.setAttribute("aria-expanded", String(!detailRow.hidden));
      });

      const external = element("a", english ? "Website and contact ↗" : "Website und Kontakt ↗");
      external.href = row.url;
      cell.append(external);
      if (!row.apps.length) {
        cell.append(element("p", english ? "No submissions or publications recorded." : "Noch keine Einreichungen oder Veröffentlichungen erfasst."));
        continue;
      }

      const details = element("table");
      details.className = "showcase-apps-table";
      details.setAttribute("aria-label", row.name);
      const header = details.createTHead().insertRow();
      for (const label of english ? ["App", "Submitted", "Status", "Published"]
        : ["App", "Eingereicht", "Status", "Veröffentlicht"]) {
        const th = element("th", label);
        th.scope = "col";
        header.append(th);
      }
      const list = details.createTBody();
      row.apps.sort((a, b) => Number(Boolean(b.publication)) - Number(Boolean(a.publication)) ||
        alphabet.compare(names.get(a.id) ?? a.id, names.get(b.id) ?? b.id));
      for (const app of row.apps) {
        const record = list.insertRow();
        const name = names.get(app.id) ?? "App " + app.id;
        const appLink = element("a", duplicateNames.has(name) ? name + " · " + app.id : name);
        appLink.href = appProfileURL(app.id, english, "statistik");
        const title = element("th");
        title.scope = "row";
        title.append(appLink);
        record.append(title);
        record.insertCell().append(dateCell(app.submission?.date));
        const status = element("span", statusLabels[app.latest.status]);
        status.className = "showcase-app-status";
        status.dataset.state = app.latest.status;
        record.insertCell().append(status);
        const publication = dateCell(app.publication?.date);
        const publicationCell = record.insertCell();
        const href = articleURL(app.publication);
        if (href) {
          const article = element("a");
          article.href = href;
          article.append(publication);
          publicationCell.append(article);
        } else {
          publicationCell.append(publication);
        }
      }
      cell.append(details);
    }

    const chart = panel.querySelector("[data-showcase-chart]");
    renderStatisticsCharts(chart, columns.map(kind => ({
      label: statusLabels[kind], count: total(kind), color: colors[kind],
    })), english ? "Total app showcases by status" : "App-Vorstellungen gesamt nach Status");

    const statusDetails = element("div");
    statusDetails.id = "showcase-status-details";
    statusDetails.className = "showcase-status-details";
    statusDetails.hidden = true;
    chart.append(statusDetails);

    const toggles = [];
    chart.querySelectorAll(".stats-comparison-bars > li").forEach((bar, index) => {
      const kind = columns[index];
      const button = element("button");
      button.type = "button";
      button.className = "showcase-bar-toggle";
      button.setAttribute("aria-controls", statusDetails.id);
      button.setAttribute("aria-expanded", "false");
      button.append(...bar.childNodes);
      bar.append(button);
      toggles.push(button);
      button.addEventListener("click", () => {
        const open = button.getAttribute("aria-expanded") === "false";
        for (const toggle of toggles) {
          toggle.setAttribute("aria-expanded", String(open && toggle === button));
        }
        statusDetails.hidden = !open;
        if (!open) return;

        statusDetails.replaceChildren(element("h3", `${statusLabels[kind]} · ${format.format(total(kind))}`));
        if (!total(kind)) {
          statusDetails.append(element("p", english ? "No apps with this status yet." : "Für diesen Status sind noch keine Apps erfasst."));
          return;
        }

        const table = element("table");
        table.className = "showcase-apps-table";
        const header = table.createTHead().insertRow();
        for (const label of english ? ["Website", "App", "Date"] : ["Website", "App", "Datum"]) {
          const th = element("th", label);
          th.scope = "col";
          header.append(th);
        }
        const list = table.createTBody();
        for (const row of rows) {
          for (const app of row.apps) {
            if (app.current.status !== kind) continue;
            const record = list.insertRow();
            const website = element("a");
            website.href = kind === "published" ? articleURL(app.article) ?? row.url : row.url;
            website.append(showcaseChannelLabel(row));
            record.insertCell().append(website);
            const name = names.get(app.id) ?? "App " + app.id;
            const appLink = element("a", duplicateNames.has(name) ? name + " · " + app.id : name);
            appLink.href = appProfileURL(app.id, english, "statistik");
            record.insertCell().append(appLink);
            record.insertCell().append(dateCell(app.current.date));
          }
        }
        statusDetails.append(table);
      });
    });
  } catch {
    if (message) message.textContent = english ? "Statistics are temporarily unavailable." : "Die Statistik ist gerade nicht verfügbar.";
  }
})();
