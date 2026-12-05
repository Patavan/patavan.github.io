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
const countFormatter = new Intl.NumberFormat(document.documentElement.lang);
const countryCounts = countries.map(country => {
  const count = document.createElement("span");
  count.className = "directory-row-count";
  country.querySelector(":scope > summary").append(count);
  return count;
});
const collator = new Intl.Collator(document.documentElement.lang, { numeric: true, sensitivity: "base" });
const normalize = (value) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

function refresh() {
  const query = normalize(search.value);
  const filtering = Boolean(query || type.value || category?.value || selectedMedia
    || hideInactive?.checked || hidePaid?.checked);
  let matches = 0;
  for (const [index, country] of countries.entries()) {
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
          && normalize([row.dataset.name, row.dataset.aliases ?? ""].join(" ")).includes(query)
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
    countryCounts[index].textContent = countFormatter.format(countryMatches);
    country.hidden = countryMatches === 0;
    if (filtering && countryMatches) country.open = true;
    matches += countryMatches;
  }
  const formatted = new Intl.NumberFormat(document.documentElement.lang).format(matches);
  document.querySelector(".station-results").textContent =
    formatted + (document.documentElement.lang.startsWith("en") ? " results" : " Treffer");
  empty.hidden = matches !== 0;
}

// Reviewed catalogue additions for the two public directory pages.
const reviewedDirectoryEntries = [
    ["🇩🇪","radio","104.6 RTL","regional","private","free",true],
  ["🇩🇪","radio","Berliner Rundfunk 91.4","regional","private","free",true],
  ["🇩🇪","radio","JAM FM","musik","private","free",true],
  ["🇩🇪","radio","Hitradio antenne 1","regional","private","free",true,"Antenne 1"],
  ["🇩🇪","radio","radio SAW","regional","private","free",true],
  ["🇩🇪","radio","HITRADIO RTL Sachsen","regional","private","free",true],
  ["🇩🇪","radio","HIT RADIO FFH","regional","private","free",true,"FFH"],
  ["🇨🇭","radio","Radio Zürisee","regional","private","free",true],
  ["🇨🇭","radio","Radio Basilisk","regional","private","free",true],
  ["🇨🇭","radio","Radio Ticino","regional","private","free",true],
  ["🇦🇹","tv","KT1","regional","private","free",true],
  ["🇩🇪","radio","NIUS Radio","nachrichten","private","free",true],
  ["🇩🇪","tv","Sky Sport (Senderfamilie)","sport","private","pay",true,"Sky Sport"],
  ["🇩🇪","tv","Sky Cinema (Senderfamilie)","film-serien","private","pay",true,"Sky Cinema"],
  ["🇦🇹","tv","N1 TV","regional","private","unknown",true],
  ["🇦🇹","tv","WNTV","regional","private","unknown",true],
  ["🇦🇹","tv","TV1 Oberösterreich","regional","private","unknown",true,"TV1 OÖ"],
  ["🇦🇹","tv","RTS Salzburg","regional","private","unknown",true],
  ["🇦🇹","tv","Kanal3","regional","private","unknown",true],
  ["🇦🇹","radio","oe24 Radio","allgemein","private","free",true],
  ["🇦🇹","radio","Antenne Österreich","musik","private","free",true],
  ["🇦🇹","radio","LoungeFM","musik","private","free",true],
  ["🇨🇭","tv","blue Zoom D","sport","private","free",true,"blue Zoom"],
  ["🇨🇭","tv","Star TV","allgemein","private","unknown",true],
  ["🇨🇭","tv","Wetter.tv","shopping","private","unknown",true],
  ["🇨🇭","tv","Kanal 9 / Canal 9","regional","private","unknown",true],
  ["🇨🇭","tv","Schaffhauser Fernsehen","regional","private","unknown",true,"SHf"],
  ["🇩🇪","tv","123.live","shopping","private","free",true,"1-2-3.tv"],
  ["🇩🇪","tv","Discovery Channel","doku","private","pay",true],
  ["🇦🇹","radio","ENERGY Österreich","musik","private","free",true,"Energy"],
  ["🇩🇪","tv","Universal TV","film-serien","private","pay",true],
  ["🇩🇪","tv","Rhein-Neckar Fernsehen","regional","private","unknown",true,"RNF"],
  ["🇩🇪","tv","Animal Planet","doku","private","pay",true],
  ["🇩🇪","radio","apollo radio)))","musik","private","free",true,"Apollo Radio."],
  ["🇩🇪","radio","Radio Regenbogen","musik","private","free",true],
  ["🇦🇹","radio","ROCK ANTENNE Österreich","musik","private","free",true],
  ["🇦🇹","radio","Radio Maria Österreich","kultur","private","free",true,"Radio Maria"],
  ["🇦🇹","radio","Radio Arabella","musik","private","free",true,"Arabella"],
  ["🇨🇭","radio","Radio TOP","regional","private","free",true],
  ["🇨🇭","radio","Radio Eviva","musik","private","free",true],
  ["🇨🇭","radio","Rouge FM","musik","private","unknown",true,"Rouges FM"],
  ["🇨🇭","radio","LFM","regional","private","unknown",true],
  ["🇨🇭","radio","One FM","musik","private","free",true],
  ["🇩🇪","tv","Crime + Investigation","doku","private","pay",true],
  ["🇩🇪","tv","Hamburg 1","regional","private","unknown",true],
  ["🇩🇪","tv","tv.berlin","regional","private","unknown",true],
  ["🇩🇪","tv","Sachsen Fernsehen","regional","private","unknown",true],
  ["🇨🇭","tv","TeleBielingue","regional","private","unknown",true],
  ["🇩🇪", "tv", "HSE", "shopping", "private", "free", true],
  ["🇩🇪", "radio", "egoFM", "musik", "private", "free", true],
  ["🇦🇹", "tv", "FS1", "regional", "private", "free", true],
  ["🇨🇭", "radio", "Radio X", "regional", "private", "free", true],
  ["🇨🇭", "tv", "SAT.1 Schweiz", "allgemein", "private", "unknown", true],
  ["🇨🇭", "tv", "Kabel Eins Schweiz", "allgemein", "private", "unknown", true],
["🇩🇪", "radio", "BR24live", "nachrichten", "public", "free", false],
  ["🇩🇪", "radio", "PULS", "musik", "public", "free", false],
  ["🇩🇪", "radio", "BR Schlager", "musik", "public", "free", false],
  ["🇩🇪", "radio", "MDR Klassik", "musik", "public", "free", false],
  ["🇩🇪", "radio", "DASDING vom hr", "kinder", "public", "free", true, "YOU FM"],
  ["🇩🇪", "radio", "DASDING vom SR", "kinder", "public", "free", true, "UnserDing"],
  ["🇩🇪", "radio", "Antenne Bayern", "musik", "private", "free", true],
  ["🇩🇪", "radio", "Schlager Radio", "musik", "private", "free", true],
  ["🇩🇪", "radio", "ffn", "regional", "private", "free", true],
  ["🇩🇪", "radio", "FluxFM", "musik", "private", "free", true],
  ["🇦🇹", "tv", "Kurier TV", "regional", "private", "unknown", true],
  ["🇦🇹", "tv", "DORFTV", "regional", "private", "free", true],
  ["🇨🇭", "radio", "Radio 3FACH", "regional", "private", "free", true],
];

