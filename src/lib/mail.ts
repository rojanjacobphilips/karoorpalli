import nodemailer, { type Transporter } from "nodemailer";
import { randomBytes } from "crypto";
import { Resend } from "resend";

/** Parish mail defaults — override with env in production. */
export const MAIL = {
  from: process.env.FORM_FROM_EMAIL || "Karoor Palli <noreply@karoorpalli.com>",
  office: process.env.FORM_NOTIFY_EMAIL || "secretary@karoorpalli.com",
  admin:
    process.env.ADMIN_NOTIFY_EMAIL ||
    process.env.FORM_NOTIFY_EMAIL ||
    "prayers@karoorpalli.com",
  vicar:
    process.env.VICAR_NOTIFY_EMAIL ||
    process.env.PRAYER_NOTIFY_EMAIL ||
    "vicar@karoorpalli.com",
  trustee: process.env.TRUSTEE_NOTIFY_EMAIL || "trustee@karoorpalli.com",
} as const;

function smtpAuth() {
  const user = process.env.SMTP_USER || "noreply@karoorpalli.com";
  const pass = process.env.SMTP_PASS;
  if (!pass) return null;
  return { user, pass };
}

function resendClient() {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return null;
  return new Resend(key);
}

/** Always From the authenticated mailbox so SPF/DKIM align for Gmail. */
function alignedFrom() {
  const auth = smtpAuth();
  const mailbox = (auth?.user || "noreply@karoorpalli.com").trim().toLowerCase();
  const resendFrom = process.env.RESEND_FROM_EMAIL?.trim();
  if (resendClient() && resendFrom) return resendFrom;

  const configured = String(MAIL.from || "").trim();
  const match = configured.match(/^(?:"?([^"<]*)"?\s*)?<(.*)>$/);
  const display = (match?.[1] || "Karoor Palli").trim() || "Karoor Palli";
  const configuredAddr = (match?.[2] || configured).trim().toLowerCase();
  if (configured.includes("<") && configuredAddr === mailbox) return configured;
  if (configured.toLowerCase() === mailbox) return `${display} <${mailbox}>`;
  return `${display} <${mailbox}>`;
}

type SmtpMode = { port: number; secure: boolean; requireTLS?: boolean };

const SMTP_MODES: SmtpMode[] = [
  { port: Number(process.env.SMTP_PORT || 465), secure: true },
  { port: 587, secure: false, requireTLS: true },
];

function createTransport(mode: SmtpMode): Transporter | null {
  const auth = smtpAuth();
  if (!auth) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.hostinger.com",
    port: mode.port,
    secure: mode.secure,
    requireTLS: mode.requireTLS,
    auth,
    connectionTimeout: 20_000,
    greetingTimeout: 20_000,
    socketTimeout: 30_000,
    name: "karoorpalli.com",
  });
}

/** Kept for callers that only need a transport handle. */
export function createMailTransport(): Transporter | null {
  return createTransport(SMTP_MODES[0]);
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeAddressList(value?: string | string[]) {
  if (!value) return [] as string[];
  return (Array.isArray(value) ? value : [value])
    .map((v) => String(v || "").trim().toLowerCase())
    .filter((v) => v.includes("@"));
}

async function sendViaResend(input: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}) {
  const client = resendClient();
  if (!client) return null;

  const result = await client.emails.send({
    from: alignedFrom(),
    to: input.to,
    replyTo: process.env.FORM_NOTIFY_EMAIL || process.env.ADMIN_NOTIFY_EMAIL || "prayers@karoorpalli.com",
    subject: input.subject,
    text: input.text,
    html: input.html || `<p>${input.text.replace(/\n/g, "<br/>")}</p>`,
  });

  if (result.error) {
    throw new Error(result.error.message || "Resend send failed");
  }

  console.info("[resend] sent", {
    to: input.to,
    subject: input.subject,
    id: result.data?.id,
  });
  return result.data;
}

