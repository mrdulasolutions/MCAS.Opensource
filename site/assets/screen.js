export function rankScreen(compounds, target, pool, scope, w) {
  return compounds
    .filter(
      (r) =>
        !r.identity &&
        (pool === "All scored structures" || pool === r.source) &&
        (scope === "Any domain" || r.domain === scope) &&
        (w === 0 || r.similarities[target] != null) &&
        (w === 1 || r.mast != null),
    )
    .map((r) => ({
      name: r.name,
      target,
      pool,
      scope,
      similarityWeight: w,
      score: w * (r.similarities[target] ?? 0) + (1 - w) * (r.mast ?? 0),
      similarity: r.similarities[target] ?? null,
      assayScore: r.mast,
      domain: r.domain,
    }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}
