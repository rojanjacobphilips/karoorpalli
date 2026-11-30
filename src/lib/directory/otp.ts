import type { RowDataPacket } from "mysql2";
import { execute, queryRows } from "@/lib/db";
import { generateOtpCode, hashOtp } from "@/lib/directory/crypto";
import { MAIL, createMailTransport } from "@/lib/mail";

type OtpRow = RowDataPacket & {
  id: number;
  email: string;
  purpose: "register" | "reset";
  code_hash: string;
  payload_json: string | null;
  expires_at: Date | string;
  attempts: number;
  consumed_at: Date | string | null;
};

export async function issueEmailOtp(input: {
  email: string;
  purpose: "register" | "reset";
  payload?: Record<string, unknown>;
}) {
  const email = input.email.trim().toLowerCase();
  const code = generateOtpCode();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await execute(
    `UPDATE directory_otps SET consumed_at = CURRENT_TIMESTAMP
     WHERE email = :email AND purpose = :purpose AND consumed_at IS NULL`,
    { email, purpose: input.purpose },
  );

  await execute(
    `INSERT INTO directory_otps (email, purpose, code_hash, payload_json, expires_at)
     VALUES (:email, :purpose, :code_hash, :payload_json, :expires_at)`,
    {
      email,
      purpose: input.purpose,
      code_hash: hashOtp(code),
      payload_json: input.payload ? JSON.stringify(input.payload) : null,
      expires_at: expiresAt,
    },
  );

  const transport = createMailTransport();
  if (!transport) {
    throw new Error("SMTP is not configured. Set SMTP_PASS to send OTP emails.");
  }

  await transport.sendMail({
    from: MAIL.from,
    to: email,
    subject: "Karoor Palli directory verification code",
    text: `Your verification code is ${code}. It expires in 10 minutes.\n\nIf you did not request this, ignore this email.`,
    html: `<p>Your verification code is <strong>${code}</strong>.</p><p>It expires in 10 minutes.</p>`,
  });

  return { email, expiresAt };
}

export async function verifyEmailOtp(input: {
  email: string;
  purpose: "register" | "reset";
  code: string;
}) {
  const email = input.email.trim().toLowerCase();
  const rows = await queryRows<OtpRow>(
    `SELECT * FROM directory_otps
     WHERE email = :email AND purpose = :purpose AND consumed_at IS NULL
     ORDER BY id DESC
     LIMIT 1`,
    { email, purpose: input.purpose },
  );
  const row = rows[0];
  if (!row) return { ok: false as const, error: "No active code. Request a new OTP." };

  const expiresAt = new Date(row.expires_at).getTime();
  if (Number.isNaN(expiresAt) || expiresAt < Date.now()) {
    return { ok: false as const, error: "Code expired. Request a new OTP." };
  }
  if (row.attempts >= 5) {
    return { ok: false as const, error: "Too many attempts. Request a new OTP." };
  }

  await execute(`UPDATE directory_otps SET attempts = attempts + 1 WHERE id = :id`, { id: row.id });

  if (hashOtp(input.code) !== row.code_hash) {
    return { ok: false as const, error: "Invalid code." };
  }

  await execute(`UPDATE directory_otps SET consumed_at = CURRENT_TIMESTAMP WHERE id = :id`, { id: row.id });

  let payload: Record<string, unknown> | null = null;
  if (row.payload_json) {
    try {
      payload = typeof row.payload_json === "string" ? JSON.parse(row.payload_json) : (row.payload_json as object);
    } catch {
      payload = null;
    }
  }

  return { ok: true as const, payload };
}
