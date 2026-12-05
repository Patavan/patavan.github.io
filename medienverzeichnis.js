"use strict";

const directory = document.querySelector("#media-directory");
const english = directory.dataset.language === "en";
const t = (de, en) => english ? en : de;
const locale = t("de-DE", "en-GB");
const collator = new Intl.Collator(locale, { sensitivity: "base", numeric: true });
const areas = {
  web: t("Internetradio", "Internet radio"),
  dab: "DAB+",
  library: t("Mediatheken", "Media libraries"),
  tv: t("TV-Programm", "TV schedules"),
  radio: t("Radioprogramm", "Radio schedules"),
  news: t("Nachrichten", "News"),
  rss: "RSS & Feeds",
};
const fields = {
  country: t("Land", "Country"), region: t("Region / Gebiet", "Region / area"),
  genre: "Genre", provider: t("Anbieter", "Provider"), language: t("Sprache", "Language"),
  access: t("Zugang", "Access"), format: "Format", account: t("Konto", "Account"),
  contents: t("Inhalte", "Content"), reception: t("Empfang und Multiplex", "Reception and multiplex"),
  type: t("Angebotsart", "Service type"), scope: t("Reichweite", "Coverage"),
  subject: t("Thema", "Topic"),
  classification: t("Einordnung", "Classification"), topic: t("Rubriken", "Topics"),
};
const countries = {DE:t("Deutschland","Germany"), AT:t("Österreich","Austria"), CH:t("Schweiz","Switzerland"), DACH:t("DACH-Raum","DACH region"), EU:t("Europäische Union","European Union"), INT:t("International","International")};
const query = new URLSearchParams(location.search);
const requested = query.get("bereich");
const section = Object.hasOwn(areas, requested) ? requested : "";
const filterKeys = ["country", "region", "genre", "language", "access", "provider", "format"];
const unknown = t("Keine Angabe", "Unknown");
const PAGE_SIZE = 50;
let limit = PAGE_SIZE;
let providerPages = {};
let catalogueDate = "";
let playbackEntries = new Map();
let playbackPlayer;
let playbackFrame;
let playbackStatus;
let playbackKey;

function node(tag, value, className) {
  const element = document.createElement(tag);
  if (value) element.textContent = value;
  if (className) element.className = className;
  return element;
}

function sectionLink(key) {
  const link = node("a", areas[key]);
  const target = new URL(location.pathname, location.origin);
  target.searchParams.set("bereich", key);
  if (query.has("lang")) target.searchParams.set("lang", query.get("lang"));
  link.href = target.pathname + target.search;
  if (key === section) link.setAttribute("aria-current", "page");
  return link;
}

function labeled(form, label, input) {
  const wrapper = node("label", "", "md-control");
  wrapper.append(node("span", label), input);
  form.append(wrapper);
  return input;
}

function selectOptions(element, options) {
  for (const [value, label] of options) {
    const option = node("option", label);
    option.value = value;
    element.append(option);
  }
  return element;
}

function values(entry, key) {
  if (key === "subject") return (entry.topics || []).map(([de, en]) => t(de, en));
  if (key === "country") return entry.country ? [countries[entry.country] || entry.country] : [];
  return [...new Set(Object.values(entry.areas).flatMap(detail => detail.fields[key] || []))];
}

function dateTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? value : new Intl.DateTimeFormat(locale, {
    dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin",
  }).format(date);
}

function showDetails(list, label, descriptions) {
  if (descriptions.length) list.append(node("dt", label), node("dd", descriptions.join(" · ")));
}

function rssTopicCount(entry) {
  return Object.values(entry.rssSections ?? {}).reduce((total, topics) => total + topics.length, 0);
}

function rssCountLabel(total) {
  return total.toLocaleString(locale) + " " + (total === 1 ? t("Eintrag", "entry") : t("Einträge", "entries"));
}

function countedSummary(title, total) {
  const summary = node("summary", "", "md-counted-summary");
  summary.append(node("span", title, "md-summary-title"), node("span", rssCountLabel(total), "directory-row-count"));
  return summary;
}

function renderRssTopics(sections) {
  const block = node("div", "", "md-rss-topics");
  for (const [label, topics] of Object.entries(sections)) {
    const group = node("details", "", "md-rss-rubric");
    group.append(countedSummary(label, topics.length));
    const list = node("ul");
    for (const topic of topics) {
      const row = node("li");
      if (topic.url) {
        const link = node("a", topic.name);
        link.href = topic.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        row.append(link);
      } else {
        row.textContent = topic.name;
      }
      list.append(row);
    }
    group.append(list);
    block.append(group);
  }
  return block;
}

