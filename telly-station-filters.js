const main = document.querySelector("main");
const filters = main.querySelector(".station-filters");
const search = filters.querySelector("[type=search]");
const sort = filters.querySelector("[name=sort]");
const type = filters.querySelector("[name=type]");
const category = filters.elements.namedItem("category");
const categoryOrder = new Map(Array.from(category?.options ?? [], (option, index) => [option.value, index]));
const categoryRank = (row) => categoryOrder.get(row.dataset.category) ?? categoryOrder.size;
const mediaLinks = [...main.querySelectorAll("[data-station-media]")];
const mediaTypes = new Map([["fernsehen", "tv"], ["radio", "radio"], ["mediatheken", "library"]]);
let selectedMedia = "";
const hideInactive = filters.elements.namedItem("hideInactive");
const hidePaid = filters.elements.namedItem("hidePaid");
const empty = main.querySelector(".station-empty");
const countries = [...main.querySelectorAll(".channel-country")];
const collator = new Intl.Collator(document.documentElement.lang, { numeric: true, sensitivity: "base" });
const normalize = (value) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

function refresh() {
  const query = normalize(search.value);
  const filtering = Boolean(query || type.value || category?.value || selectedMedia
    || hideInactive?.checked || hidePaid?.checked);
  let matches = 0;
  for (const country of countries) {
    let countryMatches = 0;
    for (const list of country.querySelectorAll(".channel-status")) {
      const rows = [...list.children];
      rows.sort((a, b) => {
        const alpha = collator.compare(a.dataset.name, b.dataset.name);
        if (sort.value === "category") return categoryRank(a) - categoryRank(b) || alpha;
        if (sort.value === "desc") return -alpha;
        if (sort.value === "active") return Number(b.dataset.active) - Number(a.dataset.active) || alpha;
        if (sort.value === "inactive") return Number(a.dataset.active) - Number(b.dataset.active) || alpha;
        return alpha;
      });
      let listMatches = 0;
      for (const row of rows) {
        const visible = (!selectedMedia || selectedMedia === list.dataset.media)
          && normalize(row.dataset.name).includes(query)
          && (!type.value || type.value === row.dataset.kind)
          && (!category?.value || category.value === row.dataset.category)
          && (row.dataset.category !== "erwachsene" || category?.value === "erwachsene")
          && (!hideInactive?.checked || row.dataset.active === "1")
          && (!hidePaid?.checked || row.dataset.access !== "pay");
        row.hidden = !visible;
        list.append(row);
        if (visible) listMatches++;
      }
      list.hidden = listMatches === 0;
      const section = list.closest(".station-section");
      section.hidden = list.hidden;
      section.querySelector(".station-section-count").textContent = listMatches;
      if (filtering && listMatches) section.open = true;
      countryMatches += listMatches;
    }
    country.hidden = countryMatches === 0;
    if (filtering && countryMatches) country.open = true;
    matches += countryMatches;
  }
  empty.hidden = matches !== 0;
}

function updateMedia() {
  const section = new URLSearchParams(location.search).get("bereich");
  selectedMedia = mediaTypes.get(section) || "";
  for (const link of mediaLinks) {
    if ((mediaTypes.get(link.dataset.stationMedia) || "") === selectedMedia) {
      link.setAttribute("aria-current", "true");
    } else {
      link.removeAttribute("aria-current");
    }
  }
  refresh();
}

for (const link of mediaLinks) {
  link.addEventListener("click", (event) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const url = new URL(location.href);
    const section = link.dataset.stationMedia;
    if (section) url.searchParams.set("bereich", section);
    else url.searchParams.delete("bereich");
    history.pushState(null, "", url);
    updateMedia();
  });
}

window.addEventListener("popstate", updateMedia);
filters.hidden = false;
updateMedia();
filters.addEventListener("input", refresh);
filters.addEventListener("change", refresh);
filters.addEventListener("submit", (event) => event.preventDefault());
