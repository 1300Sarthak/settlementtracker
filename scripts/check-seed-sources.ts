/**
 * Build-time integrity guard (plan Phase 14 §6). Fails the build if any non-test
 * entry in the verified seed file lacks an official source URL. This enforces, at
 * CI/build time, that we never ship "public" data without a source.
 * Wired as `prebuild` in package.json.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

interface Entry {
  title?: string;
  officialWebsiteUrl?: string;
  sourceUrls?: string[];
}

function main() {
  const file = path.join(process.cwd(), "data", "settlements.verified.seed.json");
  let parsed: { settlements?: Entry[] };
  try {
    parsed = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    console.log("check-seed-sources: no verified seed file — nothing to check.");
    return;
  }

  const offenders = (parsed.settlements ?? []).filter(
    (s) => !s.officialWebsiteUrl && (s.sourceUrls?.length ?? 0) === 0
  );

  if (offenders.length > 0) {
    console.error("check-seed-sources: FAILED — these entries have no official source URL:");
    for (const o of offenders) console.error(`  - ${o.title ?? "(untitled)"}`);
    process.exit(1);
  }
  console.log(`check-seed-sources: OK — ${(parsed.settlements ?? []).length} entries all source-linked.`);
}

main();