const verifiedDirectoryEnglish = document.documentElement.lang.startsWith("en");
for (const [flag, medium, name, categoryKey, kind, access, active, aliases] of reviewedDirectoryEntries) {
  const country = countries.find((section) => section.querySelector("summary")?.textContent.includes(flag));
  const list = country?.querySelector('.channel-status[data-media="' + medium + '"]');
  if (!list || Array.from(list.children).some((entry) => normalize(entry.dataset.name) === normalize(name))) continue;
  const row = document.createElement("li");
  Object.assign(row.dataset, { name, category: categoryKey, kind, access, active: active ? "1" : "0", aliases: aliases ?? "" });
  const title = document.createElement("strong");
  title.textContent = name;
  const status = document.createElement("span");
  status.className = active ? "active" : "inactive";
  status.textContent = active
    ? (medium === "library" ? (verifiedDirectoryEnglish ? "✓ With the provider" : "✓ Beim Anbieter")
      : (verifiedDirectoryEnglish ? "✓ Station listed" : "✓ Sender gelistet"))
    : (verifiedDirectoryEnglish ? "— Discontinued as a station" : "— Als Sender eingestellt");
  row.append(title, status);
  list.append(row);
}
// Complete the public metadata from the values already used by the filters.
const directoryText = (german, english) => verifiedDirectoryEnglish ? english : german;
const directoryUnknown = directoryText("Unbekannt", "Unknown");
const directoryUnconfirmed = directoryText("Nicht bestätigt", "Unconfirmed");
const directoryOperators = {
  public: directoryText("Öffentlich-rechtlich", "Public service"),
  private: directoryText("Privat", "Private"),
};
const directoryAccess = {
  free: directoryText("Kostenlos", "Free"),
  pay: directoryText("Pay-TV / Bezahlfernsehen", "Pay-TV"),
};
const directoryCategories = new Map(Array.from(category?.options ?? [], (option) => [option.value, option.textContent.trim()]));

