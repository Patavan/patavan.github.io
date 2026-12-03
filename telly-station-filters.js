const main = document.querySelector("main");
const filters = main.querySelector(".station-filters");
const search = filters.querySelector("[type=search]");
const sort = filters.querySelector("[name=sort]");
const status = filters.querySelector("[name=status]");
const type = filters.querySelector("[name=type]");
const access = filters.querySelector("[name=access]");
const media = filters.querySelector("[name=media]");
const hideInactive = filters.elements.namedItem("hideInactive");
const hidePaid = filters.elements.namedItem("hidePaid");
const empty = main.querySelector(".station-empty");
const countries = [...main.querySelectorAll(".channel-country")];
const collator = new Intl.Collator(document.documentElement.lang, { numeric: true, sensitivity: "base" });
const normalize = (value) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

function refresh() {
  const query = normalize(search.value);
  const filtering = Boolean(query || status.value || type.value || access.value || media?.value
    || hideInactive?.checked || hidePaid?.checked);
  let matches = 0;
  for (const country of countries) {
    let countryMatches = 0;
    for (const list of country.querySelectorAll(".channel-status")) {
      const rows = [...list.children];
      rows.sort((a, b) => {
        const alpha = collator.compare(a.dataset.name, b.dataset.name);
        if (sort.value === "desc") return -alpha;
        if (sort.value === "active") return Number(b.dataset.active) - Number(a.dataset.active) || alpha;
        if (sort.value === "inactive") return Number(a.dataset.active) - Number(b.dataset.active) || alpha;
        return alpha;
      });
      let listMatches = 0;
      for (const row of rows) {
        const visible = (!media?.value || media.value === list.dataset.media)
          && normalize(row.dataset.name).includes(query)
          && (!status.value || status.value === row.dataset.active)
          && (!type.value || type.value === row.dataset.kind)
          && (!access.value || access.value === row.dataset.access)
          && (!hideInactive?.checked || row.dataset.active === "1")
          && (!hidePaid?.checked || row.dataset.access !== "pay");
        row.hidden = !visible;
        list.append(row);
        if (visible) listMatches++;
      }
      list.hidden = listMatches === 0;
      list.closest(".station-section").hidden = list.hidden;
      countryMatches += listMatches;
    }
    country.hidden = countryMatches === 0;
    if (filtering && countryMatches) country.open = true;
    matches += countryMatches;
  }
  empty.hidden = matches !== 0;
}

filters.hidden = false;
filters.addEventListener("input", refresh);
filters.addEventListener("change", refresh);
filters.addEventListener("submit", (event) => event.preventDefault());