async function loadPlaybackEntries() {
  const configured = directory.dataset.playbackService;
  if (!configured) return;
  const service = new URL(configured, location.href);
  if (service.protocol !== "https:" && service.origin !== location.origin) return;
  const response = await fetch(new URL("manifest", service));
  if (!response.ok) return;
  const entries = await response.json();
  playbackEntries = new Map(entries.flatMap(({key, kind, id}) => {
    if (typeof key !== "string" || !["audio", "video"].includes(kind) || !/^[a-z0-9-]+$/.test(id)) return [];
    return [[key, {kind, url: new URL("stream/" + id, service).href}]];
  }));
}

function stopPlayback() {
  if (!playbackPlayer) return;
  playbackPlayer.pause();
  playbackPlayer.removeAttribute("src");
  playbackPlayer.load();
  playbackPlayer.remove();
  playbackPlayer = undefined;
  playbackKey = undefined;
  playbackFrame.hidden = true;
}

function controlPlayback(command, key, title, source) {
  if (command === "pause") {
    if (playbackKey === key) playbackPlayer.pause();
    return;
  }
  if (command === "stop") {
    if (playbackKey === key) stopPlayback();
    return;
  }
  if (playbackKey !== key) {
    stopPlayback();
    const media = node(source.kind);
    media.controls = true;
    media.playsInline = true;
    media.preload = "none";
    media.src = source.url;
    media.setAttribute("aria-label", title);
    playbackFrame.append(media);
    playbackPlayer = media;
    playbackKey = key;
    playbackFrame.hidden = false;
  }
  const current = playbackPlayer;
  playbackStatus.textContent = title;
  current.play().catch(error => {
    if (playbackPlayer === current && error.name !== "AbortError") {
      playbackStatus.textContent = t("Wiedergabe derzeit nicht verfügbar", "Playback currently unavailable");
    }
  });
}

function playbackControls(entry) {
  const actions = node("span", "", "md-playback-actions");
  for (const area of Object.keys(entry.areas)) {
    const key = [entry.country, entry.name, area].join("|");
    const source = playbackEntries.get(key);
    if (!source) continue;
    const label = Object.keys(entry.areas).length > 1 ? entry.name + " · " + areas[area] : entry.name;
    const controls = node("span", "", "md-playback-buttons");
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", label);
    for (const [command, icon, name] of [
      ["play", "▶", t("Abspielen", "Play")],
      ["pause", "Ⅱ", t("Pause", "Pause")],
      ["stop", "■", t("Stopp", "Stop")],
    ]) {
      const button = node("button", icon, "md-playback-button md-playback-" + command);
      button.type = "button";
      button.title = name;
      button.setAttribute("aria-label", name + " · " + label);
      button.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        controlPlayback(command, key, label, source);
      });
      controls.append(button);
    }
    actions.append(controls);
  }
  return actions;
}

