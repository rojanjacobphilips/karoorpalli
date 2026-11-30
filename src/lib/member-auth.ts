import { cookies } from "next/headers";
import type { RowDataPacket } from "mysql2";
import { queryRows } from "@/lib/db";
import { signMemberToken, verifyMemberToken } from "@/lib/directory/crypto";
import type { DirectoryUserRecord } from "@/lib/directory/types";

export const MEMBER_COOKIE = "karoor_member";

type UserMemberRow = DirectoryUserRecord &
  RowDataPacket & {
    member_name: string;
    family_id: number;
    member_is_active: number;
  };

export async function setMemberSession(userId: number, username: string) {
  const jar = await cookies();
  jar.set(MEMBER_COOKIE, signMemberToken(userId, username), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function clearMemberSession() {
  const jar = await cookies();
  jar.set(MEMBER_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getMemberSession() {
  const jar = await cookies();
  const token = jar.get(MEMBER_COOKIE)?.value;
  if (!token) return null;
  return verifyMemberToken(token);
}

export async function getApprovedMemberUser() {
  const session = await getMemberSession();
  if (!session) return null;

  const rows = await queryRows<UserMemberRow>(
    `SELECT u.*, m.name AS member_name, m.family_id, m.is_active AS member_is_active
     FROM directory_users u
     INNER JOIN members m ON m.id = u.member_id
     WHERE u.id = :id AND u.username = :username
     LIMIT 1`,
    { id: session.userId, username: session.username },
  );
  const user = rows[0];
  if (!user) return null;
  if (user.status !== "approved" || !user.member_is_active) return null;
  return user;
}

export async function requireApprovedMember() {
  const user = await getApprovedMemberUser();
  if (!user) throw new Error("Not signed in");
  return user;
}
