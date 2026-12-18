import { defineStore } from 'pinia';
import { countries } from '../data/countries.generated';

const STORAGE_KEY = 'wyb:visited';
const CONTINENTS = ['AF', 'AN', 'AS', 'EU', 'NA', 'OC', 'SA'] as const;

interface VisitedEntry {
  code: string;
  addedAt: string;
}

function loadFromStorage(): VisitedEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e) => e && typeof e.code === 'string');
  } catch {
    return [];
  }
}

const worldPopulation = countries.reduce((sum, c) => sum + (c.population ?? 0), 0);
const totalCountries = countries.length;

export const useVisitedStore = defineStore('visited', {
  state: () => ({
    entries: loadFromStorage() as VisitedEntry[],
  }),

  getters: {
    visitedCodes: (state) => new Set(state.entries.map((e) => e.code)),

    isVisited: (state) => {
      const codes = new Set(state.entries.map((e) => e.code));
      return (code: string) => codes.has(code);
    },

    stats(state) {
      const visitedCountries = countries.filter((c) =>
        state.entries.some((e) => e.code === c.code),
      );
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
    },
  },

  actions: {
    add(code: string) {
      if (this.entries.some((e) => e.code === code)) return;
      this.entries.push({ code, addedAt: new Date().toISOString() });
      this.persist();
    },

    remove(code: string) {
      this.entries = this.entries.filter((e) => e.code !== code);
      this.persist();
    },

    toggle(code: string) {
      if (this.entries.some((e) => e.code === code)) {
        this.remove(code);
      } else {
        this.add(code);
      }
    },

    persist() {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.entries));
    },
  },
});
