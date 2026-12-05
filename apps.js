import {appProfileURL, loadAppCatalog} from "./app-catalog.js";

const english = document.documentElement.lang === "en";
const status = document.getElementById("catalog-status");

const programs = document.querySelector("#jump-program");
const systems = document.querySelector("#jump-system");

programs.addEventListener("change", () => {
  if (programs.value) location.assign(programs.value);
});
window.addEventListener("pageshow", () => { programs.selectedIndex = 0; });

function showSystem(group) {
  group.focus({preventScroll: true});
  group.scrollIntoView({block: "start"});
}

systems.addEventListener("change", () => {
  const group = document.getElementById(systems.value);
  if (!group) return;
  history.replaceState(null, "", "#" + group.id);
  showSystem(group);
});

function renderGroup(parent, title, platform, apps) {
  const group = document.createElement("section");
  group.className = "platform";
  group.id = "system-" + platform;
  group.tabIndex = -1;
  const heading = document.createElement("h3");
  heading.textContent = title;
  group.append(heading);
  if (!apps.length) {
    const empty = document.createElement("p");
    empty.textContent = (english ? "No apps currently listed." : "Derzeit keine Apps im Katalog.");
    group.append(empty);
  } else {
    const list = document.createElement("ul");
    const options = document.createElement("optgroup");
    options.label = title;
    const duplicateNames = new Set(apps.filter((entry, index) =>
      apps.findIndex(other => other.name === entry.name) !== index).map(entry => entry.name));
    for (const app of apps) {
      const row = document.createElement("li");
      const link = document.createElement("a");
      const profile = new URL(appProfileURL(app.id, english, "katalog"));
      profile.searchParams.set("system", platform);
      link.href = profile.href;
      if (app.icon) {
        const icon = document.createElement("img");
        icon.className = "app-icon";
        icon.alt = "";
        icon.width = 40;
        icon.height = 40;
        icon.loading = "lazy";
        icon.addEventListener("error", () => icon.remove(), { once: true });
        icon.src = app.icon.href;
        link.append(icon);
      }
      const name = document.createElement("span");
      name.className = "app-name";
      name.textContent = app.name.replaceAll("_", " ");
      link.append(name);
      const optionLabel = duplicateNames.has(app.name) ? name.textContent + " · App Store ID " + app.id : name.textContent;
      if (duplicateNames.has(app.name)) link.setAttribute("aria-label", optionLabel);
      options.append(new Option(optionLabel, link.href));
      row.append(link);
      list.append(row);
    }
    group.append(list);
    programs.append(options);
  }
  parent.append(group);
}

async function loadCatalog() {
  let apps;
  try {
    const catalog = await loadAppCatalog();
    apps = catalog.apps;
    if (catalog.saved) {
      status.textContent = english ? "Showing the saved catalog. The current list is unavailable."
        : "Gespeicherter Katalog. Die aktuelle Liste ist gerade nicht erreichbar.";
    } else {
      status.hidden = true;
    }
  } catch {
    status.textContent = english ? "The app catalog could not be loaded."
      : "Der App-Katalog konnte gerade nicht geladen werden.";
    document.dispatchEvent(new Event("mo-app-catalog-rendered"));
    return;
  }
  for (const app of apps) app.platforms = app.platforms.map(platform => String(platform).toLowerCase());
  apps.sort((a, b) => a.name.localeCompare(b.name, "de"));
  const apple = document.getElementById("apple-apps");
  for (const [title, platform] of [["Mac", "mac"], ["iPad", "ipad"], ["iPhone", "iphone"]]) {
    renderGroup(apple, title, platform, apps.filter(app => app.url.hostname === "apps.apple.com" && app.platforms.includes(platform)));
  }
  const android = apps.filter(app => app.url.hostname === "play.google.com");
  const androidParent = document.getElementById("android-apps");
  renderGroup(androidParent, (english ? "Android phones" : "Android-Smartphones"), "android-phone", android.filter(app => app.platforms.includes("android") || app.platforms.includes("android phone")));
  renderGroup(androidParent, (english ? "Android tablets" : "Android-Tablets"), "android-tablet", android.filter(app => app.platforms.includes("android tablet")));
  programs.disabled = programs.options.length === 1;
  for (const option of systems.options) {
    if (option.value) option.disabled = !document.getElementById(option.value);
  }
  const initialGroup = [...systems.options].find(option => option.value && "#" + option.value === location.hash);
  if (initialGroup && !initialGroup.disabled) {
    systems.value = initialGroup.value;
    showSystem(document.getElementById(initialGroup.value));
  }
  document.dispatchEvent(new Event("mo-app-catalog-rendered"));
}

loadCatalog();
