import assert from "node:assert/strict";
import { runGeoAudit } from "../src/lib/geo-auditor";
import { safeFetch, SsrfError, validateTargetUrl } from "../src/lib/ssrf";

async function runPartA() {
  console.log("=== Part A: SSRF Guard Verification ===");
  const blockedUrls = [
    "http://127.0.0.1",
    "http://169.254.169.254/latest/meta-data/",
    "file:///etc/passwd",
    "http://localhost:3000",
    "http://[::1]",
    "http://10.0.0.1",
  ];

  for (const url of blockedUrls) {
    let threwValidate = false;
    try {
      await validateTargetUrl(url);
    } catch (err) {
      assert(err instanceof SsrfError, `Expected SsrfError for ${url}`);
      threwValidate = true;
      console.log(`  [PASS] validateTargetUrl blocked ${url} (${err.code})`);
    }
    assert(threwValidate, `validateTargetUrl did NOT block ${url}`);

    let threwFetch = false;
    try {
      await safeFetch(url);
    } catch (err) {
      assert(err instanceof SsrfError, `Expected SsrfError from safeFetch for ${url}`);
      threwFetch = true;
    }
    assert(threwFetch, `safeFetch did NOT block ${url}`);
  }
}

async function runPartB() {
  console.log("\n=== Part B: Live GEO Audit Verification ===");
  const targets = ["https://example.com", "https://nextjs.org"];

  for (const target of targets) {
    console.log(`\nAuditing ${target}...`);
    const result = await runGeoAudit(target);

    assert(
      result.overallScore >= 0 && result.overallScore <= 100,
      `Invalid overallScore: ${result.overallScore}`
    );
    assert(result.pagesScanned >= 1, "Expected at least 1 page scanned");

    const catKeys = Object.keys(result.categoryScores);
    assert.equal(catKeys.length, 4, `Expected 4 category scores, got ${catKeys.length}`);
    for (const [key, val] of Object.entries(result.categoryScores)) {
      assert(val >= 0 && val <= 25, `Category ${key} out of 0-25 range: ${val}`);
    }

    assert.equal(
      result.crawlerStatus.length,
      6,
      `Expected 6 crawler statuses, got ${result.crawlerStatus.length}`
    );
    assert(result.findings.length > 0, "Expected non-empty findings");
    assert(result.autofix.length === 3, `Expected 3 autofix artifacts, got ${result.autofix.length}`);

    console.log(`  Domain:         ${result.domain}`);
    console.log(`  Pages Scanned:  ${result.pagesScanned}`);
    console.log(`  Overall Score:  ${result.overallScore}/100`);
    console.log(
      `  Categories:     ${Object.entries(result.categoryScores)
        .map(([k, v]) => `${k}=${v}/25`)
        .join(", ")}`
    );
    console.log(
      `  Crawlers:       ${result.crawlerStatus
        .map((c) => `${c.crawler}:${c.allowed ? "ALLOW" : "BLOCK"}`)
        .join(", ")}`
    );
    console.log(`  Findings:       ${result.findings.length}`);
    console.log(
      `  Autofix Files:  ${result.autofix.map((a) => a.filename).join(", ")}`
    );
  }
}

async function main() {
  await runPartA();
  await runPartB();
  console.log("\nAll Phase 2 verification checks passed.");
}

main().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