function completeDirectoryMetadata(row) {
  const title = row.querySelector("strong");
  if (!title) return;
  let content = row.querySelector(":scope > div");
  if (!content) {
    content = document.createElement("div");
    row.prepend(content);
    content.append(title);
  }
  let metadata = content.querySelector(".station-meta");
  if (!metadata) {
    metadata = document.createElement("dl");
    metadata.className = "station-meta";
    title.after(metadata);
  }
  const addField = (prefix, valueClass, label, value) => {
    const existing = Array.from(metadata.children).find((field) =>
      field.querySelector("dt")?.textContent.trim() === label ||
      (prefix && Array.from(field.classList).some((className) => className.startsWith(prefix))));
    if (existing) return;
    const field = document.createElement("div");
    field.className = valueClass ? "station-field " + valueClass : "station-field";
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    term.textContent = label;
    description.textContent = value;
    field.append(term, description);
    metadata.append(field);
  };
  const { kind, access, category: categoryKey } = row.dataset;
  const operator = directoryOperators[kind];
  const tariff = directoryAccess[access];
  addField("broadcaster-", operator && "broadcaster-" + kind,
    directoryText("Senderart", "Broadcaster"), operator ?? directoryUnknown);
  addField("access-", tariff && "access-" + access,
    directoryText("Zugang", "Access"), tariff ?? directoryUnknown);
  addField("", "", directoryText("Kategorie", "Category"),
    (categoryKey && directoryCategories.get(categoryKey)) || directoryUnknown);
  addField("route-", "", directoryText("Wiedergabe", "Playback"), directoryUnconfirmed);
  addField("programme-", "", directoryText("Programm", "Schedule"), directoryUnconfirmed);
  if (!content.querySelector(".station-date")) {
    const activity = document.createElement("div");
    activity.className = "station-date";
    activity.textContent = directoryText("Letzte Aktivität nicht erfasst", "Last activity not recorded");
    metadata.after(activity);
  }
}

for (const row of main.querySelectorAll('.channel-status:is([data-media="tv"], [data-media="radio"]) > li')) {
  completeDirectoryMetadata(row);
}

// Verified against broadcaster live-player listings and published schedules on 2026-12-03.
// A provider player is distinct from playback built into TellyBeam.
const confirmedBroadcastDetails = [
  // ARD Sounds: live radio directory; station-specific schedules are recorded below.
  ["🇩🇪", "radio", { access: "free", provider: true }, "1LIVE|1LIVE diGGi|Antenne Brandenburg|Bayern 1|Bayern 2|Bayern 3|BR Heimat|BR-Klassik|BR24|Bremen Eins|Bremen NEXT|Bremen Vier|Bremen Zwei|COSMO|DASDING|DASDING vom hr|DASDING vom SR|Die Maus|Fritz|hr-iNFO|hr1|hr2-kultur|hr3|hr4|MDR Aktuell|MDR JUMP|MDR Kultur|MDR Sachsen|MDR Sachsen-Anhalt|MDR Schlagerwelt|MDR SPUTNIK|MDR Thüringen|N-JOY|NDR 1 Niedersachsen|NDR 1 Radio MV|NDR 1 Welle Nord|NDR 2|NDR 90,3|NDR Info|NDR Kultur|NDR Schlager|radio3|radioeins|rbb 88.8|rbb24 Inforadio|SR 1|SR 3 Saarlandwelle|SR Kultur|SWR Aktuell|SWR Kultur|SWR1 Baden-Württemberg|SWR1 Rheinland-Pfalz|SWR3|WDR 2|WDR 3|WDR 4|WDR 5"],
  ["🇩🇪", "radio", { access: "free", provider: true }, "Dokumente und Debatten"],
  ["🇩🇪", "radio", { schedule: true }, "COSMO|DASDING"],
  ["🇩🇪", "radio", { access: "free", provider: true, schedule: true }, "Deutschlandfunk|Deutschlandfunk Kultur|Deutschlandfunk Nova|Antenne Bayern|ffn|Radio Regenbogen"],
  // ORF Sound lists the three national and nine regional stations.
  ["🇦🇹", "radio", { access: "free", provider: true }, "Ö1|Hitradio Ö3|FM4|Radio Burgenland|Radio Kärnten|Radio Niederösterreich|Radio Oberösterreich|Radio Salzburg|Radio Steiermark|Radio Tirol|Radio Vorarlberg|Radio Wien"],
  ["🇦🇹", "radio", { schedule: true }, "Ö1|Hitradio Ö3|FM4"],
  ["🇦🇹", "radio", { access: "free", provider: true }, "ENERGY Österreich|ROCK ANTENNE Österreich|Radio Maria Österreich"],
  // Play SRF, SRF Radio and the SRF programme guides.
  ["🇨🇭", "radio", { access: "free", provider: true, schedule: true }, "Radio SRF 1|Radio SRF 2 Kultur|Radio SRF 3|Radio SRF 4 News|Radio SRF Musikwelle|Radio SRF Virus"],
  ["🇨🇭", "tv", { access: "free", provider: true, schedule: true }, "SRF 1|SRF zwei|SRF info"],
  // ARD Mediathek and ZDF live TV programme grids.
  ["🇩🇪", "tv", { access: "free", provider: true, schedule: true }, "Das Erste|tagesschau24|phoenix|ONE|ARD alpha|BR Fernsehen|hr-fernsehen|MDR Fernsehen|NDR Fernsehen|Radio Bremen TV|rbb Fernsehen|SR Fernsehen|SWR Fernsehen|WDR Fernsehen|ZDF|ZDFneo|ZDFinfo|3sat|arte|KiKA"],
  // DAZN 1/2 require a subscription with a distribution partner; the online event calendar does not establish a channel schedule.
  ["🇩🇪", "tv", { access: "pay", provider: true }, "DAZN 1|DAZN 2"],
  // Official ORF TV schedule and the JOYN ATV and PULS 4 live pages.
  ["🇦🇹", "tv", { schedule: true }, "ORF 1|ORF 2|ORF III|ORF Sport+|ORF Kids"],
  ["🇦🇹", "tv", { access: "free", provider: true, schedule: true }, "ATV|PULS 4"],
];

