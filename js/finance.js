// Returns V2 — shared browser module (classic script)
function projectInvestment({ rate, years, amount, periods = 12, stepUp = 0, mode = "sip" }) {
  if (![rate, years, amount, periods, stepUp].every(Number.isFinite) || rate < -100 || years < 1 || years > 50 || !Number.isInteger(years) || amount <= 0 || !Number.isInteger(periods) || periods < 1 || periods > 365 || stepUp < 0 || stepUp > 100 || !["sip", "lumpsum"].includes(mode)) return null;
  if (mode === "lumpsum") {
    const corpus = amount * Math.pow(1 + rate / 100, years);
    return Number.isFinite(corpus) ? { invested: amount, corpus } : null;
  }
  const factor = Math.pow(1 + rate / 100, 1 / periods);
  let invested = 0, corpus = 0, payment = amount;
  for (let year = 0; year < years; year++) {
    for (let i = 0; i < periods; i++) { invested += payment; corpus = (corpus + payment) * factor; }
    payment *= 1 + stepUp / 100;
  }
  return Number.isFinite(corpus) && Number.isFinite(invested) ? { invested, corpus } : null;
}

function computeWealthSeries(cagrPercent, years, mode) {
  if (!Number.isFinite(cagrPercent) || cagrPercent < -100 || !Number.isInteger(years) || years < 1 || years > 50) return [];
  return Array.from({length: years + 1}, (_, year) => year === 0 ? (mode === "lumpsum" ? 100000 : 0) : projectInvestment({rate: cagrPercent, years: year, amount: mode === "lumpsum" ? 100000 : 10000, mode})?.corpus ?? NaN);
}

function parseAmfiDateString(value) {
  if (typeof value !== "string" || !/^\d{1,2}-\d{1,2}-\d{4}$/.test(value)) return null;
  const [day, month, year] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date : null;
}

function computeCagrFromNavHistory(navArray, targetYears) {
  if (!Array.isArray(navArray) || navArray.length < 2) return null;
  const latestNav = parseFloat(navArray[0].nav);
  const latestDate = parseAmfiDateString(navArray[0].date);
  if (!Number.isFinite(latestNav) || latestNav <= 0 || !latestDate || !Number.isFinite(latestDate.getTime())) return null;

  const targetTime = latestDate.getTime() - targetYears * 365.25 * 24 * 3600 * 1000;
  let closestEntry = null;
  let minDiff = Infinity;

  for (let i = 1; i < navArray.length; i++) {
    const d = parseAmfiDateString(navArray[i].date);
    if (!d || !Number.isFinite(d.getTime()) || !(Number(navArray[i].nav) > 0)) continue;
    const diff = Math.abs(d.getTime() - targetTime);
    if (diff < minDiff) {
      minDiff = diff;
      closestEntry = { nav: parseFloat(navArray[i].nav), date: d };
    }
    // Since navArray is sorted newest-to-oldest, once we pass targetTime by > 45 days we can stop
    if (d.getTime() < targetTime - 45 * 24 * 3600 * 1000) break;
  }

  // Require the closest historical NAV to be within 60 days of the target horizon
  if (!closestEntry || !closestEntry.nav || minDiff > 60 * 24 * 3600 * 1000) {
    return null;
  }

  const actualYears = (latestDate.getTime() - closestEntry.date.getTime()) / (365.25 * 24 * 3600 * 1000);
  if (actualYears < 0.5) return null;

  const cagr = (Math.pow(latestNav / closestEntry.nav, 1 / actualYears) - 1) * 100;
  return Number.isFinite(cagr) ? +cagr.toFixed(1) : null;
}

function indiaDayKey(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
  const get = key => parts.find(p=>p.type===key).value;
  return get("year")+"-"+get("month")+"-"+get("day");
}

function normalizedNavHistory(rows) {
  if (!Array.isArray(rows)) return [];
  const today=indiaDayKey(), byDate=new Map();
  for(const row of rows) {
    const date=parseAmfiDateString(row?.date), nav=Number(row?.nav);
    if(!date || !Number.isFinite(nav) || nav<=0) continue;
    const key=date.toISOString().slice(0,10);
    if(key>today || byDate.has(key)) continue;
    byDate.set(key,{date:row.date,nav:String(nav)});
  }
  return [...byDate.entries()].sort((a,b)=>b[0].localeCompare(a[0])).map(x=>x[1]);
}

function navFreshness(fund, now = new Date()) {
  if(!Number.isFinite(fund.nav) || fund.nav<=0) return "NAV unavailable";
  const date=parseAmfiDateString(fund.navDate);
  if(!date) return "Undated snapshot";
  const age=(Date.parse(indiaDayKey(now))-date.getTime())/86400000;
  if(age<0) return "Invalid NAV date";
  return (age>7?"Stale NAV":"Declared NAV")+" • "+(fund.navSource||"Bundled snapshot");
}

function amfiDateToISO(value) {
  const date = parseAmfiDateString(value);
  return date ? date.toISOString().slice(0, 10) : "";
}
