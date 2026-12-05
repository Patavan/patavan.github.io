for (const year of document.querySelectorAll("[data-copyright-year]")) {
  year.textContent = new Date().getFullYear();
}

// Keep the release label in the shared footer aligned with the website history.
for (const label of document.querySelectorAll(".site-footer > span")) {
  for (const node of label.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      node.textContent = node.textContent.replace(/Version \d+\.\d+\.\d+ · Build \d+/, "Version 1.2.88 · Build 219");
    }
  }
}

const selectedLocale = new URLSearchParams(location.search).get("lang");
const supportedLocales = new Set(["zh-CN", "ru", "ar", "he", "it", "es", "pt", "fr", "el", "ja", "nl", "no"]);

const featureLanguage = supportedLocales.has(selectedLocale) || ["en-US", "de-BE", "nl-BE", "fr-BE"].includes(selectedLocale)
  ? selectedLocale : document.documentElement.lang;
const featureCode = featureLanguage === "zh-CN" ? featureLanguage : featureLanguage.split("-")[0];
window.moFeatureLocale = featureLanguage;
window.moFeatureDictionary = supportedLocales.has(featureCode)
  ? fetch("/feature-locales.json?v=1").then(response => response.ok ? response.json() : {})
      .then(locales => locales[featureCode] || {}).catch(() => ({}))
  : Promise.resolve({});
window.moFeatureTranslation = window.moFeatureDictionary.then(dictionary => {
  function t(de, en, values = {}) {
    const label = featureCode === "de" ? de : dictionary[en] || en;
    return label.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);
  }
  window.moFeatureText = t;
  return {language: featureLanguage, t};
});

async function applyLocale(locale) {
  const languageCode = locale === "zh-CN" ? locale : locale.split("-")[0];
  const ideaLabels = {"ar": ["أرسل فكرة", "عبر البريد الإلكتروني"], "he": ["שליחת רעיון", "בדוא״ל"], "ru": ["Предложить идею", "По электронной почте"], "zh-CN": ["提交创意", "通过电子邮件"], "es": ["Enviar una idea", "Por correo electrónico"], "it": ["Invia un’idea", "Via email"], "pt": ["Enviar uma ideia", "Por e-mail"], "fr": ["Proposer une idée", "Par e-mail"], "el": ["Υποβολή ιδέας", "Μέσω email"], "ja": ["アイデアを送る", "メールで送信"], "nl": ["Dien een idee in", "Per e-mail"], "no": ["Send inn en idé", "På e-post"]};
  const idea = ideaLabels[languageCode];
  if (idea) {
    const action = document.querySelector(".site-ideas");
    if (action) {
      action.querySelector("strong").textContent = idea[0];
    }
  }
  const isEnglishHistory = languageCode === "en" && location.pathname === "/versionen.en.html";
  let dictionary = {};
  if (supportedLocales.has(languageCode) || isEnglishHistory) {
    const request = await fetch(`/locale-${languageCode}.json?v=language-text-review`);
    if (!request.ok) throw new Error("Language unavailable");
    dictionary = await request.json();
    if (location.pathname === "/video-im-fahrzeug.en.html" ||
        document.querySelector('main a[href="/video-im-fahrzeug.en.html"]')) {
      try {
        const response = await fetch("/video-im-fahrzeug-locales.json");
        if (response.ok) {
          const { keys, locales } = await response.json();
          const translations = locales[languageCode];
          if (translations?.length === keys.length) {
            keys.forEach((key, index) => { dictionary[key] = translations[index]; });
          }
        }
      } catch {
        // Retain the general site translations and the English page as a fallback.
      }
    }
  }
  Object.assign(dictionary, await window.moFeatureDictionary);
  document.documentElement.lang = locale;
  if (locale === "ar" || locale === "he") document.documentElement.dir = "rtl";

  const translateNode = (node) => {
    const original = node.nodeValue.trim();
    const translated = dictionary[original];
    if (typeof translated === "string" && translated) node.nodeValue = node.nodeValue.replace(original, () => translated);
  };

  function translate(root) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return node.parentElement.closest('.app-name, #jump-program option:not([value=""]), script, style, code, .channel-status li strong')
          ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    let textNode;
    while ((textNode = walker.nextNode())) translateNode(textNode);
    for (const element of [root, ...root.querySelectorAll("[alt], [aria-label], [placeholder], [title], optgroup[label]")]) {
      for (const attribute of ["alt", "aria-label", "placeholder", "title", "label"]) {
        const value = element.getAttribute(attribute);
        if (value && dictionary[value]) element.setAttribute(attribute, dictionary[value]);
      }
    }
  }

  for (const section of document.querySelectorAll("title, .site-header, main, .page-nav, .site-feedback, .site-ideas, .language-group > p, [data-traffic-consent]")) translate(section);
  if (Object.keys(dictionary).length) {
    for (const history of document.querySelectorAll(".dev-history[lang=de]")) history.lang = locale;
  }
  document.addEventListener("mo-app-catalog-rendered", () => {
    translate(document.getElementById("jump-program"));
    translate(document.getElementById("catalog-status"));
    translate(document.getElementById("apple-apps"));
    translate(document.getElementById("android-apps"));
  });

  for (const link of document.querySelectorAll('a[href]')) {
    if (link.closest(".site-language")) continue;
    const url = new URL(link.href);
    const targetMatches = locale === "de-BE"
      ? url.pathname === "/" || (url.pathname.endsWith(".html") && !url.pathname.endsWith(".en.html"))
      : url.pathname.endsWith(".en.html");
    if (url.origin === location.origin && targetMatches) {
      url.searchParams.set("lang", locale);
      link.href = url.href;
    }
  }
  const language = document.querySelector(`.language-options a[lang="${locale}"]`);
  const summary = document.querySelector(".site-language summary");
  if (language && summary) summary.textContent = language.textContent;
}

