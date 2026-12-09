import assert from "node:assert/strict";
import { sendAuditReportEmail } from "../src/lib/email";
import { rewriteAnswerCapsules, runLiveCitationCheck } from "../src/lib/llm";
import {
  canRunCitationChecks,
  canUseWhiteLabel,
  checkRemainingQuota,
  getCurrentBillingPeriod,
  getPlanLimits,
  PLAN_LIMITS,
} from "../src/lib/quotas";

function testPlanLimitsAndHelpers() {
  console.log("=== Part A: Plan Limits & Quota Helpers ===");

  assert.deepEqual(getPlanLimits("FREE_TEASER"), PLAN_LIMITS.FREE_TEASER);
  assert.equal(getPlanLimits("FREE_TEASER").auditsPerMonth, 3);
  assert.equal(getPlanLimits("FREE_TEASER").rewritesPerMonth, 2);
  assert.equal(getPlanLimits("FREE_TEASER").citationChecksPerMonth, 0);
  assert.equal(getPlanLimits("FREE_TEASER").maxPagesPerAudit, 3);

  assert.equal(getPlanLimits("SOLO").auditsPerMonth, 25);
  assert.equal(getPlanLimits("SOLO").citationChecksPerMonth, 10);
  assert.equal(getPlanLimits("SOLO").maxPagesPerAudit, 8);

  assert.equal(getPlanLimits("AGENCY").auditsPerMonth, 150);
  assert.equal(getPlanLimits("AGENCY").citationChecksPerMonth, 60);

  assert.equal(getPlanLimits("AGENCY_PRO").auditsPerMonth, 500);
  assert.equal(getPlanLimits("AGENCY_PRO").citationChecksPerMonth, 250);

  assert.equal(canUseWhiteLabel("FREE_TEASER"), false);
  assert.equal(canUseWhiteLabel("SOLO"), false);
  assert.equal(canUseWhiteLabel("AGENCY"), true);
  assert.equal(canUseWhiteLabel("AGENCY_PRO"), true);

  assert.equal(canRunCitationChecks("FREE_TEASER"), false);
  assert.equal(canRunCitationChecks("SOLO"), true);
  assert.equal(canRunCitationChecks("AGENCY"), true);
  assert.equal(canRunCitationChecks("AGENCY_PRO"), true);

  assert.equal(
    getCurrentBillingPeriod(new Date("2026-01-01T00:00:00.000Z")),
    "2026-01"
  );
  assert.equal(
    getCurrentBillingPeriod(new Date("2026-12-31T23:59:59.999Z")),
    "2026-12"
  );
  assert.match(getCurrentBillingPeriod(), /^\d{4}-\d{2}$/);

  assert.equal(checkRemainingQuota(25, 0), 25);
  assert.equal(checkRemainingQuota(25, 10), 15);
  assert.equal(checkRemainingQuota(25, 25), 0);
  assert.equal(checkRemainingQuota(25, 30), 0);
  assert.equal(checkRemainingQuota(0, 0), 0);
  assert.equal(checkRemainingQuota(10, -2), 10);

  console.log("  [PASS] All plan limits and pure quota helper assertions passed.");
}

async function testGracefulMissingApiKeys() {
  console.log("\n=== Part B: Graceful Missing API Key Handling ===");

  const originalLlmKey = process.env.LLM_API_KEY;
  const originalPerplexityKey = process.env.PERPLEXITY_API_KEY;
  const originalResendKey = process.env.RESEND_API_KEY;

  try {
    delete process.env.LLM_API_KEY;
    delete process.env.PERPLEXITY_API_KEY;
    delete process.env.RESEND_API_KEY;

    const rewriteResUnset = await rewriteAnswerCapsules({
      domain: "example.com",
      sections: [
        {
          url: "https://example.com",
          section: "Hero",
          originalText: "Example text for testing.",
        },
      ],
    });
    assert.equal(rewriteResUnset.ok, false);
    if (!rewriteResUnset.ok) {
      assert.equal(rewriteResUnset.errorCode, "MISSING_API_KEY");
    }

    process.env.LLM_API_KEY = "sk-replace-with-llm-api-key";
    const rewriteResPlaceholder = await rewriteAnswerCapsules({
      domain: "example.com",
      sections: [
        {
          url: "https://example.com",
          section: "Hero",
          originalText: "Example text for testing.",
        },
      ],
    });
    assert.equal(rewriteResPlaceholder.ok, false);
    if (!rewriteResPlaceholder.ok) {
      assert.equal(rewriteResPlaceholder.errorCode, "MISSING_API_KEY");
    }

    const citationResUnset = await runLiveCitationCheck({
      domain: "example.com",
      industryHint: "B2B GEO software",
    });
    assert.equal(citationResUnset.ok, false);
    if (!citationResUnset.ok) {
      assert.equal(citationResUnset.errorCode, "MISSING_API_KEY");
    }

    process.env.PERPLEXITY_API_KEY = "pplx-replace-with-perplexity-api-key";
    const citationResPlaceholder = await runLiveCitationCheck({
      domain: "example.com",
    });
    assert.equal(citationResPlaceholder.ok, false);
    if (!citationResPlaceholder.ok) {
      assert.equal(citationResPlaceholder.errorCode, "MISSING_API_KEY");
    }

    const emailResUnset = await sendAuditReportEmail({
      to: "client@example.com",
      reportUrl: "https://example.com/r/abc123",
      targetDomain: "example.com",
      overallScore: 84,
      brandName: "Acme Agency",
    });
    assert.equal(emailResUnset.ok, false);
    if (!emailResUnset.ok) {
      assert.equal(emailResUnset.errorCode, "MISSING_API_KEY");
    }

    process.env.RESEND_API_KEY = "re_replace-with-resend-api-key";
    const emailResPlaceholder = await sendAuditReportEmail({
      to: "client@example.com",
      reportUrl: "https://example.com/r/abc123",
      targetDomain: "example.com",
      overallScore: 84,
    });
    assert.equal(emailResPlaceholder.ok, false);
    if (!emailResPlaceholder.ok) {
      assert.equal(emailResPlaceholder.errorCode, "MISSING_API_KEY");
    }

    console.log(
      "  [PASS] llm.ts and email.ts return MISSING_API_KEY when keys are unset or placeholders."
    );
  } finally {
    if (originalLlmKey !== undefined) {
      process.env.LLM_API_KEY = originalLlmKey;
    } else {
      delete process.env.LLM_API_KEY;
    }
    if (originalPerplexityKey !== undefined) {
      process.env.PERPLEXITY_API_KEY = originalPerplexityKey;
    } else {
      delete process.env.PERPLEXITY_API_KEY;
    }
    if (originalResendKey !== undefined) {
      process.env.RESEND_API_KEY = originalResendKey;
    } else {
      delete process.env.RESEND_API_KEY;
    }
  }
}

async function main() {
  testPlanLimitsAndHelpers();
  await testGracefulMissingApiKeys();
  console.log("\nAll Phase 3 quota/service tests passed.");
}

main().catch((error) => {
  console.error("Test suite failed:", error);
  process.exit(1);
});
