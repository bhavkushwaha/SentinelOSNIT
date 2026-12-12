import type { GeoPoint } from "./types";

/**
 * A compact gazetteer of conflict-relevant places. Headlines are matched against
 * these names to pin stories on the globe, since no free geo API is reliable.
 * Cities come first (more specific), countries and seas after.
 * Format: [display name, lat, lon, country, ...extra aliases]
 */
type Entry = [string, number, number, string, ...string[]];

const CITIES: Entry[] = [
  // Europe / Russia / Ukraine
  ["Kyiv", 50.45, 30.52, "Ukraine", "Kiev"],
  ["Kharkiv", 49.99, 36.23, "Ukraine"],
  ["Odesa", 46.48, 30.72, "Ukraine", "Odessa"],
  ["Zaporizhzhia", 47.84, 35.14, "Ukraine"],
  ["Dnipro", 48.46, 35.05, "Ukraine"],
  ["Kherson", 46.64, 32.61, "Ukraine"],
  ["Donetsk", 48.0, 37.8, "Ukraine", "Donbas", "Donbass"],
  ["Luhansk", 48.57, 39.31, "Ukraine"],
  ["Pokrovsk", 48.28, 37.18, "Ukraine"],
  ["Kramatorsk", 48.74, 37.58, "Ukraine"],
  ["Sumy", 50.91, 34.8, "Ukraine"],
  ["Lviv", 49.84, 24.03, "Ukraine"],
  ["Mykolaiv", 46.97, 31.99, "Ukraine"],
  ["Bakhmut", 48.6, 38.0, "Ukraine"],
  ["Crimea", 45.0, 34.1, "Ukraine", "Sevastopol"],
  ["Kursk", 51.73, 36.19, "Russia"],
  ["Belgorod", 50.6, 36.59, "Russia"],
  ["Moscow", 55.75, 37.62, "Russia", "Kremlin"],
  ["St Petersburg", 59.94, 30.31, "Russia", "St. Petersburg", "Saint Petersburg"],
  ["Kaliningrad", 54.71, 20.51, "Russia"],
  ["Minsk", 53.9, 27.56, "Belarus"],
  ["Brussels", 50.85, 4.35, "Belgium", "NATO headquarters"],
  ["Warsaw", 52.23, 21.01, "Poland"],
  ["Berlin", 52.52, 13.4, "Germany"],
  ["Paris", 48.86, 2.35, "France"],
  ["London", 51.51, -0.13, "United Kingdom", "Downing Street"],
  ["Chisinau", 47.01, 28.86, "Moldova", "Transnistria"],
  ["Tbilisi", 41.72, 44.79, "Georgia"],
  ["Yerevan", 40.18, 44.51, "Armenia"],
  ["Baku", 40.41, 49.87, "Azerbaijan", "Nagorno-Karabakh"],
  ["Ankara", 39.93, 32.86, "Turkey", "Istanbul"],
  ["Belgrade", 44.79, 20.45, "Serbia"],
  ["Pristina", 42.66, 21.17, "Kosovo"],
  // Middle East
  ["Gaza", 31.5, 34.47, "Palestine", "Gaza Strip", "Rafah", "Khan Younis", "Khan Yunis"],
  ["West Bank", 31.95, 35.3, "Palestine", "Jenin", "Ramallah", "Nablus", "Hebron"],
  ["Jerusalem", 31.77, 35.21, "Israel"],
  ["Tel Aviv", 32.08, 34.78, "Israel"],
  ["Haifa", 32.79, 34.99, "Israel"],
  ["Golan Heights", 33.0, 35.75, "Israel", "Golan"],
  ["Beirut", 33.89, 35.5, "Lebanon"],
  ["Damascus", 33.51, 36.29, "Syria"],
  ["Aleppo", 36.2, 37.15, "Syria"],
  ["Idlib", 35.93, 36.63, "Syria"],
  ["Baghdad", 33.31, 44.36, "Iraq"],
  ["Erbil", 36.19, 44.01, "Iraq", "Kurdistan"],
  ["Tehran", 35.69, 51.39, "Iran"],
  ["Isfahan", 32.65, 51.67, "Iran", "Natanz", "Fordow"],
  ["Strait of Hormuz", 26.57, 56.25, "Iran", "Hormuz"],
  ["Sanaa", 15.37, 44.19, "Yemen", "Sana'a"],
  ["Hodeidah", 14.8, 42.95, "Yemen", "Hudaydah"],
  ["Aden", 12.79, 45.03, "Yemen", "Gulf of Aden"],
  ["Red Sea", 20.0, 38.5, "International waters", "Bab el-Mandeb", "Bab al-Mandab"],
  ["Riyadh", 24.71, 46.68, "Saudi Arabia"],
  ["Doha", 25.29, 51.53, "Qatar"],
  ["Amman", 31.95, 35.93, "Jordan"],
  ["Cairo", 30.04, 31.24, "Egypt", "Sinai", "Suez"],
  ["Tripoli", 32.89, 13.19, "Libya", "Benghazi"],
  // Asia
  ["Taipei", 25.03, 121.56, "Taiwan"],
  ["Taiwan Strait", 24.5, 119.5, "International waters"],
  ["Beijing", 39.9, 116.4, "China"],
  ["Hong Kong", 22.32, 114.17, "China"],
  ["Xinjiang", 41.1, 85.2, "China", "Uyghur"],
  ["South China Sea", 13.0, 114.0, "International waters", "Spratly", "Scarborough Shoal", "Second Thomas Shoal", "Paracel"],
  ["Manila", 14.6, 120.98, "Philippines"],
  ["Pyongyang", 39.03, 125.75, "North Korea", "DPRK"],
  ["Seoul", 37.57, 126.98, "South Korea"],
  ["Tokyo", 35.68, 139.69, "Japan"],
  ["Okinawa", 26.33, 127.8, "Japan"],
  ["Guam", 13.44, 144.79, "United States"],
  ["Kabul", 34.53, 69.17, "Afghanistan"],
  ["Islamabad", 33.68, 73.05, "Pakistan"],
  ["Balochistan", 28.5, 65.5, "Pakistan", "Quetta"],
  ["Khyber Pakhtunkhwa", 34.0, 71.5, "Pakistan", "Peshawar", "Waziristan"],
  ["Kashmir", 34.08, 74.8, "India", "Srinagar", "Line of Control"],
  ["New Delhi", 28.61, 77.21, "India", "Delhi"],
  ["Ladakh", 34.15, 77.58, "India"],
  ["Manipur", 24.66, 93.9, "India"],
  ["Dhaka", 23.81, 90.41, "Bangladesh"],
  ["Rakhine", 20.15, 92.9, "Myanmar"],
  ["Naypyidaw", 19.76, 96.08, "Myanmar", "Yangon", "Mandalay"],
  // Africa
  ["Khartoum", 15.5, 32.56, "Sudan", "Omdurman"],
  ["Darfur", 13.5, 24.0, "Sudan", "El Fasher", "El-Fasher"],
  ["Mogadishu", 2.05, 45.32, "Somalia"],
  ["Goma", -1.68, 29.22, "DR Congo", "North Kivu"],
  ["Addis Ababa", 9.03, 38.74, "Ethiopia", "Tigray", "Amhara"],
  ["Bamako", 12.64, -8.0, "Mali"],
  ["Ouagadougou", 12.37, -1.53, "Burkina Faso"],
  ["Niamey", 13.51, 2.11, "Niger"],
  ["Abuja", 9.07, 7.49, "Nigeria"],
  ["Juba", 4.85, 31.58, "South Sudan"],
  ["Cabo Delgado", -12.3, 39.6, "Mozambique"],
  // Americas
  ["Washington", 38.9, -77.04, "United States", "Pentagon", "White House", "Capitol Hill"],
  ["Caracas", 10.48, -66.9, "Venezuela"],
  ["Port-au-Prince", 18.59, -72.31, "Haiti"],
  ["Havana", 23.11, -82.37, "Cuba"],
  ["Bogota", 4.71, -74.07, "Colombia", "Bogotá"],
  ["Mexico City", 19.43, -99.13, "Mexico", "Sinaloa"],
  ["Panama Canal", 9.08, -79.68, "Panama"],
  ["Greenland", 72.0, -40.0, "Denmark", "Nuuk"],
];

