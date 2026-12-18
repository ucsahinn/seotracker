export type SavedKeywordsFilterValues = {
  include: string;
  exclude: string;
};

export const EMPTY_SAVED_KEYWORDS_FILTERS: SavedKeywordsFilterValues = {
  include: "",
  exclude: "",
};

type AppliedSavedKeywordsFilters = {
  includeTerms?: string[];
  excludeTerms?: string[];
};

function parseTerms(value: string): string[] {
  return value
    .toLocaleLowerCase("tr")
    .split(/[,+]/)
    .map((term) => term.trim())
    .filter(Boolean);
}

export function compileSavedKeywordsFilters(
  values: SavedKeywordsFilterValues,
): AppliedSavedKeywordsFilters {
  const includeTerms = parseTerms(values.include);
  const excludeTerms = parseTerms(values.exclude);
  return {
    includeTerms: includeTerms.length > 0 ? includeTerms : undefined,
    excludeTerms: excludeTerms.length > 0 ? excludeTerms : undefined,
  };
}

export function countActiveSavedKeywordsFilters(
  values: SavedKeywordsFilterValues,
): number {
  return Object.values(values).filter((value) => value.trim() !== "").length;
}
