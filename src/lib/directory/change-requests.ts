import type { RowDataPacket } from "mysql2";
import { execute, queryRows } from "@/lib/db";
import {
  createMember,
  deleteMember,
  getMember,
  setMemberActive,
  updateMember,
} from "@/lib/directory/repository";
import { toDateOnly } from "@/lib/directory/dates";
import type { MemberProfileInput, MemberRecord } from "@/lib/directory/types";
import {
  sendChangeRequestDecisionEmail,
  sendChangeRequestSubmittedEmail,
  notifyOffice,
} from "@/lib/directory/mail";

export type ChangeAction = "update_member" | "add_member" | "delete_member";

export type ChangeRequestRow = RowDataPacket & {
  id: number;
  user_id: number;
  member_id: number;
  family_id: number;
  action: ChangeAction;
  target_member_id: number | null;
  payload_json: string | Record<string, unknown>;
  summary: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  username?: string;
  email?: string;
  member_name?: string;
};

export const CHANGE_FIELD_LABELS: Record<string, string> = {
  name: "Name",
  relationship: "Relationship",
  permanent_address: "Permanent address",
  current_address: "Current address",
  prayer_group: "Prayer group",
  mobile: "Mobile",
  home_phone: "Home phone",
  alt_mobile: "Alt. mobile",
  email: "Email",
  profession: "Profession",
  church_code: "Church code",
  membership_status: "Membership status",
  membership_started_on: "Membership started",
  blood_group: "Blood group",
  location: "Location",
  country: "Living country",
};

const TRACKED_FIELDS = Object.keys(CHANGE_FIELD_LABELS);

