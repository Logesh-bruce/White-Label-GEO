import { Resend } from "resend";

export type SendAuditReportEmailParams = {
  to: string;
  reportUrl: string;
  targetDomain: string;
  overallScore: number;
  brandName?: string;
};

export type SendEmailResult =
  | { ok: true; id: string }
  | { ok: false; errorCode: string; message: string };

function isMissingOrPlaceholderResendKey(value: string | undefined): boolean {
  if (!value) {
    return true;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }
  return (
    trimmed.toLowerCase().startsWith("re_replace-") ||
    trimmed.toLowerCase().startsWith("replace-with-")
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Sends a transactional GEO Audit Report email via Resend.
 * Gracefully returns `{ ok: false, errorCode: "MISSING_API_KEY", ... }`
 * when `RESEND_API_KEY` is unset or a placeholder.
 */
export async function sendAuditReportEmail(
  params: SendAuditReportEmailParams
): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (isMissingOrPlaceholderResendKey(apiKey)) {
    return {
      ok: false,
      errorCode: "MISSING_API_KEY",
      message:
        "RESEND_API_KEY is not configured. Set a valid Resend API key to send audit report emails.",
    };
  }

  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() || "noreply@example.com";
  const senderLabel = params.brandName?.trim() || "GEO Audit Studio";
  const safeSender = escapeHtml(senderLabel);
  const safeDomain = escapeHtml(params.targetDomain);
  const safeReportUrl = escapeHtml(params.reportUrl);
  const roundedScore = Math.max(0, Math.min(100, Math.round(params.overallScore)));

  const resend = new Resend(apiKey);

  try {
    const { data, error } = await resend.emails.send({
      from: `${senderLabel} <${fromEmail}>`,
      to: [params.to],
      subject: `GEO Audit Report for ${params.targetDomain} (${roundedScore}/100)`,
      text: [
        `${senderLabel} — GEO Audit Report`,
        "",
        `Domain: ${params.targetDomain}`,
        `Overall GEO Score: ${roundedScore}/100`,
        "",
        `View your full report: ${params.reportUrl}`,
      ].join("\n"),
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #0f172a;">
          <p style="font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: #475569; margin: 0 0 8px;">${safeSender}</p>
          <h1 style="font-size: 22px; margin: 0 0 16px;">GEO Audit Report Ready</h1>
          <p style="font-size: 15px; line-height: 1.5; margin: 0 0 16px;">
            The Generative Engine Optimization audit for <strong>${safeDomain}</strong> is complete with an overall score of <strong>${roundedScore}/100</strong>.
          </p>
          <p style="margin: 24px 0;">
            <a href="${safeReportUrl}" style="display: inline-block; background-color: #0f172a; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 6px; font-weight: 600; font-size: 14px;">
              View Full Report
            </a>
          </p>
          <p style="font-size: 12px; color: #64748b; margin: 24px 0 0;">
            Direct link: <a href="${safeReportUrl}" style="color: #334155;">${safeReportUrl}</a>
          </p>
        </div>
      `,
    });

    if (error || !data?.id) {
      return {
        ok: false,
        errorCode: "EMAIL_SEND_FAILED",
        message: error?.message || "Resend failed to send the audit report email.",
      };
    }

    return { ok: true, id: data.id };
  } catch (error) {
    return {
      ok: false,
      errorCode: "EMAIL_SEND_FAILED",
      message:
        error instanceof Error
          ? error.message
          : "Failed to send audit report email.",
    };
  }
}
