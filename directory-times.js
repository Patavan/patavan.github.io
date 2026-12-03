async function showDirectoryCheckTime() {
  const time = document.querySelector("[data-directory-check]");
  if (!time) return;
  const endpoint = "https://raw.githubusercontent.com/Patavan/patavan.github.io/directory-status/directory-status.json";
  try {
    const response = await fetch(endpoint, { cache: "no-cache", signal: AbortSignal.timeout(6000) });
    if (!response.ok) return;
    const status = await response.json();
    const date = new Date(status[time.dataset.directoryCheck]?.checkedAt);
    if (!Number.isFinite(date.getTime())) return;
    const formatter = new Intl.DateTimeFormat(document.documentElement.lang, {
      day: "numeric", month: "long", year: "numeric",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
      timeZone: "Europe/Berlin", timeZoneName: "short",
    });
    time.dateTime = date.toISOString();
    time.textContent = formatter.format(date);
  } catch {
    // The page still shows the data date and the available check status.
  }
}

showDirectoryCheckTime();
