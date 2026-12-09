const BASE_URL = (process.env.BASE_URL || "http://localhost:3000").replace(
  /\/+$/,
  ""
);

type Check = {
  name: string;
  method: "GET" | "POST" | "PATCH";
  path: string;
  body?: unknown;
  headers?: Record<string, string>;
  expectedStatuses: number[];
};

const CHECKS: Check[] = [
  {
    name: "GET /api/audits requires auth",
    method: "GET",
    path: "/api/audits",
    expectedStatuses: [401],
  },
  {
    name: "POST /api/rewrite requires auth",
    method: "POST",
    path: "/api/rewrite",
    body: { auditId: "audit_123" },
    expectedStatuses: [401],
  },
  {
    name: "POST /api/citations requires auth",
    method: "POST",
    path: "/api/citations",
    body: { auditId: "audit_123" },
    expectedStatuses: [401],
  },
  {
    name: "PATCH /api/org/branding requires auth",
    method: "PATCH",
    path: "/api/org/branding",
    body: { brandName: "Test Agency" },
    expectedStatuses: [401],
  },
  {
    name: "POST /api/audit rejects invalid URL",
    method: "POST",
    path: "/api/audit",
    body: { url: "not-a-url" },
    expectedStatuses: [400],
  },
  {
    name: "POST /api/audit blocks localhost/loopback SSRF",
    method: "POST",
    path: "/api/audit",
    body: { url: "http://127.0.0.1:8080" },
    expectedStatuses: [400],
  },
  {
    name: "POST /api/audit blocks cloud metadata SSRF",
    method: "POST",
    path: "/api/audit",
    body: { url: "http://169.254.169.254/latest/meta-data/" },
    expectedStatuses: [400],
  },
  {
    name: "POST /api/webhooks/billing rejects invalid signature or unconfigured secret",
    method: "POST",
    path: "/api/webhooks/billing",
    headers: { "x-webhook-signature": "sha256=deadbeef" },
    body: { event: "subscription.active", data: { plan_tier: "SOLO" } },
    expectedStatuses: [401, 503],
  },
];

async function run() {
  console.log(`Running API smoke tests against ${BASE_URL}...\n`);
  let failures = 0;

  for (const check of CHECKS) {
    const url = `${BASE_URL}${check.path}`;
    try {
      const response = await fetch(url, {
        method: check.method,
        headers: {
          ...(check.body !== undefined
            ? { "Content-Type": "application/json" }
            : {}),
          ...check.headers,
        },
        body: check.body !== undefined ? JSON.stringify(check.body) : undefined,
      });

      const passed = check.expectedStatuses.includes(response.status);
      const statusLabel = passed ? "PASS" : "FAIL";
      console.log(
        `[${statusLabel}] ${check.name} -> HTTP ${response.status} (expected: ${check.expectedStatuses.join(" or ")})`
      );

      if (!passed) {
        failures += 1;
        const text = await response.text().catch(() => "");
        if (text) {
          console.error(`       Response: ${text.slice(0, 200)}`);
        }
      }
    } catch (error) {
      failures += 1;
      console.error(
        `[FAIL] ${check.name} -> Request error: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  console.log(
    `\nCompleted ${CHECKS.length} checks with ${failures} failure(s).`
  );
  if (failures > 0) {
    process.exit(1);
  }
}

run();
