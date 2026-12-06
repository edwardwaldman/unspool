// A plain-English device name from a browser's user agent, for the owner panel ("iPhone · Safari", "Windows · Chrome").
// Good enough for counting what people use; not for deciding what the site does. iPadOS 13+ reports itself as a Mac,
// so an iPad shows as "Mac" unless the browser says otherwise.

export type DeviceKind = "Phone" | "Tablet" | "Computer" | "Bot" | "Unknown";
export type Device = { kind: DeviceKind; os: string; browser: string; label: string };

const BOT = /bot|crawl|spider|slurp|headless|preview|facebookexternalhit|embedly|vercel|lighthouse|python|curl|wget|node-fetch|axios/i;

export function parseDevice(ua: string | null | undefined): Device {
  const s = ua ?? "";
  if (!s) return { kind: "Unknown", os: "Unknown", browser: "Unknown", label: "Unknown device" };
  if (BOT.test(s)) return { kind: "Bot", os: "Bot", browser: "Bot", label: "Bot or link preview" };

  let os = "Other";
  let kind: DeviceKind = "Computer";
  if (/iPhone|iPod/.test(s)) [os, kind] = ["iPhone", "Phone"];
  else if (/iPad/.test(s)) [os, kind] = ["iPad", "Tablet"];
  else if (/Android/.test(s)) [os, kind] = ["Android", /Mobile/.test(s) ? "Phone" : "Tablet"];
  else if (/CrOS/.test(s)) os = "Chromebook";
  else if (/Windows/.test(s)) os = "Windows";
  else if (/Macintosh|Mac OS X/.test(s)) os = "Mac";
  else if (/Linux/.test(s)) os = "Linux";

  // In-app browsers first: they also claim to be Safari or Chrome.
  const browser =
    /Instagram/.test(s) ? "Instagram app"
    : /musical_ly|TikTok|BytedanceWebview/i.test(s) ? "TikTok app"
    : /FBAN|FBAV|FB_IAB/.test(s) ? "Facebook app"
    : /Snapchat/.test(s) ? "Snapchat app"
    : /GSA\//.test(s) ? "Google app"
    : /EdgA?\/|EdgiOS/.test(s) ? "Edge"
    : /OPR\/|Opera/.test(s) ? "Opera"
    : /SamsungBrowser/.test(s) ? "Samsung Internet"
    : /Firefox|FxiOS/.test(s) ? "Firefox"
    : /CriOS|Chrome\//.test(s) ? "Chrome"
    : /Safari\//.test(s) ? "Safari"
    : "Other";

  return { kind, os, browser, label: `${os} · ${browser}` };
}
