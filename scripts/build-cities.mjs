// Builds data/cities.json (cities >= 50k people) from GeoNames via all-the-cities.
// Row: [name, countryCode, lat, lon, population, altName]
import { createRequire } from "node:module";
import { writeFileSync, mkdirSync } from "node:fs";
const cities = createRequire(import.meta.url)("all-the-cities");
const rows = cities
  .filter((c) => c.population >= 50000)
  .sort((a, b) => b.population - a.population)
  .map((c) => [c.name, c.country, +c.loc.coordinates[1].toFixed(2), +c.loc.coordinates[0].toFixed(2), c.population, c.altName || ""]);
mkdirSync("data", { recursive: true });
writeFileSync("data/cities.json", JSON.stringify(rows));
console.log(rows.length, "cities");