function renderEntry(entry, title = entry.name) {
  const panel = node("details", "", "md-entry");
  const topicCount = rssTopicCount(entry);
  const summary = entry.rssSections ? countedSummary(title, topicCount) : node("summary", title);
  const controls = playbackControls(entry);
  if (controls.childElementCount) {
    const summaryTitle = node("span", "", "md-playback-title");
    summaryTitle.append(...summary.childNodes);
    summary.append(summaryTitle, controls);
    summary.classList.add("md-has-playback");
    summary.dataset.entryTitle = title;
  }
  panel.append(summary);
  const content = node("div", "", "md-entry-content");
  for (const [area, detail] of Object.entries(entry.areas)) {
    const label = areas[area] + (detail.register ? t(" · Registereintrag", " · Register entry") : "");
    const card = node("section", "", "md-detail-card md-detail-" + area);
    const heading = node("h3");
    if (section) heading.textContent = label;
    else heading.append(sectionLink(area));
    card.append(heading);
    const list = node("dl");
    showDetails(list, fields.country, values(entry, "country"));
    for (const [key, descriptions] of Object.entries(detail.fields)) {
      if (key === "topic" && entry.rssSections) continue;
      if (key !== "region" || !detail.fields.reception) showDetails(list, fields[key], descriptions);
    }
    const status = detail.checked
      ? [detail.status, dateTime(detail.checked)].filter(Boolean)
      : [t("Kein Prüfdatum dokumentiert", "No check date recorded")];
    showDetails(list, t("Letzte Prüfung", "Last check"), status);
    showDetails(list, t("Hochgeladen am", "Uploaded on"), [catalogueDate]);
    showDetails(list, fields.subject, values(entry, "subject"));
    card.append(list);
    if (entry.rssSections) card.append(renderRssTopics(entry.rssSections));
    const destination = providerPages[entry.country + "|" + entry.name]?.[area];
    const footer = node("div", "", "md-provider-footer");
    if (destination?.state === "ok" && destination.url && destination.checked) {
      footer.append(node("p", t("Anbieterziel geprüft: ", "Provider destination checked: ") + dateTime(destination.checked), "md-target-checked"));
    }
    if (destination?.state === "ok" && destination.url) {
      const labels = {
        web: t("Beim Anbieter anhören", "Listen with the provider"),
        library: t("Beim Anbieter ansehen", "Watch with the provider"),
        tv: t("TV-Programm öffnen", "Open TV schedule"),
        radio: t("Radio-Angebot öffnen", "Open radio offering"),
        news: t("Nachrichten lesen", "Read the news"),
        rss: t("Herausgeber öffnen", "Open publisher"),
      };
      const action = node("a", labels[area], "md-provider-action");
      action.href = destination.url;
      action.classList.add("md-provider-ok");
      action.target = "_blank";
      action.rel = "noopener noreferrer";
      const key = "mo-media-opened:" + entry.country + ":" + entry.name + ":" + area;
      const opened = node("p", "", "md-last-opened");
      opened.hidden = true;
      function displayOpened(stamp) {
        opened.textContent = t("Zuletzt geöffnet: ", "Last opened: ") + dateTime(stamp);
        opened.hidden = false;
      }
      try {
        const previous = localStorage.getItem(key);
        if (previous) displayOpened(previous);
      } catch {}
      action.addEventListener("click", () => {
        const stamp = new Date().toISOString();
        try { localStorage.setItem(key, stamp); } catch {}
        displayOpened(stamp);
      });
      footer.append(action, opened);
    }
    if (footer.childElementCount) card.append(footer);
    content.append(card);
  }
  panel.append(content);
  return panel;
}

