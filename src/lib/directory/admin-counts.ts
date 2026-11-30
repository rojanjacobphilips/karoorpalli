import type { RowDataPacket } from "mysql2";
import { dbConfigured, queryRows } from "@/lib/db";

export type AdminPendingCounts = {
  changeRequests: number;
  pendingUsers: number;
};

export async function getAdminPendingCounts(): Promise<AdminPendingCounts> {
  if (!dbConfigured()) return { changeRequests: 0, pendingUsers: 0 };
  try {
    const [requests] = await queryRows<RowDataPacket & { c: number }>(
      `SELECT COUNT(*) AS c FROM directory_change_requests WHERE status = 'pending'`,
    );
    const [users] = await queryRows<RowDataPacket & { c: number }>(
      `SELECT COUNT(*) AS c FROM directory_users WHERE status = 'pending'`,
    );
    return {
      changeRequests: Number(requests?.c || 0),
      pendingUsers: Number(users?.c || 0),
    };
  } catch (err) {
    console.error("[admin-counts] failed", err instanceof Error ? err.message : err);
    return { changeRequests: 0, pendingUsers: 0 };
  }
}
