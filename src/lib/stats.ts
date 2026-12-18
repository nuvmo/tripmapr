import { countries } from '../data/countries.generated';

export const CONTINENTS = ['AF', 'AN', 'AS', 'EU', 'NA', 'OC', 'SA'] as const;

const worldPopulation = countries.reduce((sum, c) => sum + (c.population ?? 0), 0);
const totalCountries = countries.length;

export interface VisitedStats {
  count: number;
  totalCountries: number;
  percentOfWorld: number;
  percentOfPopulation: number;
  continentsVisited: number;
  totalContinents: number;
}

export function computeStats(codes: Iterable<string>): VisitedStats {
  const codeSet = new Set(codes);
  const visitedCountries = countries.filter((c) => codeSet.has(c.code));
  const visitedPopulation = visitedCountries.reduce((sum, c) => sum + (c.population ?? 0), 0);
  const continentsVisited = new Set(visitedCountries.map((c) => c.continent));

  return {
    count: visitedCountries.length,
    totalCountries,
    percentOfWorld: totalCountries ? (visitedCountries.length / totalCountries) * 100 : 0,
    percentOfPopulation: worldPopulation ? (visitedPopulation / worldPopulation) * 100 : 0,
    continentsVisited: continentsVisited.size,
    totalContinents: CONTINENTS.length,
  };
}