const COUNTRIES: Entry[] = [
  ["Ukraine", 49.0, 31.4, "Ukraine", "Ukrainian", "Ukrainians"],
  ["Russia", 56.0, 38.0, "Russia", "Russian", "Russians", "Putin"],
  ["Belarus", 53.7, 28.0, "Belarus", "Lukashenko"],
  ["Poland", 52.0, 19.4, "Poland", "Polish"],
  ["Lithuania", 55.2, 23.9, "Lithuania"],
  ["Latvia", 56.9, 24.6, "Latvia"],
  ["Estonia", 58.6, 25.0, "Estonia"],
  ["Finland", 61.9, 25.7, "Finland"],
  ["Romania", 45.9, 24.97, "Romania"],
  ["Moldova", 47.4, 28.4, "Moldova"],
  ["Germany", 51.2, 10.4, "Germany", "German"],
  ["France", 46.6, 2.2, "France", "French", "Macron"],
  ["United Kingdom", 54.0, -2.0, "United Kingdom", "Britain", "British", "UK"],
  ["Serbia", 44.0, 20.9, "Serbia"],
  ["Hungary", 47.2, 19.5, "Hungary", "Orban"],
  ["Turkey", 39.0, 35.2, "Turkey", "Türkiye", "Turkish", "Erdogan"],
  ["Israel", 31.4, 34.9, "Israel", "Israeli", "IDF", "Netanyahu"],
  ["Palestine", 31.9, 35.2, "Palestine", "Palestinian", "Hamas"],
  ["Lebanon", 33.9, 35.9, "Lebanon", "Lebanese", "Hezbollah"],
  ["Syria", 35.0, 38.5, "Syria", "Syrian"],
  ["Iraq", 33.2, 43.7, "Iraq", "Iraqi"],
  ["Iran", 32.4, 53.7, "Iran", "Iranian", "IRGC", "Khamenei"],
  ["Yemen", 15.6, 48.0, "Yemen", "Yemeni", "Houthi", "Houthis"],
  ["Saudi Arabia", 23.9, 45.1, "Saudi Arabia", "Saudi"],
  ["Jordan", 31.0, 36.6, "Jordan"],
  ["Egypt", 26.8, 30.8, "Egypt", "Egyptian"],
  ["Libya", 26.3, 17.2, "Libya", "Libyan"],
  ["China", 35.0, 104.0, "China", "Chinese", "PLA", "Xi Jinping"],
  ["Taiwan", 23.7, 121.0, "Taiwan", "Taiwanese"],
  ["North Korea", 40.3, 127.5, "North Korea", "North Korean", "Kim Jong Un"],
  ["South Korea", 36.5, 127.8, "South Korea", "South Korean"],
  ["Japan", 36.2, 138.3, "Japan", "Japanese"],
  ["Philippines", 12.9, 121.8, "Philippines", "Philippine", "Filipino"],
  ["Vietnam", 14.1, 108.3, "Vietnam"],
  ["India", 21.0, 78.0, "India", "Indian", "Modi"],
  ["Pakistan", 30.4, 69.3, "Pakistan", "Pakistani"],
  ["Afghanistan", 33.9, 67.7, "Afghanistan", "Afghan", "Taliban"],
  ["Myanmar", 21.9, 95.9, "Myanmar", "Burma"],
  ["Bangladesh", 23.7, 90.4, "Bangladesh"],
  ["Sudan", 15.0, 30.0, "Sudan", "Sudanese", "RSF", "Rapid Support Forces"],
  ["South Sudan", 7.0, 30.0, "South Sudan"],
  ["Ethiopia", 9.1, 40.5, "Ethiopia", "Ethiopian"],
  ["Somalia", 5.2, 46.2, "Somalia", "Somali", "al-Shabaab", "Al-Shabaab"],
  ["DR Congo", -2.9, 23.7, "DR Congo", "Congo", "Congolese", "DRC", "M23"],
  ["Rwanda", -1.9, 29.9, "Rwanda"],
  ["Mali", 17.6, -4.0, "Mali"],
  ["Niger", 17.6, 8.1, "Niger"],
  ["Burkina Faso", 12.2, -1.6, "Burkina Faso"],
  ["Nigeria", 9.1, 8.7, "Nigeria", "Nigerian", "Boko Haram", "Borno"],
  ["Sahel", 15.0, 0.0, "Sahel"],
  ["Venezuela", 7.0, -66.0, "Venezuela", "Venezuelan", "Maduro"],
  ["Haiti", 19.0, -72.3, "Haiti", "Haitian"],
  ["Colombia", 4.6, -74.3, "Colombia"],
  ["Mexico", 23.6, -102.5, "Mexico", "Mexican"],
  ["Cuba", 21.5, -79.0, "Cuba", "Cuban"],
  ["Black Sea", 43.4, 34.0, "International waters"],
  ["Baltic Sea", 58.5, 19.5, "International waters"],
  ["Arctic", 78.0, 20.0, "International waters"],
];

