"use strict";

const mediaTopics = [
  ["Allgemeine Nachrichten", "General news", /^(?::newstime|20 minuten|apa|bild|der standard|der spiegel|die presse|faz|focus|gmx news|keystone-sda|kronen zeitung|kurier|nau\.ch|neue zürcher zeitung|nius|ntv|oe24|orf\.at|puls 24|rsi info|rts info|servus nachrichten|srf news|stern|süddeutsche zeitung|tagesschau|taz|t-online|watson|web\.de news|welt|welt am sonntag|yahoo nachrichten|zeit im bild|zdfheute)$/i],
  ["Regional- und Lokalnachrichten", "Regional and local news", /^(?:5 minuten|abendzeitung|aargauer zeitung|augsburger allgemeine|badische zeitung|berliner morgenpost|br24|buten un binnen|bvz|bz basel|dolomitenstadt|engadiner post|express|frankenpost|frankfurter rundschau|freie presse|fränkischer tag|fuldaer zeitung|hamburger abendblatt|heilbronner stimme|hellweger anzeiger|hessenschau|kleine zeitung(?: kärnten)?|kölner stadt-anzeiger|kölnische rundschau|lausitzer rundschau|luzerner zeitung|main-post|mdr aktuell|mitteldeutsche zeitung|märkische oderzeitung|münstersche zeitung|ndr info|niederlausitz aktuell|nordkurier|nordsee-zeitung|nrz|nön|oberösterreichische nachrichten|oltner tagblatt|orf steiermark|osttiroler bote|passauer neue presse|pforzheimer zeitung|prime news|rbb24|reutlinger general-anzeiger|rhein-neckar-zeitung|rhein-zeitung|rheinische post|rheintaler|ruhr nachrichten|salzburg24|salzburger nachrichten|schaffhauser nachrichten|schwarzwälder bote|soester anzeiger|solothurner zeitung|sr|st\. galler tagblatt|stuttgarter nachrichten|stuttgarter zeitung|swr aktuell|südostschweiz|thurgauer zeitung|tiroler tageszeitung|tips|trierer volksfreund|vorarlberger nachrichten|wdr|weser-kurier|westfälische nachrichten|westfälische rundschau|wiler zeitung|zofinger tagblatt|zuger zeitung)$/i, /regionalzeitung|regionalnachrichten|lokalnachrichten|regionale und lokale berichterstattung|regional\s*&\s*lokal/i],
  ["Internationale Nachrichten", "International news", /^(?:deutsche welle|euronews deutsch|swissinfo\.ch)$/i, /internationale nachrichten|weltgeschehen/i],
  ["Politik und Gesellschaft", "Politics and society", /^(?:apollo news|augustin|cicero|correctiv|datum|die furche|falter|freitag|infosperber|junge welt|jüdische allgemeine|kna|nachdenkseiten|nd|nebelspalter|phoenix|profil|telepolis|tichys einblick|wiener zeitung|woz)$/i, /politik|gesellschaft/i],
  ["Wirtschaft und Unternehmen", "Business and economy", /^(?:bilanz|business insider|capital|finance magazin|handelsblatt|handelszeitung|manager magazin|medianet|trend|wirtschaftswoche)$/i, /wirtschaft|unternehmen|business/i],
  ["Börse und Finanzen", "Markets and finance", /^(?:börse online|börsen-kurier|börsen-zeitung|cash\.ch|der aktionär|finance magazin|finanztip|finanzmarktwelt|inside paradeplatz|onvista|stock3|wallstreet-online)$/i, /börse|finanzmärkte|finanzwissen/i],
  ["Computer und IT", "Computing and IT", /^(?:chip|computer bild|computerbase|computerworld|golem|heise|inside-it\.ch|itwelt|netzwelt|netzwoche|pc-welt|swiss it magazine|tarnkappe|winfuture|futurezone)$/i, /informatik|digitalisierung|computer|\bit\b/i],
  ["Apple, Android und Software", "Apple, Android and software", /^(?:caschys blog|ifun|iphone-ticker|mac & i|macwelt|winfuture)$/i, /\bapple\b|\bandroid\b|software/i],
  ["Künstliche Intelligenz", "Artificial intelligence", /$^/, /künstliche intelligenz|artificial intelligence|\bai\b|\bki\b/i],
  ["Wissenschaft und Forschung", "Science and research", /^(?:forschung & lehre|fraunhofer|helmholtz|leibniz|scinexx|spektrum|wissenschaft\.de|wissenschaftskommunikation\.de)$/i, /wissenschaft|forschung|science/i],
  ["Maschinenbau und Industrie", "Mechanical engineering and industry", /^(?:antriebstechnik|elektronik|elektronikpraxis|elektro\.net|fluid|industrieanzeiger|industriemagazin|ingenieur\.de|konstruktionspraxis|maschinenmarkt|produktion|vdi nachrichten)$/i, /maschinenbau|industrie/i],
  ["Handwerk", "Trades and crafts", /^(?:deutsche handwerks zeitung|handwerk magazin|handwerksblatt\.de)$/i, /handwerk/i],
  ["Arbeitsschutz und Sicherheit", "Occupational health and safety", /^(?:dguv)$/i, /arbeitsschutz|arbeitssicherheit/i],
  ["Logistik und Verkehr", "Logistics and transport", /^(?:logistik heute|logistra|verkehrsrundschau)$/i, /logistik|verkehr/i],
  ["Automobil und Mobilität", "Cars and mobility", /^(?:auto bild|auto motor und sport|auto zeitung|ecomento|kfz-betrieb|motor1)$/i, /automobil|mobilität|fahrzeuge/i],
  ["Medizin und Gesundheit", "Medicine and health", /^(?:deutsche apotheker zeitung|deutsches ärzteblatt|doccheck|pharmazeutische zeitung|ärzte zeitung)$/i, /medizin|gesundheit|pharma/i],
  ["Sport", "Sports", /^(?:90minuten|laola1|ligaportal|motorsport-magazin|motorsport-total|ran|sid|sport\.ch|sport\.de|sport1|spox|swiss hockey news|transfermarkt)$/i, /\bsport\b|sports|fußball|eishockey|motorsport/i],
  ["Feuerwehr und Rettungswesen", "Fire and rescue services", /^(?:bos-fahrzeuge|feuerwehr-magazin|feuerwehrleben|rettungsdienst)$/i, /feuerwehr|rettungswesen|rettungsdienst/i],
  ["Recht und Gesetzgebung", "Law and legislation", /^(?:beck-aktuell|juraforum|legal tribune online|bundestag-mediathek|europäisches parlament)$/i, /gesetzgebung|rechtsprechung|plenardebatten/i],
  ["Behörden und Ministerien", "Public authorities and ministries", /^(?:europäisches parlament|bundestag-mediathek|bundesrat)$/i, /behörden|ministerien|ministerium/i],
  ["Polizei und Warnmeldungen", "Police and public alerts", /$^/, /polizei|warnmeldung|bevölkerungsschutz/i],
  ["Wetter und Umwelt", "Weather and environment", /$^/, /\bwetter\b|umwelt|klima|natur & umwelt/i],
  ["Energie", "Energy", /^(?:energate|erneuerbare energien|pv magazine|solarserver)$/i, /\benergie\b|photovoltaik|batteriespeicher|energiewende/i],
  ["Landwirtschaft", "Agriculture", /^(?:agrarheute|agrarzeitung|top agrar)$/i, /landwirtschaft|agrar/i],
  ["Bildung und Hochschulen", "Education and universities", /^(?:forschung & lehre)$/i, /bildung|hochschule|universitäten/i],
  ["Kultur und Geschichte", "Culture and history", /^(?:deutschlandfunk kultur|deutsche kinemathek|european film gateway|filmportal|terra x)$/i, /kultur|geschichte|filmarchiv/i],
  ["Reisen und Tourismus", "Travel and tourism", /$^/, /\breise\b|tourismus|\breisen\b/i],
  ["Freizeit und Hobby", "Leisure and hobbies", /$^/, /freizeit|\bhobbys?\b/i],
  ["Gaming", "Gaming", /$^/, /gaming|videospiele|computerspiele/i],
  ["Podcasts", "Podcasts", /$^/, /\bpodcasts?\b/i],
  ["Verbraucherinformationen", "Consumer information", /^(?:finanztip|stiftung warentest|verbraucherzentrale|öko-test)$/i, /verbraucher|warentest/i],
];

function topicsFor(entry) {
  const relevantFields = Object.entries(entry.areas).flatMap(([area, detail]) =>
    ["news", "rss", "tv", "radio", "library"].includes(area)
      ? ["genre", "contents", "topic", "type"].flatMap(key => detail.fields[key] || [])
      : []
  );
  const sections = Object.entries(entry.rssSections ?? {}).flatMap(([name, topics]) =>
    [name, ...topics.map(topic => topic.name)]
  );
  const metadata = [...relevantFields, ...sections].join(" · ");
  if (!metadata) return [];
  return mediaTopics.filter(([, , byName, byMetadata]) =>
    byName.test(entry.name) || byMetadata?.test(metadata)
  );
}