async function sendViaSmtp(input: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}) {
  const auth = smtpAuth();
  if (!auth) {
    throw new Error("SMTP is not configured. Set SMTP_PASS (or RESEND_API_KEY) to send emails.");
  }

  let lastError: unknown;
  let attempt = 0;
  for (const mode of SMTP_MODES) {
    for (let i = 0; i < 2; i++) {
      attempt += 1;
      const transport = createTransport(mode);
      if (!transport) throw new Error("SMTP is not configured. Set SMTP_PASS to send emails.");
      try {
        const messageId = `<${Date.now()}.${randomBytes(8).toString("hex")}@karoorpalli.com>`;
        const info = await transport.sendMail({
          from: alignedFrom(),
          sender: auth.user,
          replyTo: auth.user,
          envelope: {
            from: auth.user,
            to: [input.to],
          },
          to: input.to,
          subject: input.subject,
          text: input.text,
          html: input.html || `<p>${input.text.replace(/\n/g, "<br/>")}</p>`,
          messageId,
          headers: {
            "X-Mailer": "KaroorPalli-Directory/1.0",
            "X-Auto-Response-Suppress": "OOF, AutoReply",
          },
        });
        console.info("[smtp] sent", {
          to: input.to,
          subject: input.subject,
          port: mode.port,
          attempt,
          messageId: info.messageId,
          response: info.response,
          accepted: info.accepted,
          rejected: info.rejected,
          pending: info.pending,
        });
        if (Array.isArray(info.rejected) && info.rejected.length > 0 && (!info.accepted || info.accepted.length === 0)) {
          throw new Error(`SMTP rejected recipients: ${info.rejected.join(", ")}`);
        }
        return info;
      } catch (err) {
        lastError = err;
        console.error("[smtp] attempt failed", {
          to: input.to,
          subject: input.subject,
          port: mode.port,
          attempt,
          error: err instanceof Error ? err.message : err,
        });
        await sleep(700 * attempt);
      } finally {
        transport.close();
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error("SMTP send failed");
}

async function sendOne(input: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}) {
  // Prefer Resend when configured — Hostinger SMTP often accepts Gmail with 250 OK then Gmail never delivers.
  if (resendClient()) {
    try {
      return await sendViaResend(input);
    } catch (err) {
      console.error("[resend] failed, falling back to SMTP", err instanceof Error ? err.message : err);
    }
  }
  return sendViaSmtp(input);
}

/**
 * Send mail. Uses Resend when RESEND_API_KEY is set (recommended for Gmail),
 * otherwise Hostinger SMTP. Admin CC/BCC are sent as separate single-recipient messages.
 */
export async function sendSmtpMail(input: {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
  cc?: string | string[];
  bcc?: string | string[];
}) {
  if (!resendClient() && !smtpAuth()) {
    throw new Error("Email is not configured. Set RESEND_API_KEY or SMTP_PASS.");
  }

  const toList = normalizeAddressList(input.to);
  if (toList.length === 0) {
    throw new Error("No valid To address for email.");
  }
  const toSet = new Set(toList);
  const copies = Array.from(
    new Set([
      ...normalizeAddressList(input.cc).filter((v) => !toSet.has(v)),
      ...normalizeAddressList(input.bcc).filter((v) => !toSet.has(v)),
    ]),
  );

  const primary = await sendOne({
    to: toList[0],
    subject: input.subject,
    text: input.text,
    html: input.html,
  });

  for (const extra of toList.slice(1)) {
    try {
      await sendOne({ to: extra, subject: input.subject, text: input.text, html: input.html });
    } catch (err) {
      console.error("[mail] extra To failed", extra, err instanceof Error ? err.message : err);
    }
  }

  for (const admin of copies) {
    try {
      await sendOne({
        to: admin,
        subject: `[copy] ${input.subject}`,
        text: `Parish copy of notification originally sent to: ${toList.join(", ")}\n\n${input.text}`,
        html: input.html,
      });
    } catch (err) {
      console.error("[mail] admin copy failed", admin, err instanceof Error ? err.message : err);
    }
  }

  return primary;
}
