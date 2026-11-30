import { MAIL, sendSmtpMail } from "@/lib/mail";

function adminRecipients() {
  // Never copy notifications to the noreply SMTP identity — only real parish mailboxes.
  const smtpUser = (process.env.SMTP_USER || "").trim().toLowerCase();
  const candidates = [MAIL.admin, MAIL.office];
  if (smtpUser && !smtpUser.startsWith("noreply@")) candidates.push(smtpUser);
  return Array.from(new Set(candidates.map((v) => v.trim().toLowerCase()).filter(Boolean)));
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapHtml(title: string, paragraphs: string[]) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 12px;line-height:1.5">${p}</p>`).join("");
  return `<!DOCTYPE html><html><body style="font-family:Georgia,serif;color:#1f1a17;background:#fff;padding:24px">
<div style="max-width:560px;margin:0 auto">
<p style="margin:0 0 16px;font-size:18px;color:#6b1d2a"><strong>Karoor Palli</strong></p>
<p style="margin:0 0 16px;font-size:16px">${escapeHtml(title)}</p>
${body}
<p style="margin:24px 0 0;font-size:13px;color:#6b635c">Karoor Palli parish directory</p>
</div></body></html>`;
}

async function sendMail(input: {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
  copyAdmin?: boolean;
}) {
  await sendSmtpMail({
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html,
    // Separate admin copies are sent by sendSmtpMail (one RCPT per message for Gmail).
    bcc: input.copyAdmin === false ? undefined : adminRecipients(),
  });
}

export async function sendDirectoryOtpEmail(email: string, code: string) {
  await sendMail({
    to: email,
    copyAdmin: false,
    subject: "Karoor Palli — email verification code",
    text: `Your verification code is ${code}. It expires in 10 minutes.\n\nIf you did not request this, ignore this email.\n\nKaroor Palli`,
    html: wrapHtml("Email verification code", [
      `Your verification code is <strong style="font-size:20px;letter-spacing:2px">${escapeHtml(code)}</strong>.`,
      "It expires in 10 minutes.",
      "If you did not request this, ignore this email.",
    ]),
  });
}

export async function sendSignupReceivedEmail(email: string, username: string) {
  await sendMail({
    to: email,
    subject: "Karoor Palli — sign-up received",
    text: `Hello ${username},\n\nYour directory sign-up was received. After the parish office approves your account, you can sign in.\n\nKaroor Palli`,
    html: wrapHtml("Sign-up received", [
      `Hello ${escapeHtml(username)},`,
      "Your directory sign-up was received. After the parish office approves your account, you can sign in.",
    ]),
  });
}

export async function sendSignupApprovedEmail(email: string, username: string) {
  await sendMail({
    to: email,
    subject: "Karoor Palli — account approved",
    text: `Hello ${username},\n\nYour directory account has been approved. You can now sign in and open the parish directory.\n\nSign in: https://karoorpalli.com/en/parishioners\n\nKaroor Palli`,
    html: wrapHtml("Account approved", [
      `Hello ${escapeHtml(username)},`,
      "Your directory account has been approved. You can now sign in and open the parish directory.",
      `<a href="https://karoorpalli.com/en/parishioners" style="color:#6b1d2a">Sign in to the parishioner portal</a>`,
    ]),
  });
}

export async function sendPasswordResetLinkEmail(email: string, resetUrl: string) {
  await sendMail({
    to: email,
    copyAdmin: false,
    subject: "Karoor Palli — reset your password",
    text: `Use this link to set a new password (valid for 6 hours):\n\n${resetUrl}\n\nIf you did not request this, ignore this email.\n\nKaroor Palli`,
    html: wrapHtml("Reset your password", [
      "Use this link to set a new password (valid for 6 hours):",
      `<a href="${escapeHtml(resetUrl)}" style="color:#6b1d2a">${escapeHtml(resetUrl)}</a>`,
      "If you did not request this, ignore this email.",
    ]),
  });
}

export async function sendChangeRequestSubmittedEmail(email: string, summary: string) {
  await sendMail({
    to: email,
    subject: "Karoor Palli — your profile change is awaiting approval",
    text: `Your directory change was submitted and is waiting for parish approval.\n\n${summary}\n\nYou will receive another email when it is approved or rejected.\n\nKaroor Palli`,
    html: wrapHtml("Change awaiting approval", [
      "Your directory change was submitted and is <strong>waiting for parish approval</strong>.",
      `<span style="white-space:pre-wrap">${escapeHtml(summary)}</span>`,
      "You will receive another email when it is approved or rejected.",
    ]),
  });
}

export async function sendChangeRequestDecisionEmail(
  email: string | string[],
  decision: "approved" | "rejected",
  summary: string,
) {
  const approved = decision === "approved";
  const title = approved ? "Your profile change was approved" : "Your profile change was rejected";
  await sendMail({
    to: email,
    subject: approved
      ? "Karoor Palli — your profile change was approved"
      : "Karoor Palli — your profile change was rejected",
    text: `Your family directory change was ${decision}.\n\n${summary}\n\nOpen your portal: https://karoorpalli.com/en/parishioners/portal\n\nKaroor Palli`,
    html: wrapHtml(title, [
      `Your family directory change was <strong>${escapeHtml(decision)}</strong>.`,
      `<span style="white-space:pre-wrap">${escapeHtml(summary)}</span>`,
      `<a href="https://karoorpalli.com/en/parishioners/portal" style="color:#6b1d2a">Open your parishioner portal</a>`,
    ]),
  });
}

/** Notify parish office + admin mailbox (so pending work is visible without opening admin). */
export async function notifyOffice(subject: string, text: string) {
  const recipients = adminRecipients();
  try {
    await sendSmtpMail({
      to: recipients,
      subject,
      text,
      html: wrapHtml(subject.replace(/^Karoor Palli —\s*/i, ""), [
        `<span style="white-space:pre-wrap">${escapeHtml(text)}</span>`,
        `<a href="https://karoorpalli.com/admin/directory/requests" style="color:#6b1d2a">Open pending requests</a>`,
      ]),
    });
  } catch (err) {
    console.error("[directory-mail] office notify failed", err instanceof Error ? err.message : err);
  }
}
