"use strict";

async function loadFlightCountry() {
  const code = new URLSearchParams(location.search).get("land");
  if (!code || !/^[A-Z]{2}$/.test(code)) return;

  const english = document.documentElement.lang.startsWith("en");
  const url = english ? "/statistik-flugplaetze.en.html" : "/statistik-flugplaetze.html";
  const response = await fetch(url);
  if (!response.ok) return;
  const page = new DOMParser().parseFromString(await response.text(), "text/html");
  const row = page.querySelector(`tr[data-flight-country="${code}"]`);
  if (!row) return;

  const country = row.cells[0].textContent;
  document.querySelector("#country-heading").textContent += ` · ${country}`;
  document.title = `${country} · ${document.title}`;
  const form = document.querySelector("#country-search");
  form.elements.namedItem("filter[Land]").value = code;

  const providerLink = document.querySelector("#country-dhv");
  const target = new URL(form.action);
  target.searchParams.set("filter[Land]", code);
  providerLink.href = target.href;

  const totals = document.querySelector("#country-totals");
  totals.querySelectorAll("dd").forEach((value, index) => {
    value.textContent = row.cells[index + 1].textContent;
  });
  for (const element of [totals, form, providerLink]) element.hidden = false;

  setupFlightPlaces(code, target, english).catch(console.error);

  for (const link of document.querySelectorAll(".language-options a[href]")) {
    const translation = new URL(link.href);
    translation.searchParams.set("land", code);
    link.href = translation.href;
  }
}

loadFlightCountry().catch(console.error);

async function setupFlightPlaces(country, target, english) {
  const section = document.querySelector("#flight-places");
  const sort = document.querySelector("#flight-place-sort");
  const search = document.querySelector("#flight-place-search");
  const postcode = document.querySelector("#flight-place-postcode");
  const type = document.querySelector("#flight-place-type");
  const status = document.querySelector("#flight-place-status");
  const list = document.querySelector("#flight-place-list");
  const more = document.querySelector("#flight-place-more");
  const language = document.documentElement.lang;
  const number = new Intl.NumberFormat(language);
  const collator = new Intl.Collator(language);
  const typeLabels = english
    ? { 1: "Take-off site", 2: "Landing site", 3: "DHV type 3" }
    : { 1: "Startplatz", 2: "Landeplatz", 3: "DHV-Typ 3" };
  let places = [];
  let limit = 50;

  const normalizePostcode = value => value.toUpperCase().replace(/[^A-Z0-9]/g, "");

  function render() {
    const query = search.value.trim().toLocaleLowerCase(language);
    const prefix = normalizePostcode(postcode.value);
    const selectedTypes = type.value === "both" ? ["1", "2"] : type.value ? [type.value] : null;
    const matches = places.filter(place =>
      (!selectedTypes || selectedTypes.includes(place.type)) && place.search.includes(query) &&
      (!prefix || normalizePostcode(place.postcode ?? "").startsWith(prefix)));
    if (sort.value === "desc") matches.reverse();
    status.textContent = english ? `${number.format(matches.length)} results` : `${number.format(matches.length)} Treffer`;
    list.replaceChildren();
    for (const place of matches.slice(0, limit)) {
      const row = document.createElement("details");
      const summary = document.createElement("summary");
      summary.textContent = place.name + " · " + (typeLabels[place.type] ?? place.type);
      const info = document.createElement("p");
      const postcodeLabel = place.postcode && (english ? "Postcode " : "PLZ ") + place.postcode;
      info.textContent = [place.site, postcodeLabel].filter(Boolean).join(" · ");
      const link = document.createElement("a");
      const url = new URL(target);
      url.searchParams.set("filter[Name]", place.site || place.name);
      link.href = url.href;
      link.textContent = english ? "Find this flying site on DHV" : "Fluggelände beim DHV suchen";
      row.append(summary, info, link);
      list.append(row);
    }
    more.hidden = limit >= matches.length;
  }

  const reset = () => { limit = 50; render(); };
  search.addEventListener("input", reset);
  postcode.addEventListener("input", reset);
  type.addEventListener("change", reset);
  sort.addEventListener("change", reset);
  more.addEventListener("click", () => { limit += 50; render(); });
  section.hidden = false;
  status.textContent = english ? "Loading sites…" : "Plätze werden geladen…";
  try {
    const response = await fetch("/flugplaetze-verzeichnis.json?v=postcode-filter");
    if (!response.ok) throw new Error("Flight place directory unavailable");
    const directory = await response.json();
    places = (directory[country] ?? []).map(place => ({
      ...place,
      search: [place.name, place.site].join(" ").toLocaleLowerCase(language),
    })).sort((a, b) => collator.compare(a.name, b.name));
    search.disabled = postcode.disabled = type.disabled = false;
    render();
  } catch (error) {
    status.textContent = english ? "The location list could not be loaded." : "Die Platzliste konnte nicht geladen werden.";
    console.error(error);
  }
}