async function start() {
  const response = await fetch("/medien-katalog.json?v=media-radio-296");
  if (!response.ok) throw new Error("Catalogue unavailable");
  const [catalogue, destinations, rssEntries] = await Promise.all([
    response.json(),
    fetch("/medien-anbieterziele.json?v=media-radio-296")
      .then(result => result.ok ? result.json() : {})
      .catch(() => ({})),
    section === "rss" ? fetch("/rss-verzeichnis.json?v=media-radio-296").then(result => {
      if (!result.ok) throw new Error("RSS directory unavailable");
      return result.json();
    }) : Promise.resolve(null),
  ]);
  providerPages = destinations;
  const status = directory.querySelector("[role=status]");
  status.remove();
  const heading = directory.querySelector("h1");
  if (section) {
    heading.textContent = areas[section];
    directory.dataset.section = section;
  }
  const stamp = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" })
    .format(new Date(catalogue.date + "T00:00:00Z"));
  catalogueDate = stamp;
  directory.append(node("p", t("Datenstand ", "Data as of ") + stamp));
  if (!section) {
    const navigation = node("nav", "", "md-areas");
    navigation.setAttribute("aria-label", t("Medienbereiche", "Media categories"));
    for (const key of Object.keys(areas)) navigation.append(sectionLink(key));
    directory.append(navigation);
  }

  await loadPlaybackEntries().catch(console.error);
  if (playbackEntries.size) {
    playbackFrame = node("section", "", "md-player");
    playbackFrame.hidden = true;
    playbackStatus = node("p");
    playbackStatus.setAttribute("role", "status");
    playbackFrame.append(playbackStatus);
    directory.append(playbackFrame);
  }

  const entries = (rssEntries || catalogue.entries).filter(entry => !section || entry.areas[section]).map(entry => ({
    ...entry,
    areas: section ? { [section]: entry.areas[section] } : entry.areas,
  }));
  for (const entry of entries) entry.topics = topicsFor(entry);
  function normalize(value) {
    return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replaceAll("ß", "ss");
  }
  const indexed = entries.map(entry => {
    const metadata = Object.values(entry.areas).flatMap(detail => Object.values(detail.fields).flat());
    const date = Object.values(entry.areas).map(detail => detail.checked || "").sort().at(-1);
    const terms = normalize([entry.name, ...entry.aliases, ...values(entry, "country"), entry.publisher || "", ...entry.topics.flatMap(([de, en]) => [de, en]),
      ...Object.values(entry.rssSections ?? {}).flat().map(topic => topic.name), ...metadata].join(" "));
    return {entry, date, terms};
  });
  const availableFilters = ["subject", ...(section === "tv" ? ["type"] : []), ...filterKeys];
  const facets = Object.fromEntries(availableFilters.map(key => [
    key, [...new Set(entries.flatMap(entry => values(entry, key)))].sort(collator.compare),
  ]));
  const facetKeys = availableFilters.filter(key => facets[key].length > (key === "subject" ? 0 : 1));
  const form = node("form", "", "md-controls md-search-controls");
  form.addEventListener("submit", event => event.preventDefault());
  const search = labeled(form, t("Suche", "Search"), node("input"));
  search.type = "search";
  search.name = "suche";
  search.placeholder = t("Name, Rubrik oder Region", "Name, topic or region");
  search.parentElement.classList.add("md-search-field");
  const sort = labeled(form, t("Sortieren", "Sort"), selectOptions(node("select"), [
    ["az","A–Z"], ["za","Z–A"], ...(indexed.some(item => item.date) ? [["checked",t("Letzte Prüfung","Last check")]] : []),
  ]));
  const groupKeys = rssEntries ? [] : ["country","region","genre","provider","type"].filter(key => facetKeys.includes(key));
  const grouping = labeled(form, t("Gruppieren", "Group by"), selectOptions(node("select"), [
    ["",t("Keine Gruppierung","No grouping")], ["initial",t("Anfangsbuchstabe","First letter")],
    ...groupKeys.map(key => [key, fields[key]]),
  ]));
  const extra = node("details", "", "md-filters");
  extra.append(node("summary", t("Weitere Filter", "More filters")));
  const filterGrid = node("div", "", "md-controls");
  const filters = facetKeys.map(key => [key, labeled(filterGrid, fields[key], selectOptions(node("select"), [
    ["",t("Alle","All")], ...facets[key].map(value => [value,value]),
  ]))]);
  if (filters.length) {
    extra.append(filterGrid);
    form.append(extra);
  }
  directory.append(form);
  if (rssEntries) directory.append(node("p", t(
    "Öffne einen Anbieter, um seine Rubriken zu sehen. Bei mehreren Redaktionen wählst du zuerst die Redaktion. Verlinkte Rubriken führen zur lesbaren Anbieterseite.",
    "Open a publisher to see its topics. If it has several newsrooms, choose a newsroom first. Linked topics open the publisher’s readable page."
  )));
  const bar = node("div", "", "md-active");
  const count = node("p", "", "md-result-count");
  count.setAttribute("aria-live", "polite");
  const reset = node("button", t("Alles zurücksetzen", "Reset all"));
  reset.type = "button";
  directory.append(count, bar, reset);
  const results = node("div", "", "md-results");
  const more = node("button", t("Weitere Treffer anzeigen", "Show more results"));
  more.type = "button";
  directory.append(results, more);

  const savedKey = "media-directory:" + locale + ":" + section;
  try {
    const saved = JSON.parse(sessionStorage.getItem(savedKey) || "{}");
    search.value = query.get("suche") || saved.query || "";
    if ([...sort.options].some(option => option.value === saved.sort)) sort.value = saved.sort;
    if ([...grouping.options].some(option => option.value === saved.group)) grouping.value = saved.group;
    for (const [key, control] of filters) {
      if ([...control.options].some(option => option.value === saved.filters?.[key])) control.value = saved.filters[key];
    }
  } catch {}

  function renderRssResults(matches, opened, searching) {
    const publishers = new Map();
    for (const {entry} of matches) {
      const publisher = entry.publisher || entry.name;
      if (!publishers.has(publisher)) publishers.set(publisher, []);
      publishers.get(publisher).push(entry);
    }
    const ordered = [...publishers];
    if (grouping.value === "initial" || sort.value !== "checked") {
      ordered.sort(([a], [b]) => (sort.value === "za" ? -1 : 1) * collator.compare(a, b));
    }
    count.textContent = rssCountLabel(matches.reduce((total, {entry}) => total + rssTopicCount(entry), 0)) +
      " · " + publishers.size.toLocaleString(locale) + " " + t("Anbieter", publishers.size === 1 ? "provider" : "providers");
    let lastInitial;
    for (const [publisher, entries] of ordered.slice(0, limit)) {
      if (grouping.value === "initial") {
        const initial = normalize(publisher).match(/[\p{L}\p{N}]/u)?.[0]?.toLocaleUpperCase(locale) || "#";
        if (initial !== lastInitial) results.append(node("h3", initial));
        lastInitial = initial;
      }
      if (entries.length === 1) {
        const panel = renderEntry(entries[0], publisher);
        if (publisher !== entries[0].name) {
          const card = panel.querySelector(".md-detail-rss");
          const list = card.querySelector("dl");
          list.prepend(node("dt", t("Redaktion / Angebot", "Newsroom / service")), node("dd", entries[0].name));
        }
        panel.open = opened.has(panel.firstElementChild.dataset.entryTitle || panel.firstElementChild.textContent) || searching && publishers.size === 1;
        results.append(panel);
      } else {
        const panel = node("details", "", "md-group");
        const total = entries.reduce((sum, entry) => sum + rssTopicCount(entry), 0);
        const summary = countedSummary(publisher, total);
        panel.append(summary);
        panel.open = opened.has(summary.textContent) || searching && publishers.size === 1;
        for (const entry of entries) {
          const newsroom = renderEntry(entry);
          newsroom.open = opened.has(newsroom.firstElementChild.textContent);
          panel.append(newsroom);
        }
        results.append(panel);
      }
    }
    return publishers.size;
  }

  function refresh(keepOpen = false) {
    const opened = new Set(keepOpen ? [...results.querySelectorAll("details[open]")].map(panel => panel.firstElementChild.dataset.entryTitle || panel.firstElementChild.textContent) : []);
    const active = filters.filter(([, control]) => control.value);
    const tokens = normalize(search.value).trim().split(/\s+/).filter(Boolean);
    const matches = indexed.filter(({entry, terms}) => tokens.every(token => terms.includes(token)) &&
      active.every(([key, control]) => values(entry, key).includes(control.value)));
    matches.sort((a,b) => {
      const byName = collator.compare(a.entry.name,b.entry.name);
      const registerOrder = section === "library"
        ? Number(a.entry.areas.library.register) - Number(b.entry.areas.library.register)
        : 0;
      return registerOrder || (sort.value === "za" ? -byName
        : sort.value === "checked" ? b.date.localeCompare(a.date) || byName : byName);
    });
    try {
      sessionStorage.setItem(savedKey, JSON.stringify({
        query:search.value, sort:sort.value, group:grouping.value,
        filters:Object.fromEntries(active.map(([key, control]) => [key, control.value])),
      }));
    } catch {}
    count.textContent = matches.length.toLocaleString(locale) + " " + t("Treffer","results");
    bar.replaceChildren();
    for (const [, control] of active) {
      const chip = node("button", control.value + " ×");
      chip.type = "button";
      chip.setAttribute("aria-label", t("Filter entfernen: ","Remove filter: ") + control.value);
      chip.addEventListener("click", () => {control.value = ""; update();});
      bar.append(chip);
    }
    reset.hidden = !search.value && !active.length && sort.value === "az" && !grouping.value;
    results.replaceChildren();
    if (!matches.length) results.append(node("p", t("Keine passenden Einträge.","No matching entries.")));
    if (rssEntries) {
      more.hidden = limit >= renderRssResults(matches, opened, tokens.length > 0);
      return;
    }
    const groups = new Map();
    for (const {entry} of matches.slice(0, limit)) {
      const register = entry.areas.library?.register;
      const registerLabel = register ? t("Weitere Registereinträge","Additional register entries") : "";
      const firstLetter = normalize(entry.name).match(/[\p{L}\p{N}]/u)?.[0];
      const initialGroup = firstLetter && /\p{L}/u.test(firstLetter) ? firstLetter.toLocaleUpperCase(locale) : "#";
      const groupLabel = grouping.value === "initial" ? initialGroup
        : grouping.value ? (values(entry, grouping.value)[0] || unknown) : "";
      const label = [entry.publisher, registerLabel, groupLabel].filter(Boolean).join(" · ");
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(entry);
    }
    for (const [label, group] of groups) {
      const container = label ? node("details", "", "md-group") : results;
      if (label) {
        container.append(node("summary",label));
        if (opened.has(label) || (tokens.length && groups.size === 1)) container.open = true;
        results.append(container);
      }
      container.append(...group.map(entry => {
        const panel = renderEntry(entry);
        if (opened.has(panel.firstElementChild.dataset.entryTitle || panel.firstElementChild.textContent)) panel.open = true;
        return panel;
      }));
    }
    more.hidden = limit >= matches.length;
  }

  function update() {
    limit = PAGE_SIZE;
    refresh();
  }
  form.addEventListener("input", update);
  more.addEventListener("click", () => { limit += PAGE_SIZE; refresh(true); });
  reset.addEventListener("click", () => {
    form.reset();
    update();
    search.focus();
  });
  refresh();
}

start().catch(() => {
  const error = directory.querySelector("[role=status]") || directory.appendChild(node("p"));
  error.textContent = t("Das Medienverzeichnis konnte gerade nicht geladen werden.", "The media directory could not be loaded.");
});
