const english = document.documentElement.lang === "en";
const source = "https://raw.githubusercontent.com/Patavan/appwish/main/Ideenplattform.json";
const status = document.getElementById("catalog-status");

async function getApps(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error("Katalog nicht erreichbar");
  const { apps } = await response.json();
  if (!Array.isArray(apps)) throw new Error("Ungültiges Katalogformat");
  return apps;
}

function renderGroup(parent, title, apps) {
  const group = document.createElement("section");
  group.className = "platform";
  const heading = document.createElement("h3");
  heading.textContent = title;
  group.append(heading);
  if (!apps.length) {
    const empty = document.createElement("p");
    empty.textContent = (english ? "No apps currently listed." : "Derzeit keine Apps im Katalog.");
    group.append(empty);
  } else {
    const list = document.createElement("ul");
    for (const app of apps) {
      const row = document.createElement("li");
      const link = document.createElement("a");
      link.href = app.url.href;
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
      row.append(link);
      list.append(row);
    }
    group.append(list);
  }
  parent.append(group);
}

async function getAppleApps() {
  const url = "https://itunes.apple.com/lookup?id=1862457810&entity=software&country=de&limit=200";
  const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!response.ok) return [];
  const { results } = await response.json();
  return results.filter(app => app.wrapperType === "software" && app.artistId === 1862457810).map(app => ({
    id: String(app.trackId),
    name: app.trackName,
    storeURL: app.trackViewUrl,
    iconURL: app.artworkUrl100,
    platforms: ["iPhone", "iPad"].filter(platform => app.supportedDevices?.some(device => device.startsWith(platform)))
  }));
}

async function loadCatalog() {
  const appleStore = getAppleApps().catch(() => []);
  let records;
  try {
    records = await getApps(source);
    status.hidden = true;
  } catch {
    try {
      records = await getApps("/app-katalog.json");
      status.textContent = (english ? "Showing the saved catalog. The current list is unavailable." : "Gespeicherter Katalog. Die aktuelle Liste ist gerade nicht erreichbar.");
    } catch {
      status.textContent = (english ? "The app catalog could not be loaded." : "Der App-Katalog konnte gerade nicht geladen werden.");
      document.dispatchEvent(new Event("mo-app-catalog-rendered"));
      return;
    }
  }

  const byID = new Map(records.filter(record => record?.id != null).map(record => [String(record.id), record]));
  for (const app of await appleStore) {
    const existing = byID.get(app.id);
    byID.set(app.id, existing ? { ...existing, iconURL: app.iconURL || existing.iconURL } : app);
  }
  const apps = [];
  for (const record of byID.values()) {
    if (typeof record?.name !== "string" || !Array.isArray(record.platforms)) continue;
    let url;
    try { url = new URL(record.storeURL); } catch { continue; }
    if (!url || url.protocol !== "https:" || !["apps.apple.com", "play.google.com"].includes(url.hostname)) continue;
    let icon;
    try {
      const candidate = new URL(record.iconURL);
      const host = candidate.hostname;
      if (candidate.protocol === "https:" && (host.endsWith(".mzstatic.com") || host === "play-lh.googleusercontent.com")) icon = candidate;
    } catch {
      // The catalog can list apps without artwork.
    }
    apps.push({ name: record.name, url, icon, platforms: record.platforms.map(platform => String(platform).toLowerCase()) });
  }
  apps.sort((a, b) => a.name.localeCompare(b.name, "de"));
  const apple = document.getElementById("apple-apps");
  for (const [title, platform] of [["Mac", "mac"], ["iPad", "ipad"], ["iPhone", "iphone"]]) {
    renderGroup(apple, title, apps.filter(app => app.url.hostname === "apps.apple.com" && app.platforms.includes(platform)));
  }
  const android = apps.filter(app => app.url.hostname === "play.google.com");
  const androidParent = document.getElementById("android-apps");
  renderGroup(androidParent, (english ? "Android phones" : "Android-Smartphones"), android.filter(app => app.platforms.includes("android") || app.platforms.includes("android phone")));
  renderGroup(androidParent, (english ? "Android tablets" : "Android-Tablets"), android.filter(app => app.platforms.includes("android tablet")));
  document.dispatchEvent(new Event("mo-app-catalog-rendered"));
}

loadCatalog();
