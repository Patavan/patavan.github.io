"use strict";

function trafficCountryUrl(country) {
  const page = location.pathname.endsWith(".en.html") ? "/statistik-zugriffe-land.en.html" : "/statistik-zugriffe-land.html";
  const url = new URL(page, location.origin);
  url.searchParams.set("land", country);
  for (const id of ["from", "to"]) {
    const value = document.querySelector("#overview-" + id)?.value;
    if (value) url.searchParams.set(id, value);
  }
  const language = new URLSearchParams(location.search).get("lang");
  if (language) url.searchParams.set("lang", language);
  return url.href;
}

const trafficMapRenderer = (async () => {
  const panel = document.querySelector("[data-traffic-world-map]");
  if (!panel) return () => {};

  const {language, t} = await window.moFeatureTranslation;
  const names = new Intl.DisplayNames(language, {type: "region"});
  const collator = new Intl.Collator(language);
  const number = new Intl.NumberFormat(language);
  const percent = new Intl.NumberFormat(language, {style: "percent", maximumFractionDigits: 2});
  const svgNamespace = "http://www.w3.org/2000/svg";
  const canvas = panel.querySelector("[data-world-map-canvas]");
  const select = panel.querySelector("[data-world-map-country]");
  const status = panel.querySelector("[data-world-map-status]");
  const stats = panel.querySelector("[data-world-map-value]");
  const detail = panel.querySelector("[data-world-map-detail]");
  const shapes = new Map();
  let chart = null;
  let latest = 0;
  let total = 0;
  let countryCounts = new Map();
  let selection = "";

  const regionName = code => code === "ZZ" ? (t("Unbekannt", "Unknown")) : names.of(code);

  function countryOf(shape, inherited) {
    const id = (shape.getAttribute("id") || "").replace(/[-_]$/, "");
    if (/^[a-z]{2}$/.test(id)) return id.toUpperCase();
    const codes = (shape.getAttribute("class") || "").split(/\s+/).filter(code => /^[a-z]{2}$/.test(code) && code !== "eu");
    return codes.length ? codes[codes.length - 1].toUpperCase() : inherited;
  }

  function copyMapElement(source, country = "", inheritedLand = false, inheritedSmall = false) {
    if (!["g", "path", "circle"].includes(source.localName)) return null;
    const target = document.createElementNS(svgNamespace, source.localName);
    for (const attr of ["d", "cx", "cy", "r", "transform"]) {
      if (source.hasAttribute(attr)) target.setAttribute(attr, source.getAttribute(attr));
    }
    const classes = new Set((source.getAttribute("class") || "").split(/\s+/));
    const code = countryOf(source, country);
    const land = inheritedLand || classes.has("landxx") || classes.has("antxx") || classes.has("limitxx");
    const small = inheritedSmall || classes.has("limitxx");
    if (source.localName === "g") {
      for (const child of source.children) {
        const rendered = copyMapElement(child, code, land, small);
        if (rendered) target.append(rendered);
      }
    } else if (classes.has("oceanxx")) {
      target.setAttribute("class", "traffic-map-water");
    } else if (land || source.localName === "circle") {
      target.setAttribute("class", "traffic-map-land");
      if (source.localName === "circle" || small) target.classList.add("traffic-map-small");
      if (code) {
        target.dataset.country = code;
        const title = document.createElementNS(svgNamespace, "title");
        target.append(title);
        if (!shapes.has(code)) shapes.set(code, []);
        shapes.get(code).push({target, title});
      }
    } else {
      return null;
    }
    return target;
  }

  function describe(code) {
    const count = countryCounts.get(code) ?? 0;
    const share = percent.format(total ? count / total : 0);
    return `${regionName(code)} · ${number.format(count)} ${t("Aufrufe", "views")} · ${share}`;
  }

  function choose(code) {
    if (selection) for (const {target} of shapes.get(selection) ?? []) target.classList.remove("traffic-map-selected");
    selection = code;
    select.value = code;
    detail.hidden = !code;
    if (code) {
      for (const {target} of shapes.get(code) ?? []) target.classList.add("traffic-map-selected");
      stats.textContent = describe(code);
      detail.href = trafficCountryUrl(code);
    } else {
      stats.textContent = t("Wähle ein Land auf der Karte oder in der Liste.", "Select a country on the map or in the list.");
    }
  }

  function band(share) {
    if (!share) return 0;
    if (share <= .05) return 1;
    if (share <= .20) return 2;
    if (share <= .50) return 3;
    return 4;
  }

  let pending;
  function load() {
    if (pending) return pending;
    pending = fetch("/weltkarte.svg").then(async response => {
      if (!response.ok) throw new Error("Map unavailable");
      const source = new DOMParser().parseFromString(await response.text(), "image/svg+xml").documentElement;
      if (source.localName !== "svg") throw new Error("Invalid map");
      chart = document.createElementNS(svgNamespace, "svg");
      chart.setAttribute("viewBox", `0 0 ${Number(source.getAttribute("width"))} ${Number(source.getAttribute("height"))}`);
      chart.setAttribute("aria-hidden", "true");
      for (const child of source.children) {
        const rendered = copyMapElement(child);
        if (rendered) chart.append(rendered);
      }
      chart.addEventListener("click", event => {
        const country = event.target.closest("[data-country]")?.dataset.country;
        if (country) location.assign(trafficCountryUrl(country));
      });
      canvas.replaceChildren(chart);
      select.disabled = false;
      status.textContent = "";
    }).catch(error => {
      pending = null;
      throw error;
    });
    return pending;
  }

  select.addEventListener("change", () => choose(select.value));

  return async rows => {
    const request = ++latest;
    countryCounts = new Map(rows.map(({label, count}) => [label, count]));
    total = rows.reduce((sum, {count}) => sum + count, 0);
    try {
      await load();
      if (request !== latest) return;
      const codes = [...new Set([...shapes.keys(), ...countryCounts.keys()])]
        .sort((a, b) => collator.compare(regionName(a), regionName(b)));
      select.replaceChildren(new Option(t("Land auswählen", "Select a country"), ""));
      for (const code of codes) select.add(new Option(regionName(code), code));
      for (const [code, members] of shapes) {
        const share = total ? (countryCounts.get(code) ?? 0) / total : 0;
        for (const {target, title} of members) {
          target.dataset.band = band(share);
          title.textContent = describe(code);
        }
      }
      const busiest = [...rows].filter(row => row.label !== "ZZ").sort((a, b) => b.count - a.count)[0]?.label;
      choose(selection || busiest || "");
    } catch {
      if (request === latest) status.textContent = t("Die Karte konnte nicht geladen werden.", "Map unavailable.");
    }
  };
})();

async function renderTrafficWorldMap(rows) {
  return (await trafficMapRenderer)(rows);
}
