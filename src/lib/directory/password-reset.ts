import { createHash, randomBytes } from "crypto";
import type { RowDataPacket } from "mysql2";
import { execute, queryRows } from "@/lib/db";
import { sendPasswordResetLinkEmail } from "@/lib/directory/mail";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function issuePasswordResetLink(input: {
  userId: number;
  email: string;
  resetPath: string;
}) {
  const email = input.email.trim().toLowerCase();
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 6 * 60 * 60 * 1000);

  await execute(
    `UPDATE directory_password_resets SET consumed_at = CURRENT_TIMESTAMP
     WHERE user_id = :userId AND consumed_at IS NULL`,
    { userId: input.userId },
  );

  await execute(
    `INSERT INTO directory_password_resets (user_id, email, token_hash, expires_at)
     VALUES (:userId, :email, :token_hash, :expires_at)`,
    {
      userId: input.userId,
      email,
      token_hash: hashToken(token),
      expires_at: expiresAt,
    },
  );

  const separator = input.resetPath.includes("?") ? "&" : "?";
  const resetUrl = `${input.resetPath}${separator}token=${token}`;
  await sendPasswordResetLinkEmail(email, resetUrl);
  return { expiresAt };
}

export async function consumePasswordResetToken(token: string) {
  const rows = await queryRows<
    RowDataPacket & {
      id: number;
      user_id: number;
      email: string;
      expires_at: Date | string;
      consumed_at: Date | string | null;
    }
  >(
    `SELECT * FROM directory_password_resets
     WHERE token_hash = :token_hash AND consumed_at IS NULL
     ORDER BY id DESC
     LIMIT 1`,
    { token_hash: hashToken(token) },
  );
  const row = rows[0];
  if (!row) return { ok: false as const, error: "Invalid or expired reset link." };

  const expiresAt = new Date(row.expires_at).getTime();
  if (Number.isNaN(expiresAt) || expiresAt < Date.now()) {
    return { ok: false as const, error: "This reset link has expired." };
  }

  await execute(`UPDATE directory_password_resets SET consumed_at = CURRENT_TIMESTAMP WHERE id = :id`, {
    id: row.id,
  });

  return { ok: true as const, userId: row.user_id, email: row.email };
}