export function parsePayload(raw: string | Record<string, unknown>) {
  if (typeof raw === "object" && raw) return raw as Record<string, unknown>;
  try {
    return JSON.parse(String(raw || "{}")) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function getProposedFromPayload(raw: string | Record<string, unknown>) {
  const payload = parsePayload(raw);
  if (payload.proposed && typeof payload.proposed === "object") {
    return payload.proposed as Record<string, unknown>;
  }
  // Legacy flat payloads
  return payload;
}

export function getBeforeFromPayload(raw: string | Record<string, unknown>) {
  const payload = parsePayload(raw);
  if (payload.before && typeof payload.before === "object") {
    return payload.before as Record<string, unknown>;
  }
  return null;
}

function normalizeValue(value: unknown) {
  if (value == null) return "";
  return String(value).replace(/\r\n/g, "\n").trim();
}

export function diffMemberFields(
  before: Record<string, unknown> | null | undefined,
  proposed: Record<string, unknown>,
) {
  const changes: { key: string; label: string; from: string; to: string }[] = [];
  for (const key of TRACKED_FIELDS) {
    const from = normalizeValue(before?.[key]);
    const to = normalizeValue(proposed[key]);
    if (from !== to) {
      changes.push({
        key,
        label: CHANGE_FIELD_LABELS[key] || key,
        from: from || "—",
        to: to || "—",
      });
    }
  }
  return changes;
}

export function snapshotMember(member: MemberRecord): Record<string, unknown> {
  return {
    name: member.name,
    relationship: member.relationship,
    permanent_address: member.permanent_address,
    current_address: member.current_address,
    prayer_group: member.prayer_group,
    mobile: member.mobile,
    home_phone: member.home_phone,
    alt_mobile: member.alt_mobile,
    email: member.email,
    profession: member.profession,
    church_code: member.church_code,
    membership_status: member.membership_status,
    membership_started_on: toDateOnly(member.membership_started_on),
    blood_group: member.blood_group,
    location: member.location,
    country: member.country,
  };
}

function formatChangesForEmail(changes: { label: string; from: string; to: string }[]) {
  if (!changes.length) return "No field differences detected.";
  return changes.map((c) => `• ${c.label}: "${c.from}" → "${c.to}"`).join("\n");
}

export async function createChangeRequest(input: {
  userId: number;
  memberId: number;
  familyId: number;
  action: ChangeAction;
  targetMemberId?: number | null;
  payload: Record<string, unknown>;
  before?: Record<string, unknown> | null;
  summary: string;
  notifyEmail: string;
}) {
  const proposed = input.payload;
  const before = input.before || null;
  const changes = input.action === "add_member" ? [] : diffMemberFields(before, proposed);
  const wrapped = {
    proposed,
    before,
    changes,
  };

  const detailLines =
    input.action === "add_member"
      ? TRACKED_FIELDS.filter((k) => normalizeValue(proposed[k]))
          .map((k) => `• ${CHANGE_FIELD_LABELS[k]}: ${normalizeValue(proposed[k])}`)
          .join("\n")
      : input.action === "delete_member"
        ? `• Member: ${normalizeValue(proposed.name) || "selected member"}`
        : formatChangesForEmail(changes);

  const result = await execute(
    `INSERT INTO directory_change_requests (
      user_id, member_id, family_id, action, target_member_id, payload_json, summary, status
    ) VALUES (
      :user_id, :member_id, :family_id, :action, :target_member_id, :payload_json, :summary, 'pending'
    )`,
    {
      user_id: input.userId,
      member_id: input.memberId,
      family_id: input.familyId,
      action: input.action,
      target_member_id: input.targetMemberId ?? null,
      payload_json: JSON.stringify(wrapped),
      summary: input.summary.slice(0, 500),
    },
  );

  const mailBody = `${input.summary}\n\nDetails:\n${detailLines}`;

  try {
    await sendChangeRequestSubmittedEmail(input.notifyEmail, mailBody);
  } catch (err) {
    console.error("[change-request] user confirmation email failed", err instanceof Error ? err.message : err);
  }

  await notifyOffice(
    "Karoor Palli — directory change request",
    `A member submitted a directory change awaiting approval.\n\n${mailBody}\n\nReview in /admin/directory/requests`,
  );

  return result.insertId;
}

export async function listPendingChangeRequests() {
  return queryRows<ChangeRequestRow>(
    `SELECT r.*, u.username, u.email, m.name AS member_name
     FROM directory_change_requests r
     INNER JOIN directory_users u ON u.id = r.user_id
     INNER JOIN members m ON m.id = r.member_id
     WHERE r.status = 'pending'
     ORDER BY r.created_at ASC`,
  );
}

export async function listChangeRequestsForUser(userId: number) {
  return queryRows<ChangeRequestRow>(
    `SELECT * FROM directory_change_requests
     WHERE user_id = :userId
     ORDER BY created_at DESC
     LIMIT 20`,
    { userId },
  );
}

export async function getChangeRequest(id: number) {
  const rows = await queryRows<ChangeRequestRow>(
    `SELECT r.*, u.username, u.email, m.name AS member_name
     FROM directory_change_requests r
     INNER JOIN directory_users u ON u.id = r.user_id
     INNER JOIN members m ON m.id = r.member_id
     WHERE r.id = :id
     LIMIT 1`,
    { id },
  );
  return rows[0] || null;
}

function payloadToMemberInput(payload: Record<string, unknown>): MemberProfileInput {
  return {
    name: String(payload.name || ""),
    relationship: String(payload.relationship || ""),
    permanent_address: String(payload.permanent_address || ""),
    current_address: String(payload.current_address || ""),
    prayer_group: String(payload.prayer_group || ""),
    mobile: String(payload.mobile || ""),
    home_phone: String(payload.home_phone || ""),
    alt_mobile: String(payload.alt_mobile || ""),
    email: String(payload.email || ""),
    profession: String(payload.profession || ""),
    church_code: String(payload.church_code || ""),
    membership_status: (payload.membership_status as MemberProfileInput["membership_status"]) || "active",
    membership_started_on: toDateOnly(payload.membership_started_on),
    blood_group: String(payload.blood_group || ""),
    location: String(payload.location || ""),
    country: String(payload.country || ""),
    is_active: payload.is_active !== false && payload.is_active !== 0 && payload.is_active !== "0",
  };
}

async function resolveDecisionEmails(row: ChangeRequestRow) {
  const emails = new Set<string>();
  const add = (value?: string | null) => {
    const v = String(value || "").trim().toLowerCase();
    if (v.includes("@")) emails.add(v);
  };
  add(row.email);
  const member = await getMember(row.member_id);
  add(member?.email);
  const targetId = row.target_member_id || row.member_id;
  if (targetId !== row.member_id) {
    const target = await getMember(targetId);
    add(target?.email);
  }
  const proposed = getProposedFromPayload(row.payload_json);
  add(typeof proposed.email === "string" ? proposed.email : null);
  return Array.from(emails);
}

export async function decideChangeRequest(id: number, decision: "approved" | "rejected") {
  const row = await getChangeRequest(id);
  if (!row || row.status !== "pending") throw new Error("Request not found or already reviewed");

  const proposed = getProposedFromPayload(row.payload_json);
  const before = getBeforeFromPayload(row.payload_json);
  const changes = diffMemberFields(before, proposed);
  const detail =
    row.action === "add_member"
      ? TRACKED_FIELDS.filter((k) => normalizeValue(proposed[k]))
          .map((k) => `• ${CHANGE_FIELD_LABELS[k]}: ${normalizeValue(proposed[k])}`)
          .join("\n")
      : row.action === "delete_member"
        ? `• Member: ${normalizeValue(proposed.name) || "selected member"}`
        : formatChangesForEmail(changes);

  if (decision === "approved") {
    if (row.action === "update_member") {
      const targetId = row.target_member_id || row.member_id;
      const input = payloadToMemberInput(proposed);
      // Keep existing email if the form left it blank
      if (!input.email) {
        const current = await getMember(targetId);
        input.email = current?.email || "";
      }
      await updateMember(targetId, input);
    } else if (row.action === "add_member") {
      await createMember(row.family_id, payloadToMemberInput(proposed));
    } else if (row.action === "delete_member") {
      const targetId = row.target_member_id;
      if (!targetId) throw new Error("Missing target member");
      const target = await getMember(targetId);
      if (!target) throw new Error("Member not found");
      if (target.is_family_head) {
        await setMemberActive(targetId, false);
      } else {
        try {
          await deleteMember(targetId);
        } catch {
          await setMemberActive(targetId, false);
        }
      }
    }
  }

  await execute(
    `UPDATE directory_change_requests
     SET status = :status, reviewed_at = CURRENT_TIMESTAMP
     WHERE id = :id`,
    { id, status: decision },
  );

  const recipients = await resolveDecisionEmails(row);
  let mailStatus: "sent" | "failed" | "skipped" = "skipped";
  let mailError = "";
  let mailedTo = "";

  if (recipients.length === 0) {
    mailStatus = "skipped";
    mailError = "No member email on the account or profile";
    console.error("[change-request] decision email skipped — no recipient", { id, decision });
  } else {
    try {
      await sendChangeRequestDecisionEmail(
        recipients,
        decision,
        `${row.summary}\n\nDetails:\n${detail}`,
      );
      mailStatus = "sent";
      mailedTo = recipients.join(", ");
      console.info("[change-request] decision email sent", { id, decision, mailedTo });
    } catch (err) {
      mailStatus = "failed";
      mailError = err instanceof Error ? err.message : "SMTP send failed";
      console.error("[change-request] decision email failed", mailError);
    }
  }

  return { row, mailStatus, mailError, mailedTo };
}