type Compiled = { re: RegExp; point: GeoPoint; specificity: number };

function compile(entries: Entry[], specificity: number): Compiled[] {
  return entries.map(([name, lat, lon, country, ...aliases]) => {
    const terms = [name, ...aliases]
      .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .sort((a, b) => b.length - a.length);
    return {
      re: new RegExp(`(?:^|[^\\p{L}])(?:${terms.join("|")})(?![\\p{L}])`, "u"),
      point: { lat, lon, place: name, country },
      specificity,
    };
  });
}

const INDEX: Compiled[] = [...compile(CITIES, 2), ...compile(COUNTRIES, 1)];

/** All country names known to the gazetteer, for advisories and outages. */
export const COUNTRY_POINTS: Record<string, GeoPoint> = Object.fromEntries(
  COUNTRIES.map(([name, lat, lon]) => [name.toLowerCase(), { lat, lon, place: name, country: name }]),
);

/**
 * Finds the most specific place named in a text. Title matches beat body
 * matches, cities beat countries, earlier mentions beat later ones.
 */
export function geocode(title: string, body = ""): GeoPoint | undefined {
  let best: { point: GeoPoint; rank: number } | undefined;
  for (const [text, weight] of [
    [title, 10],
    [body, 0],
  ] as const) {
    if (!text) continue;
    for (const entry of INDEX) {
      const m = entry.re.exec(text);
      if (!m) continue;
      const rank = weight + entry.specificity * 3 - m.index / 400;
      if (!best || rank > best.rank) best = { point: entry.point, rank };
    }
    if (best) break;
  }
  return best?.point;
}

export function countryPoint(name: string): GeoPoint | undefined {
  const key = name.toLowerCase().trim();
  if (COUNTRY_POINTS[key]) return COUNTRY_POINTS[key];
  const hit = INDEX.find((e) => e.re.test(name));
  return hit?.point;
}