if ((!selectedLocale && location.pathname === "/versionen.en.html") || supportedLocales.has(selectedLocale) || ["en-US", "de-BE", "nl-BE", "fr-BE"].includes(selectedLocale)) {
  applyLocale(selectedLocale || "en").catch(console.error);
}

document.addEventListener("DOMContentLoaded", () => {
  if (/^\/(?:index(?:\.en)?\.html)?$/.test(location.pathname)) return;

  const pageLocale = selectedLocale || document.documentElement.lang;
  const languageCode = pageLocale.toLowerCase().split("-")[0];
  const labels = {
    de: ["Zurück", "Zur Startseite"], en: ["Back", "Home"],
    fr: ["Retour", "Accueil"], it: ["Indietro", "Home"], es: ["Volver", "Inicio"],
    pt: ["Voltar", "Início"], nl: ["Terug", "Startpagina"], no: ["Tilbake", "Forside"],
    el: ["Πίσω", "Αρχική"], ru: ["Назад", "Главная"], ar: ["رجوع", "الرئيسية"],
    he: ["חזרה", "דף הבית"], ja: ["戻る", "ホーム"], zh: ["返回", "首页"],
  };
  const [backLabel, homeLabel] = labels[languageCode] || labels.en;
  const englishPage = location.pathname.endsWith(".en.html");
  const homeUrl = new URL(englishPage ? "/index.en.html" : "/", location.origin);
  if (selectedLocale) homeUrl.searchParams.set("lang", selectedLocale);
  const navigations = [...document.querySelectorAll("nav.page-nav")];
  const mainContent = document.querySelector("main");
  if (!navigations.length && mainContent) {
    const nav = document.createElement("nav");
    nav.className = "page-nav";
    nav.setAttribute("aria-label", `${backLabel} / ${homeLabel}`);
    mainContent.before(nav);
    navigations.push(nav);
  }

  for (const nav of navigations) {
    const previousBack = nav.querySelector("[data-stats-back], [data-media-back]");
    const back = document.createElement("a");
    back.href = previousBack?.href || homeUrl.href;
    back.textContent = `← ${backLabel}`;
    back.dataset.siteBack = "";
    back.addEventListener("click", event => {
      if (history.length < 2 || !document.referrer ||
          event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      history.back();
    });

    const home = document.createElement("a");
    home.href = homeUrl.href;
    home.textContent = homeLabel;
    home.dataset.siteHome = "";


    for (const link of [...nav.children]) {
      if (link === previousBack || link.matches("a[data-media-home], a[data-site-home], a[data-site-back]") ||
          (link.matches("a[href]") && /^\/(?:index(?:\.en)?\.html)?$/.test(new URL(link.href).pathname))) {
        link.remove();
      }
    }
    nav.prepend(back, document.createTextNode(" "), home);
  }
});

if (document.querySelector("main")) {
  const traffic = document.createElement("script");
  traffic.src = "/site-traffic.js?v=search-top20";
  document.head.append(traffic);
  const edited = document.createElement("script");
  edited.src = "/site-last-edited.js?v=localized-1";
  document.head.append(edited);
}
