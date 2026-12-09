import { Resend } from "resend";

export type SendAuditReportEmailParams = {
  to: string;
  reportUrl: string;
  targetDomain: string;
  overallScore: number;
  brandName?: string;
};

export type SendProspectOpenAlertEmailParams = {
  to: string;
  domain: string;
  auditUrl: string;
  brandName?: string | null;
};

export type SendNewWidgetLeadEmailParams = {
  to: string;
  prospectEmail: string;
  prospectName?: string | null;
  targetUrl: string;
  overallScore: number;
  reportUrl: string;
  brandName?: string | null;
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

async function sendResendEmail(params: {
  to: string;
  fromName: string;
  subject: string;
  text: string;
  html: string;
  fallbackError: string;
}): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (isMissingOrPlaceholderResendKey(apiKey)) {
    return {
      ok: false,
      errorCode: "MISSING_API_KEY",
      message:
        "RESEND_API_KEY is not configured. Set a valid Resend API key to send transactional emails.",
    };
  }

  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() || "noreply@example.com";
  const resend = new Resend(apiKey);

  try {
    const { data, error } = await resend.emails.send({
      from: `${params.fromName} <${fromEmail}>`,
      to: [params.to],
      subject: params.subject,
      text: params.text,
      html: params.html,
    });

    if (error || !data?.id) {
      return {
        ok: false,
        errorCode: "EMAIL_SEND_FAILED",
        message: error?.message || params.fallbackError,
      };
    }

    return { ok: true, id: data.id };
  } catch (error) {
    return {
      ok: false,
      errorCode: "EMAIL_SEND_FAILED",
      message:
        error instanceof Error ? error.message : params.fallbackError,
    };
  }
}

/**
 * Sends a transactional GEO Audit Report email via Resend.
 * Gracefully returns `{ ok: false, errorCode: "MISSING_API_KEY", ... }`
 * when `RESEND_API_KEY` is unset or a placeholder.
 */
export async function sendAuditReportEmail(
  params: SendAuditReportEmailParams
): Promise<SendEmailResult> {
  const senderLabel = params.brandName?.trim() || "GEO Audit Studio";
  const safeSender = escapeHtml(senderLabel);
  const safeDomain = escapeHtml(params.targetDomain);
  const safeReportUrl = escapeHtml(params.reportUrl);
  const roundedScore = Math.max(0, Math.min(100, Math.round(params.overallScore)));

  return sendResendEmail({
    to: params.to,
    fromName: senderLabel,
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
    fallbackError: "Resend failed to send the audit report email.",
  });
}

/**
 * Alerts the agency owner when a prospect opens a shared GEO pitch report.
 * Gracefully returns `{ ok: false, errorCode: "MISSING_API_KEY", ... }`
 * when `RESEND_API_KEY` is unset or a placeholder.
 */
export async function sendProspectOpenAlertEmail(
  params: SendProspectOpenAlertEmailParams
): Promise<SendEmailResult> {
  const senderLabel = params.brandName?.trim() || "GEO Audit Studio";
  const safeSender = escapeHtml(senderLabel);
  const safeDomain = escapeHtml(params.domain);
  const safeAuditUrl = escapeHtml(params.auditUrl);

  return sendResendEmail({
    to: params.to,
    fromName: senderLabel,
    subject: `🔥 Prospect Alert: Someone just opened your GEO Pitch Report for ${params.domain}`,
    text: [
      `${senderLabel} — Prospect Engagement Alert`,
      "",
      `Someone just opened your GEO Pitch Report for ${params.domain}.`,
      "",
      `View audit & engagement details: ${params.auditUrl}`,
    ].join("\n"),
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #0f172a;">
        <p style="font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: #475569; margin: 0 0 8px;">${safeSender}</p>
        <h1 style="font-size: 22px; margin: 0 0 16px;">Prospect Opened Your Pitch Report</h1>
        <p style="font-size: 15px; line-height: 1.5; margin: 0 0 16px;">
          A prospect just opened your GEO Pitch Report for <strong>${safeDomain}</strong>. Now is a great time to follow up.
        </p>
        <p style="margin: 24px 0;">
          <a href="${safeAuditUrl}" style="display: inline-block; background-color: #0f172a; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 6px; font-weight: 600; font-size: 14px;">
            Open Audit Dashboard
          </a>
        </p>
        <p style="font-size: 12px; color: #64748b; margin: 24px 0 0;">
          Direct link: <a href="${safeAuditUrl}" style="color: #334155;">${safeAuditUrl}</a>
        </p>
      </div>
    `,
    fallbackError: "Resend failed to send the prospect open alert email.",
  });
}

/**
 * Notifies the agency owner of a new inbound lead captured by their embeddable widget.
 * Gracefully returns `{ ok: false, errorCode: "MISSING_API_KEY", ... }`
 * when `RESEND_API_KEY` is unset or a placeholder.
 */
export async function sendNewWidgetLeadEmail(
  params: SendNewWidgetLeadEmailParams
): Promise<SendEmailResult> {
  const senderLabel = params.brandName?.trim() || "GEO Audit Studio";
  const safeSender = escapeHtml(senderLabel);
  const safeProspectEmail = escapeHtml(params.prospectEmail);
  const safeProspectName = params.prospectName?.trim()
    ? escapeHtml(params.prospectName.trim())
    : null;
  const safeTargetUrl = escapeHtml(params.targetUrl);
  const safeReportUrl = escapeHtml(params.reportUrl);
  const roundedScore = Math.max(0, Math.min(100, Math.round(params.overallScore)));

  return sendResendEmail({
    to: params.to,
    fromName: senderLabel,
    subject: `New Widget Lead: ${params.prospectEmail} (${params.targetUrl})`,
    text: [
      `${senderLabel} — New Inbound Widget Lead`,
      "",
      safeProspectName ? `Name: ${params.prospectName?.trim()}` : null,
      `Email: ${params.prospectEmail}`,
      `Website: ${params.targetUrl}`,
      `GEO Score: ${roundedScore}/100`,
      "",
      `View full report: ${params.reportUrl}`,
    ]
      .filter((line): line is string => line !== null)
      .join("\n"),
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #0f172a;">
        <p style="font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: #475569; margin: 0 0 8px;">${safeSender}</p>
        <h1 style="font-size: 22px; margin: 0 0 16px;">New Inbound Widget Lead</h1>
        <p style="font-size: 15px; line-height: 1.5; margin: 0 0 16px;">
          A new prospect ran a GEO audit through your embeddable widget:
        </p>
        <ul style="font-size: 14px; line-height: 1.6; padding-left: 18px; margin: 0 0 20px;">
          ${safeProspectName ? `<li><strong>Name:</strong> ${safeProspectName}</li>` : ""}
          <li><strong>Email:</strong> ${safeProspectEmail}</li>
          <li><strong>Website:</strong> ${safeTargetUrl}</li>
          <li><strong>Overall GEO Score:</strong> ${roundedScore}/100</li>
        </ul>
        <p style="margin: 24px 0;">
          <a href="${safeReportUrl}" style="display: inline-block; background-color: #0f172a; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 6px; font-weight: 600; font-size: 14px;">
            View Prospect Report
          </a>
        </p>
        <p style="font-size: 12px; color: #64748b; margin: 24px 0 0;">
          Direct link: <a href="${safeReportUrl}" style="color: #334155;">${safeReportUrl}</a>
        </p>
      </div>
    `,
    fallbackError: "Resend failed to send the new widget lead email.",
  });
}
