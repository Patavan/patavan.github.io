const source = "https://raw.githubusercontent.com/Patavan/appwish/main/Ideenplattform.json";

export function appProfileURL(id, english, entry) {
  const profile = new URL(english ? "/app-profil.en.html" : "/app-profil.html", location.origin);
  profile.searchParams.set("app", id);
  profile.searchParams.set("von", entry);
  const locale = new URLSearchParams(location.search).get("lang");
  if (locale) profile.searchParams.set("lang", locale);
  return profile.href;
}

async function getApps(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error("Katalog nicht erreichbar");
  const { apps } = await response.json();
  if (!Array.isArray(apps)) throw new Error("Ungültiges Katalogformat");
  return apps;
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

export async function loadAppCatalog() {
  const appleStore = getAppleApps().catch(() => []);
  let records;
  let saved = false;
  try {
    records = await getApps(source);
  } catch {
    records = await getApps("/app-katalog.json");
    saved = true;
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
    apps.push({ id: String(record.id), name: record.name, url, icon, platforms: record.platforms });
  }
  return {apps, saved};
}
