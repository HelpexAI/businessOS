import crypto from "node:crypto";
import { Resend } from "resend";

export type EmailOtpPurpose = "SIGNUP" | "PASSWORD_RESET";

let resendClient: Resend | null = null;

function getResendClient(): Resend {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "RESEND_API_KEY is not configured in environment variables."
    );
  }
  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }
  return resendClient;
}

function getFromAddress(): string {
  const from = process.env.EMAIL_FROM?.trim();
  return from && from.length > 0 ? from : "businessOS <onboarding@resend.dev>";
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

interface BuildOtpEmailParams {
  purpose: EmailOtpPurpose;
  code: string;
  recipientName?: string | null;
  expiresMinutes: number;
}

/**
 * Generates an email designed specifically so email clients (Apple Mail, iOS/macOS AutoFill,
 * Gmail, and Outlook) reliably detect the 6-digit OTP and surface native Copy / AutoFill actions.
 * Deliberately avoids extraneous 4-8 digit numbers anywhere in the subject, HTML, or plain text.
 */
export function buildOtpEmailContent({
  purpose,
  code,
  recipientName,
  expiresMinutes,
}: BuildOtpEmailParams): { subject: string; html: string; text: string } {
  const isSignup = purpose === "SIGNUP";
  const subject = isSignup
    ? `${code} is your businessOS verification code`
    : `${code} is your businessOS password reset code`;

  const kicker = isSignup ? "EMAIL VERIFICATION" : "PASSWORD RESET";
  const heading = isSignup
    ? "Verify your email address"
    : "Reset your account password";
  const greeting = recipientName?.trim()
    ? `Hello ${recipientName.trim()},`
    : "Hello,";
  const lead = isSignup
    ? "Enter this verification code to confirm your email address and finish creating your businessOS workspace:"
    : "Use the security code below to verify your identity and set a new password for your businessOS account:";
  const securityNote = isSignup
    ? "If you did not try to create a businessOS account, you can safely ignore this email."
    : "If you did not request a password reset, you can safely ignore this email. Your existing password remains unchanged.";

  const safeGreeting = escapeHtml(greeting);

  const text = [
    "businessOS",
    "",
    greeting,
    "",
    lead,
    "",
    code,
    "",
    `This verification code expires in ${expiresMinutes} minutes. Do not share this code with anyone.`,
    "",
    securityNote,
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="light" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#ECEFF5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F1B33;-webkit-font-smoothing:antialiased;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
      Your verification code is ${code}. Expires in ${expiresMinutes} minutes.
    </div>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#ECEFF5;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:520px;background-color:#FFFFFF;border:1px solid #D9DFEB;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="padding:22px 28px;border-bottom:1px solid #D9DFEB;background-color:#FFFFFF;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                  <tr>
                    <td align="left" style="font-size:18px;font-weight:700;letter-spacing:-0.02em;color:#0F1B33;">
                      business<span style="color:#2447D6;">OS</span>
                    </td>
                    <td align="right" style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#2447D6;">
                      ${kicker}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <h1 style="margin:0 0 12px 0;font-size:20px;line-height:1.3;font-weight:700;color:#0F1B33;">
                  ${heading}
                </h1>
                <p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#55627D;">
                  ${safeGreeting}
                </p>
                <p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#55627D;">
                  ${lead}
                </p>

                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 22px 0;">
                  <tr>
                    <td align="center" style="background-color:#F5F7FA;border:1px solid #D9DFEB;border-radius:8px;padding:18px 16px;">
                      <div style="font-size:11px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#55627D;margin-bottom:8px;">
                        One-Time Verification Code
                      </div>
                      <code style="display:inline-block;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,'Liberation Mono',monospace;font-size:32px;font-weight:700;letter-spacing:8px;line-height:1.2;color:#0F1B33;user-select:all;-webkit-user-select:all;">${code}</code>
                    </td>
                  </tr>
                </table>

                <p style="margin:0 0 14px 0;font-size:13px;line-height:1.6;color:#0F1B33;">
                  This code expires in <strong>${expiresMinutes} minutes</strong>. Never share this code with anyone.
                </p>
                <p style="margin:0;font-size:12px;line-height:1.6;color:#55627D;">
                  ${securityNote}
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 28px;border-top:1px solid #D9DFEB;background-color:#F8FAFC;">
                <p style="margin:0;font-size:11px;line-height:1.5;color:#55627D;">
                  Sent automatically by businessOS account security. Replies to this message are not monitored.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}

export async function sendOtpEmail(params: {
  to: string;
  purpose: EmailOtpPurpose;
  code: string;
  recipientName?: string | null;
  expiresMinutes: number;
}): Promise<{ id: string | null }> {
  const resend = getResendClient();
  const from = getFromAddress();
  const content = buildOtpEmailContent({
    purpose: params.purpose,
    code: params.code,
    recipientName: params.recipientName,
    expiresMinutes: params.expiresMinutes,
  });

  const { data, error } = await resend.emails.send({
    from,
    to: [params.to],
    subject: content.subject,
    html: content.html,
    text: content.text,
    headers: {
      "X-Entity-Ref-ID": crypto.randomUUID(),
    },
  });

  if (error) {
    throw new Error(error.message || "Resend failed to deliver verification email.");
  }

  return { id: data?.id ?? null };
}