for (const [flag, medium, details, names] of confirmedBroadcastDetails) {
  const country = countries.find((section) => section.querySelector("summary")?.textContent.includes(flag));
  const list = country?.querySelector('.channel-status[data-media="' + medium + '"]');
  if (!list) continue;
  const confirmedNames = new Set(names.split("|"));
  for (const row of list.children) {
    if (!confirmedNames.has(row.dataset.name) || row.dataset.active !== "1") continue;
    const metadata = row.querySelector(".station-meta");
    if (!metadata) continue;
    const field = (label) => Array.from(metadata.children).find((element) =>
      element.querySelector("dt")?.textContent.trim() === label);
    if (details.access) {
      const access = field(directoryText("Zugang", "Access"));
      row.dataset.access = details.access;
      if (access) {
        access.classList.remove("access-free", "access-pay");
        access.classList.add("access-" + details.access);
        access.querySelector("dd").textContent = directoryAccess[details.access];
      }
    }
    if (details.provider) {
      const playback = field(directoryText("Wiedergabe", "Playback"));
      if (playback?.querySelector("dd")?.textContent === directoryUnconfirmed) {
        playback.classList.add("route-provider");
        playback.querySelector("dd").textContent = directoryText("Beim Anbieter", "With the provider");
      }
    }
    if (details.schedule) {
      const schedule = field(directoryText("Programm", "Schedule"));
      if (schedule) schedule.querySelector("dd").textContent =
        directoryText("Offizieller Sendeplan vorhanden", "Official schedule available");
    }
    const activity = row.querySelector(".station-date");
    if (activity && !activity.querySelector("time")) {
      const date = document.createElement("time");
      date.dateTime = "2026-12-03";
      date.textContent = verifiedDirectoryEnglish ? "3 Dec 2026" : "03.12.2026";
      activity.append(" · " + directoryText("Angaben geprüft ", "Details checked "), date);
    }
  }
}

refresh();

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

async function showCatalogueUpdateTime() {
  const time = main.querySelector("[data-catalogue-updated]");
  const path = location.pathname.split("/").pop();
  if (!time || !["telly-daten.html", "telly-daten.en.html",
    "tellyfolio-sender.html", "tellyfolio-sender.en.html"].includes(path)) return;
  const endpoint = new URL("https://api.github.com/repos/Patavan/patavan.github.io/commits");
  endpoint.search = new URLSearchParams({ path, sha: "main", per_page: "1" });
  try {
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return;
    const commits = await response.json();
    const stamp = commits[0]?.commit?.committer?.date;
    const date = new Date(stamp);
    if (!Number.isFinite(date.getTime()) || date.getTime() < Date.parse(time.dateTime)) return;
    const formatter = new Intl.DateTimeFormat(document.documentElement.lang, {
      day: "numeric", month: "long", year: "numeric",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
      timeZone: "Europe/Berlin", timeZoneName: "short",
    });
    time.dateTime = date.toISOString();
    time.textContent = formatter.format(date);
  } catch {
    // Keep the published timestamp if GitHub's public API is unavailable.
  }
}

showCatalogueUpdateTime();
