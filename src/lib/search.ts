import { countries, type Country } from '../data/countries.generated';

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

interface Indexed {
  country: Country;
  haystacks: string[];
}

const index: Indexed[] = countries.map((country) => ({
  country,
  haystacks: [
    country.name,
    country.officialName ?? '',
    ...country.aliases,
    country.capital ?? '',
  ]
    .filter(Boolean)
    .map(normalize),
}));

export function searchCountries(query: string, limit = 8): Country[] {
  const q = normalize(query);
  if (!q) return [];

  const scored = index
    .map(({ country, haystacks }) => {
      let best = Infinity;
      for (const h of haystacks) {
        if (h === q) {
          best = Math.min(best, 0);
        } else if (h.startsWith(q)) {
          best = Math.min(best, 1);
        } else if (h.includes(q)) {
          best = Math.min(best, 2);
        }
      }
      return { country, score: best };
    })
    .filter((r) => r.score < Infinity)
    .sort((a, b) => a.score - b.score || a.country.name.localeCompare(b.country.name));

  return scored.slice(0, limit).map((r) => r.country);
}
