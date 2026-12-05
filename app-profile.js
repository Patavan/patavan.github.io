"use strict";

(async () => {
  const title = document.querySelector("#app-profile-title");
  const status = document.querySelector("#app-profile-status");
  const content = document.querySelector("#app-profile-content");
  const params = new URLSearchParams(location.search);
  const id = params.get("app");
  const english = document.documentElement.lang.startsWith("en");
  const language = english ? "en" : "de";
  const t = (de, en) => english ? en : de;
  const unknown = t("Noch nicht bestätigt", "Not yet confirmed");
  const currency = new Intl.NumberFormat(language, {style: "currency", currency: "EUR"});
  const dateFormat = new Intl.DateTimeFormat(language, {dateStyle: "long", timeZone: "UTC"});
  const countries = new Intl.DisplayNames(language, {type: "region"});
  const listFormat = new Intl.ListFormat(language);
  const formatDate = date => dateFormat.format(new Date(date + "T00:00:00Z"));

  const entryPoint = params.get("von");
  const fromCatalog = entryPoint === "katalog";
  const returnTarget = new URL(fromCatalog
    ? (english ? "/apps.en.html" : "/apps.html")
    : (english ? "/statistik-apps.en.html" : "/statistik-apps.html"), location.origin);
  const locale = params.get("lang");
  if (locale) returnTarget.searchParams.set("lang", locale);
  const platform = params.get("system");
  const validPlatform = fromCatalog && ["mac", "ipad", "iphone", "android-phone", "android-tablet"].includes(platform);
  if (validPlatform) returnTarget.hash = "system-" + platform;
  for (const contextLink of document.querySelectorAll("[data-app-profile-return]")) {
    contextLink.href = returnTarget.href;
    if (fromCatalog) contextLink.textContent = t("← Zu allen Apps", "← All apps");
  }

  if (id) {
    for (const link of document.querySelectorAll(".language-options a[lang]")) {
      const target = new URL(link.href);
      target.searchParams.set("app", id);
      if (entryPoint === "katalog" || entryPoint === "statistik") target.searchParams.set("von", entryPoint);
      if (validPlatform) target.searchParams.set("system", platform);
      link.href = target.href;
    }
  }

  function element(tag, value = "", className) {
    const node = document.createElement(tag);
    if (value) node.textContent = value;
    if (className) node.className = className;
    return node;
  }

  const stateLabels = {
    confirmed: t("Bestätigt", "Confirmed"),
    pending: t("Offen", "Pending"),
    excluded: t("Entfällt", "Not applicable"),
    failed: t("Störung bestätigt", "Failure confirmed"),
  };

  function section(heading, theme) {
    const node = element("section", "", "app-profile-section");
    node.dataset.theme = theme;
    node.append(element("h2", heading));
    content.append(node);
    return node;
  }

  function fields(entries) {
    const list = element("dl", "", "app-profile-grid");
    for (const [label, value, state, layout] of entries) {
      const field = element("div", "", layout === "metric" ? "app-profile-metric" : "");
      const term = element("dt", label);
      field.append(term, element("dd", value));
      if (state) {
        field.dataset.state = state;
        field.append(element("dd", stateLabels[state], "app-profile-status-chip"));
      }
      list.append(field);
    }
    return list;
  }

  function link(label, url, className) {
    const node = element("a", label, className);
    node.href = url;
    return node;
  }

  function dated(date) {
    const time = element("time", formatDate(date));
    time.dateTime = date;
    return time;
  }

  async function renderShowcases(records, load) {
    const panel = section(t("App-Vorstellungen", "App showcases"), "showcases");
    try {
      const channels = await load("/publikationskanaele.json");
      const states = {
        prepared: [t("Vorbereitet", "Prepared"), "submitted"],
        submitted: [t("Eingereicht", "Submitted"), "submitted"],
        accepted: [t("Angenommen", "Accepted"), "confirmed"],
        published: [t("Veröffentlicht", "Published"), "published"],
        declined: [t("Abgelehnt", "Declined"), "excluded"],
      };
      const list = element("ul", "", "app-profile-showcase-list");
      for (const channel of channels) {
        const events = (records?.[channel.id] ?? [])
          .filter(event => Object.hasOwn(states, event.status) && /^\d{4}-\d{2}-\d{2}$/.test(event.date))
          .sort((a, b) => a.date.localeCompare(b.date));
        const latest = events.at(-1);
        const [label, state] = latest ? states[latest.status]
          : [t("Noch nicht eingereicht", "Not yet submitted"), "pending"];
        const row = element("li");
        const summary = element("div", "", "app-profile-showcase-row");
        const published = latest?.status === "published" && latest.url?.startsWith("https://");
        const badge = element("span", label, "app-profile-showcase-chip");
        badge.dataset.state = state;
        summary.append(link(channel.name, published ? latest.url : channel.url), badge);
        summary.append(latest ? dated(latest.date) : element("span", "–", "app-profile-showcase-date"));
        row.append(summary);
        if (events.length > 1) {
          const details = element("details", "", "app-profile-showcase-history");
          details.append(element("summary", t("Verlauf", "History")));
          const history = element("ul");
          for (const event of events) {
            const item = element("li");
            item.append(dated(event.date), document.createTextNode(" · " + states[event.status][0]));
            history.append(item);
          }
          details.append(history);
          row.append(details);
        }
        list.append(row);
      }
      panel.append(list);
    } catch {
      panel.append(element("p", t("Die Liste der Websites ist gerade nicht verfügbar.", "The list of websites is temporarily unavailable.")));
    }
  }

  try {
    const load = async path => {
      const response = await fetch(path);
      if (!response.ok) throw new Error("App catalog unavailable");
      return response.json();
    };
    const [catalog, data] = await Promise.all([load("/app-katalog.json"), load("/app-profile-data.json?v=showcases")]);
    const app = catalog.apps.find(record => record.id === id);
    const profile = Object.hasOwn(data.apps, id) ? data.apps[id] : null;
    if (!app || !profile) {
      const {loadAppCatalog} = await import("./app-catalog.js");
      const entry = app
        ? {name: app.name, platforms: app.platforms, url: new URL(app.storeURL)}
        : id && (await loadAppCatalog()).apps.find(record => record.id === id);
      if (!entry) {
        status.textContent = t("Diese App wurde nicht gefunden.", "This app could not be found.");
        return;
      }

      title.textContent = entry.name;
      document.title = entry.name + " · MO Apps";
      const details = section(t("Plattformen", "Platforms"), "release");
      details.append(fields([[t("Verfügbar für", "Available for"), listFormat.format(entry.platforms) || unknown]]));
      const store = element("div", "", "app-profile-store-links");
      const storeLabel = entry.url.hostname === "play.google.com"
        ? t("In Google Play öffnen", "Open in Google Play")
        : t("Im Apple App Store öffnen", "Open in the Apple App Store");
      store.append(link(storeLabel, entry.url, "app-profile-store"));
      content.append(details, store);
      await renderShowcases(data.showcases?.[id], load);
      status.textContent = "";
      return;
    }

    title.textContent = app.name;
    document.title = app.name + " · MO Apps";
    content.append(element("p", profile.description[language], "app-profile-intro"));

    const features = section(t("Was steckt in der App?", "What’s in the app?"), "features");
    const featureGrid = element("ul", "", "app-profile-feature-grid");
    for (const feature of profile.features) {
      const row = element("li");
      row.append(element("h3", feature.title[language]), element("p", feature.description[language]));
      featureGrid.append(row);
    }
    features.append(featureGrid);

    const details = section(t("Entwicklung und Veröffentlichung", "Development and release"), "release");
    if (app.platforms.length) {
      const platformHeading = element("h3", t("Verfügbar für", "Available for"), "app-profile-platform-heading");
      const platforms = element("ul", "", "app-profile-platforms");
      for (const platform of app.platforms) {
        const badge = element("li");
        const icon = element("span", "", "app-profile-platform-icon");
        badge.dataset.platform = platform;
        icon.setAttribute("aria-hidden", "true");
        badge.append(icon, element("span", platform));
        platforms.append(badge);
      }
      details.append(platformHeading, platforms);
    }
    details.append(fields([
      [t("Entwickelt von", "Developed by"), profile.developer],
      [t("Projektseriennummer", "Project serial number"), profile.projectSerial || unknown,
        profile.projectSerial ? "confirmed" : "pending"],
      [t("iOS-Mindestversion laut Apple", "Minimum iOS version listed by Apple"), profile.minimumOS, null, "metric"],
      [t("Erstveröffentlichung", "First release"), formatDate(profile.release), null, "metric"],
      [t("Aktuelle Store-Version", "Current store version"), profile.version, null, "metric"],
      ...(profile.projectBuild?.version === profile.version ? [[
        t("AppForge-Build für iPhone und iPad", "AppForge build for iPhone and iPad"),
        profile.projectBuild.number, null, "metric",
      ]] : []),
      [t("Build-Datum", "Build date"), profile.buildDate ? formatDate(profile.buildDate) : unknown, profile.buildDate ? "confirmed" : "pending", "metric"],
      [t("Bestätigte App-Store-Länder", "Verified App Store markets"), listFormat.format(profile.markets.map(code => countries.of(code)))],
    ]));
    const store = element("div", "", "app-profile-store-links");
    store.append(link(t("Im Apple App Store öffnen", "Open in the Apple App Store"), app.storeURL, "app-profile-store"));
    if (profile.relatedStore) {
      store.append(link(t("Weitere Ausgabe im Apple App Store öffnen", "Open the other edition in the Apple App Store"),
        profile.relatedStore, "app-profile-store"));
    }
    content.append(store);

    const pricing = section(t("Preise und Freischaltung", "Prices and unlocking"), "pricing");
    pricing.append(fields([
      [t("Downloadpreis im deutschen App Store", "Download price in the German App Store"),
        profile.downloadPrice === 0 ? t("Kostenlos", "Free") : currency.format(profile.downloadPrice), "confirmed", "metric"],
      ...profile.offers.map(offer => [offer.name[language], currency.format(offer.eur), "confirmed", "metric"]),
    ]));
    if (!profile.offers.length) {
      const note = element("p", t("In-App-Käufe, Testdauer und Freischaltbedingungen sind hier noch nicht bestätigt.",
        "In-app purchases, trial length and unlocking terms have not been verified here."), "app-profile-note");
      note.dataset.state = "pending";
      pricing.append(note);
    }

    const advertising = section(t("Werbung", "Advertising"), "advertising");
    const ads = profile.advertising;
    const provider = ads.provider[language];
    const placement = ads.description[language];
    const liveState = ads.adFree ? "excluded" : ads.deliveryState || "pending";
    const delivery = {
      excluded: t("Entfällt laut Store-Angabe", "Not applicable according to the store"),
      confirmed: t("Auf einem Gerät erfolgreich geprüft", "Successfully tested on a device"),
      failed: t("Bei der Geräteprüfung fehlgeschlagen", "Failed during device testing"),
      pending: t("Auf einem Gerät noch nicht geprüft", "Not yet tested on a device"),
    };
    advertising.append(fields([
      [t("Einbau und Platzierung", "Integration and placement"), placement || unknown,
        ads.adFree ? "excluded" : ads.placementVerified ? "confirmed" : "pending"],
      [t("Werbeanbieter", "Ad provider"), provider || unknown,
        ads.adFree ? "excluded" : provider ? "confirmed" : "pending"],
      [t("Live-Auslieferung", "Live ad delivery"), delivery[liveState], liveState],
    ]));

    const history = section(t("Erstveröffentlichung und App-Versionen", "First release and app versions"), "history");
    history.append(element("p", t(
      "Die folgenden Daten stammen aus dem öffentlichen Apple App Store. Ein Upload zu App Store Connect kann früher erfolgt sein.",
      "These dates come from the public Apple App Store. The upload to App Store Connect may have happened earlier."
    )));
    history.append(fields([
      [t("Erstmals im App Store veröffentlicht", "First published in the App Store"), formatDate(profile.release), "confirmed", "metric"],
      [t("Upload-Datum zu App Store Connect", "Upload date to App Store Connect"),
        profile.uploadDate ? formatDate(profile.uploadDate) : unknown, profile.uploadDate ? "confirmed" : "pending", "metric"],
    ]));

    const listHeading = element("h3", t("Versionen im Apple App Store", "Versions in the Apple App Store"));
    history.append(listHeading);
    const timeline = element("ul", "", "app-profile-history");
    for (const release of profile.releases) {
      const entry = element("li");
      const header = element("div", "", "app-profile-release-heading");
      header.append(element("strong", "Version " + release.version), dated(release.date));
      if (release.version === profile.version) header.append(element("span", t("Aktuell", "Current"), "app-profile-release-current"));
      entry.append(header);
      if (release.note) entry.append(element("p", release.note[language]));
      timeline.append(entry);
    }
    history.append(timeline);
    const historyLink = element("p", "", "app-profile-history-links");
    historyLink.append(
      link(t("Versionsverlauf bei Apple ansehen", "View version history at Apple"), app.storeURL),
      link(t("Updates im MO Apps Newsfeed", "Updates in the MO Apps newsfeed"),
        english ? "/newsfeed.en.html" : "/newsfeed.html")
    );
    history.append(historyLink);
    await renderShowcases(data.showcases?.[id], load);

    const verified = element("time", t("Store-Angaben geprüft am ", "Store details checked on ") +
      formatDate(data.verifiedOn), "app-profile-verified");
    verified.dateTime = data.verifiedOn;
    document.querySelector(".page-nav-bottom")?.append(verified);
    status.textContent = "";
  } catch (error) {
    console.error(error);
    status.textContent = t("Die App-Details konnten nicht geladen werden.", "The app profile could not be loaded.");
  }
})();
