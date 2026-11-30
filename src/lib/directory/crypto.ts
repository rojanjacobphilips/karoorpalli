import { createHash, createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from "crypto";

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const computed = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  if (computed.length !== expected.length) return false;
  return timingSafeEqual(computed, expected);
}

export function hashOtp(code: string) {
  return createHash("sha256").update(code.trim()).digest("hex");
}

export function generateOtpCode() {
  return String(randomInt(100000, 999999));
}

export function memberSessionSecret() {
  return (
    process.env.MEMBER_SESSION_SECRET ||
    process.env.ADMIN_PASSWORD ||
    process.env.DB_PASSWORD ||
    "dev-member-secret"
  );
}

export function signMemberToken(userId: number, username: string) {
  const payload = `${userId}:${username}`;
  const sig = createHmac("sha256", memberSessionSecret()).update(payload).digest("hex");
  return `${payload}:${sig}`;
}

export function verifyMemberToken(token: string) {
  const parts = token.split(":");
  if (parts.length !== 3) return null;
  const [userIdRaw, username, sig] = parts;
  const userId = Number(userIdRaw);
  if (!userId || !username || !sig) return null;
  const expected = createHmac("sha256", memberSessionSecret()).update(`${userId}:${username}`).digest("hex");
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  return { userId, username };
}
