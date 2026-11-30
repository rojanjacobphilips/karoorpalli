import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { execute, queryRows } from "@/lib/db";
import { toDateOnly } from "@/lib/directory/dates";
import type {
  DirectoryUserRecord,
  FamilyInput,
  FamilyRecord,
  MemberProfileInput,
  MemberRecord,
  UserStatus,
} from "@/lib/directory/types";

function emptyToNull(value?: string | null) {
  const v = value?.trim();
  return v ? v : null;
}

function dateOrNull(value?: string | null | Date) {
  return toDateOnly(value);
}

export async function listFamilies() {
  return queryRows<FamilyRecord & RowDataPacket>(
    `SELECT * FROM families ORDER BY family_head_name ASC`,
  );
}

export async function getFamily(id: number) {
  const rows = await queryRows<FamilyRecord & RowDataPacket>(
    `SELECT * FROM families WHERE id = :id LIMIT 1`,
    { id },
  );
  return rows[0] || null;
}

export async function getFamilyByChurchCode(churchCode: string) {
  const rows = await queryRows<FamilyRecord & RowDataPacket>(
    `SELECT * FROM families WHERE church_code = :code LIMIT 1`,
    { code: churchCode.trim() },
  );
  return rows[0] || null;
}

export async function listMembersByFamily(familyId: number) {
  return queryRows<MemberRecord & RowDataPacket>(
    `SELECT * FROM members WHERE family_id = :familyId ORDER BY is_family_head DESC, name ASC`,
    { familyId },
  );
}

export async function getMember(id: number) {
  const rows = await queryRows<MemberRecord & RowDataPacket>(
    `SELECT * FROM members WHERE id = :id LIMIT 1`,
    { id },
  );
  return rows[0] || null;
}

export async function createFamilyWithHead(input: FamilyInput) {
  const result = await execute(
    `INSERT INTO families (
      family_head_name, permanent_address, current_address, prayer_group,
      mobile, home_phone, alt_mobile, email, profession, church_code,
      membership_status, membership_started_on, blood_group, location, country, is_active, notes
    ) VALUES (
      :family_head_name, :permanent_address, :current_address, :prayer_group,
      :mobile, :home_phone, :alt_mobile, :email, :profession, :church_code,
      :membership_status, :membership_started_on, :blood_group, :location, :country, :is_active, :notes
    )`,
    {
      family_head_name: input.family_head_name.trim(),
      permanent_address: emptyToNull(input.permanent_address),
      current_address: emptyToNull(input.current_address),
      prayer_group: emptyToNull(input.prayer_group),
      mobile: emptyToNull(input.mobile),
      home_phone: emptyToNull(input.home_phone),
      alt_mobile: emptyToNull(input.alt_mobile),
      email: emptyToNull(input.email),
      profession: emptyToNull(input.profession),
      church_code: input.church_code.trim(),
      membership_status: input.membership_status || "active",
      membership_started_on: dateOrNull(input.membership_started_on),
      blood_group: emptyToNull(input.blood_group),
      location: emptyToNull(input.location),
      country: emptyToNull(input.country),
      is_active: input.is_active === false ? 0 : 1,
      notes: emptyToNull(input.notes),
    },
  );

  const familyId = result.insertId;
  const memberResult = await execute(
    `INSERT INTO members (
      family_id, is_family_head, name, relationship, permanent_address, current_address,
      prayer_group, mobile, home_phone, alt_mobile, email, profession, church_code,
      membership_status, membership_started_on, blood_group, location, country, is_active
    ) VALUES (
      :family_id, 1, :name, 'Head', :permanent_address, :current_address,
      :prayer_group, :mobile, :home_phone, :alt_mobile, :email, :profession, :church_code,
      :membership_status, :membership_started_on, :blood_group, :location, :country, :is_active
    )`,
    {
      family_id: familyId,
      name: input.family_head_name.trim(),
      permanent_address: emptyToNull(input.permanent_address),
      current_address: emptyToNull(input.current_address),
      prayer_group: emptyToNull(input.prayer_group),
      mobile: emptyToNull(input.mobile),
      home_phone: emptyToNull(input.home_phone),
      alt_mobile: emptyToNull(input.alt_mobile),
      email: emptyToNull(input.email),
      profession: emptyToNull(input.profession),
      church_code: input.church_code.trim(),
      membership_status: input.membership_status || "active",
      membership_started_on: dateOrNull(input.membership_started_on),
      blood_group: emptyToNull(input.blood_group),
      location: emptyToNull(input.location),
      country: emptyToNull(input.country),
      is_active: input.is_active === false ? 0 : 1,
    },
  );

  return { familyId, memberId: memberResult.insertId };
}

export async function updateFamily(id: number, input: FamilyInput) {
  await execute(
    `UPDATE families SET
      family_head_name = :family_head_name,
      permanent_address = :permanent_address,
      current_address = :current_address,
      prayer_group = :prayer_group,
      mobile = :mobile,
      home_phone = :home_phone,
      alt_mobile = :alt_mobile,
      email = :email,
      profession = :profession,
      church_code = :church_code,
      membership_status = :membership_status,
      membership_started_on = :membership_started_on,
      blood_group = :blood_group,
      location = :location,
      country = :country,
      is_active = :is_active,
      notes = :notes
     WHERE id = :id`,
    {
      id,
      family_head_name: input.family_head_name.trim(),
      permanent_address: emptyToNull(input.permanent_address),
      current_address: emptyToNull(input.current_address),
      prayer_group: emptyToNull(input.prayer_group),
      mobile: emptyToNull(input.mobile),
      home_phone: emptyToNull(input.home_phone),
      alt_mobile: emptyToNull(input.alt_mobile),
      email: emptyToNull(input.email),
      profession: emptyToNull(input.profession),
      church_code: input.church_code.trim(),
      membership_status: input.membership_status || "active",
      membership_started_on: dateOrNull(input.membership_started_on),
      blood_group: emptyToNull(input.blood_group),
      location: emptyToNull(input.location),
      country: emptyToNull(input.country),
      is_active: input.is_active === false ? 0 : 1,
      notes: emptyToNull(input.notes),
    },
  );

  await execute(
    `UPDATE members SET
      name = :name,
      permanent_address = :permanent_address,
      current_address = :current_address,
      prayer_group = :prayer_group,
      mobile = :mobile,
      home_phone = :home_phone,
      alt_mobile = :alt_mobile,
      email = :email,
      profession = :profession,
      church_code = :church_code,
      membership_status = :membership_status,
      membership_started_on = :membership_started_on,
      blood_group = :blood_group,
      location = :location,
      country = :country,
      is_active = :is_active
     WHERE family_id = :family_id AND is_family_head = 1`,
    {
      family_id: id,
      name: input.family_head_name.trim(),
      permanent_address: emptyToNull(input.permanent_address),
      current_address: emptyToNull(input.current_address),
      prayer_group: emptyToNull(input.prayer_group),
      mobile: emptyToNull(input.mobile),
      home_phone: emptyToNull(input.home_phone),
      alt_mobile: emptyToNull(input.alt_mobile),
      email: emptyToNull(input.email),
      profession: emptyToNull(input.profession),
      church_code: input.church_code.trim(),
      membership_status: input.membership_status || "active",
      membership_started_on: dateOrNull(input.membership_started_on),
      blood_group: emptyToNull(input.blood_group),
      location: emptyToNull(input.location),
      country: emptyToNull(input.country),
      is_active: input.is_active === false ? 0 : 1,
    },
  );
}

export async function setFamilyActive(id: number, active: boolean) {
  await execute(`UPDATE families SET is_active = :active, membership_status = :status WHERE id = :id`, {
    id,
    active: active ? 1 : 0,
    status: active ? "active" : "inactive",
  });
  await execute(`UPDATE members SET is_active = :active WHERE family_id = :id`, {
    id,
    active: active ? 1 : 0,
  });
}

export async function deleteFamily(id: number) {
  await execute(`DELETE FROM families WHERE id = :id`, { id });
}

export async function createMember(familyId: number, input: MemberProfileInput) {
  const result = await execute(
    `INSERT INTO members (
      family_id, is_family_head, name, relationship, permanent_address, current_address,
      prayer_group, mobile, home_phone, alt_mobile, email, profession, church_code,
      membership_status, membership_started_on, blood_group, location, country, is_active
    ) VALUES (
      :family_id, 0, :name, :relationship, :permanent_address, :current_address,
      :prayer_group, :mobile, :home_phone, :alt_mobile, :email, :profession, :church_code,
      :membership_status, :membership_started_on, :blood_group, :location, :country, :is_active
    )`,
    {
      family_id: familyId,
      name: input.name.trim(),
      relationship: emptyToNull(input.relationship),
      permanent_address: emptyToNull(input.permanent_address),
      current_address: emptyToNull(input.current_address),
      prayer_group: emptyToNull(input.prayer_group),
      mobile: emptyToNull(input.mobile),
      home_phone: emptyToNull(input.home_phone),
      alt_mobile: emptyToNull(input.alt_mobile),
      email: emptyToNull(input.email),
      profession: emptyToNull(input.profession),
      church_code: emptyToNull(input.church_code),
      membership_status: input.membership_status || "active",
      membership_started_on: dateOrNull(input.membership_started_on),
      blood_group: emptyToNull(input.blood_group),
      location: emptyToNull(input.location),
      country: emptyToNull(input.country),
      is_active: input.is_active === false ? 0 : 1,
    },
  );
  return result.insertId;
}

export async function updateMember(id: number, input: MemberProfileInput) {
  await execute(
    `UPDATE members SET
      name = :name,
      relationship = :relationship,
      permanent_address = :permanent_address,
      current_address = :current_address,
      prayer_group = :prayer_group,
      mobile = :mobile,
      home_phone = :home_phone,
      alt_mobile = :alt_mobile,
      email = :email,
      profession = :profession,
      church_code = :church_code,
      membership_status = :membership_status,
      membership_started_on = :membership_started_on,
      blood_group = :blood_group,
      location = :location,
      country = :country,
      is_active = :is_active
     WHERE id = :id`,
    {
      id,
      name: input.name.trim(),
      relationship: emptyToNull(input.relationship),
      permanent_address: emptyToNull(input.permanent_address),
      current_address: emptyToNull(input.current_address),
      prayer_group: emptyToNull(input.prayer_group),
      mobile: emptyToNull(input.mobile),
      home_phone: emptyToNull(input.home_phone),
      alt_mobile: emptyToNull(input.alt_mobile),
      email: emptyToNull(input.email),
      profession: emptyToNull(input.profession),
      church_code: emptyToNull(input.church_code),
      membership_status: input.membership_status || "active",
      membership_started_on: dateOrNull(input.membership_started_on),
      blood_group: emptyToNull(input.blood_group),
      location: emptyToNull(input.location),
      country: emptyToNull(input.country),
      is_active: input.is_active === false ? 0 : 1,
    },
  );

  const member = await getMember(id);
  if (member?.is_family_head) {
    await execute(
      `UPDATE families SET
        family_head_name = :name,
        permanent_address = :permanent_address,
        current_address = :current_address,
        prayer_group = :prayer_group,
        mobile = :mobile,
        home_phone = :home_phone,
        alt_mobile = :alt_mobile,
        email = :email,
        profession = :profession,
        church_code = COALESCE(:church_code, church_code),
        membership_status = :membership_status,
        membership_started_on = :membership_started_on,
        blood_group = :blood_group,
        location = :location,
        country = :country,
        is_active = :is_active
       WHERE id = :family_id`,
      {
        family_id: member.family_id,
        name: input.name.trim(),
        permanent_address: emptyToNull(input.permanent_address),
        current_address: emptyToNull(input.current_address),
        prayer_group: emptyToNull(input.prayer_group),
        mobile: emptyToNull(input.mobile),
        home_phone: emptyToNull(input.home_phone),
        alt_mobile: emptyToNull(input.alt_mobile),
        email: emptyToNull(input.email),
        profession: emptyToNull(input.profession),
        church_code: emptyToNull(input.church_code),
        membership_status: input.membership_status || "active",
        membership_started_on: dateOrNull(input.membership_started_on),
        blood_group: emptyToNull(input.blood_group),
        location: emptyToNull(input.location),
        country: emptyToNull(input.country),
        is_active: input.is_active === false ? 0 : 1,
      },
    );
  }
}

export type AdminMemberListRow = MemberRecord &
  RowDataPacket & {
    family_head_name: string;
    family_church_code: string;
    family_is_active: number;
  };

export async function searchAdminMembers(filters: {
  name?: string;
  mobile?: string;
  location?: string;
  country?: string;
}) {
  const name = filters.name?.trim();
  const mobile = filters.mobile?.trim();
  const location = filters.location?.trim();
  const country = filters.country?.trim();

  // Match filters against any family member, but return only the family head row.
  const matchClauses: string[] = ["1=1"];
  const params: Record<string, string> = {};

  if (name) {
    matchClauses.push(`(m.name LIKE :name OR f.family_head_name LIKE :name)`);
    params.name = `%${name}%`;
  }
  if (mobile) {
    matchClauses.push(`(
      COALESCE(m.mobile,'') LIKE :mobile OR
      COALESCE(m.alt_mobile,'') LIKE :mobile OR
      COALESCE(m.home_phone,'') LIKE :mobile OR
      COALESCE(f.mobile,'') LIKE :mobile OR
      COALESCE(f.alt_mobile,'') LIKE :mobile
    )`);
    params.mobile = `%${mobile}%`;
  }
  if (location) {
    matchClauses.push(`(
      COALESCE(m.location,'') LIKE :location OR
      COALESCE(f.location,'') LIKE :location OR
      COALESCE(m.current_address,'') LIKE :location OR
      COALESCE(m.permanent_address,'') LIKE :location OR
      COALESCE(f.current_address,'') LIKE :location OR
      COALESCE(f.permanent_address,'') LIKE :location
    )`);
    params.location = `%${location}%`;
  }
  if (country) {
    matchClauses.push(`(COALESCE(m.country,'') LIKE :country OR COALESCE(f.country,'') LIKE :country)`);
    params.country = `%${country}%`;
  }

  return queryRows<AdminMemberListRow>(
    `SELECT head.*,
            f.family_head_name,
            f.church_code AS family_church_code,
            f.is_active AS family_is_active
     FROM members head
     INNER JOIN families f ON f.id = head.family_id
     WHERE head.is_family_head = 1
       AND head.family_id IN (
         SELECT m.family_id
         FROM members m
         INNER JOIN families f ON f.id = m.family_id
         WHERE ${matchClauses.join(" AND ")}
       )
     ORDER BY head.name ASC
     LIMIT 500`,
    params,
  );
}

export async function setMemberActive(id: number, active: boolean) {
  await execute(
    `UPDATE members SET is_active = :active, membership_status = :status WHERE id = :id`,
    { id, active: active ? 1 : 0, status: active ? "active" : "inactive" },
  );
}

export async function deleteMember(id: number) {
  const member = await getMember(id);
  if (!member) return;
  if (member.is_family_head) {
    throw new Error("Cannot delete the family head. Deactivate or delete the whole family.");
  }
  await execute(`DELETE FROM members WHERE id = :id`, { id });
}

export async function findMemberForRegistration(churchCode: string, email: string, mobile: string) {
  const rows = await queryRows<MemberRecord & RowDataPacket>(
    `SELECT m.*
     FROM members m
     INNER JOIN families f ON f.id = m.family_id
     WHERE f.is_active = 1 AND m.is_active = 1
       AND (
         LOWER(TRIM(m.church_code)) = LOWER(TRIM(:code))
         OR LOWER(TRIM(f.church_code)) = LOWER(TRIM(:code))
       )
       AND LOWER(TRIM(COALESCE(m.email, ''))) = LOWER(TRIM(:email))
       AND (
         REPLACE(REPLACE(COALESCE(m.mobile,''), ' ', ''), '+', '') = REPLACE(REPLACE(:mobile, ' ', ''), '+', '')
         OR REPLACE(REPLACE(COALESCE(m.alt_mobile,''), ' ', ''), '+', '') = REPLACE(REPLACE(:mobile, ' ', ''), '+', '')
         OR REPLACE(REPLACE(COALESCE(f.mobile,''), ' ', ''), '+', '') = REPLACE(REPLACE(:mobile, ' ', ''), '+', '')
       )
     LIMIT 1`,
    { code: churchCode, email, mobile },
  );
  return rows[0] || null;
}

export async function listDirectoryUsers() {
  return queryRows<
    DirectoryUserRecord &
      RowDataPacket & {
        member_name: string;
        church_code: string | null;
        family_church_code: string;
      }
  >(
    `SELECT u.*, m.name AS member_name, m.church_code, f.church_code AS family_church_code
     FROM directory_users u
     INNER JOIN members m ON m.id = u.member_id
     INNER JOIN families f ON f.id = m.family_id
     ORDER BY u.created_at DESC`,
  );
}

export async function getDirectoryUserByUsername(username: string) {
  const rows = await queryRows<DirectoryUserRecord & RowDataPacket>(
    `SELECT * FROM directory_users WHERE username = :username LIMIT 1`,
    { username: username.trim() },
  );
  return rows[0] || null;
}

export async function getDirectoryUserByEmail(email: string) {
  const rows = await queryRows<DirectoryUserRecord & RowDataPacket>(
    `SELECT * FROM directory_users WHERE LOWER(email) = LOWER(:email) LIMIT 1`,
    { email: email.trim() },
  );
  return rows[0] || null;
}

export async function getDirectoryUserById(id: number) {
  const rows = await queryRows<DirectoryUserRecord & RowDataPacket>(
    `SELECT * FROM directory_users WHERE id = :id LIMIT 1`,
    { id },
  );
  return rows[0] || null;
}

export async function getDirectoryUserByMemberId(memberId: number) {
  const rows = await queryRows<DirectoryUserRecord & RowDataPacket>(
    `SELECT * FROM directory_users WHERE member_id = :memberId LIMIT 1`,
    { memberId },
  );
  return rows[0] || null;
}

export async function createDirectoryUser(input: {
  memberId: number;
  username: string;
  email: string;
  mobile?: string;
  passwordHash: string;
  status?: UserStatus;
  emailVerified?: boolean;
}) {
  const result = await execute(
    `INSERT INTO directory_users (
      member_id, username, password_hash, email, mobile, status, email_verified_at
    ) VALUES (
      :member_id, :username, :password_hash, :email, :mobile, :status,
      ${input.emailVerified ? "CURRENT_TIMESTAMP" : "NULL"}
    )`,
    {
      member_id: input.memberId,
      username: input.username.trim(),
      password_hash: input.passwordHash,
      email: input.email.trim().toLowerCase(),
      mobile: emptyToNull(input.mobile),
      status: input.status || "pending",
    },
  );
  return result.insertId;
}

export async function setDirectoryUserStatus(id: number, status: UserStatus) {
  await execute(`UPDATE directory_users SET status = :status WHERE id = :id`, { id, status });
}

export async function updateDirectoryUserPassword(id: number, passwordHash: string) {
  await execute(`UPDATE directory_users SET password_hash = :password_hash WHERE id = :id`, {
    id,
    password_hash: passwordHash,
  });
}

export async function deleteDirectoryUser(id: number) {
  await execute(`DELETE FROM directory_users WHERE id = :id`, { id });
}

export async function searchDirectoryMembers(q: string) {
  const term = `%${q.trim()}%`;
  if (!q.trim()) {
    return queryRows<
      MemberRecord &
        RowDataPacket & {
          family_head_name: string;
          family_church_code: string;
        }
    >(
      `SELECT m.*, f.family_head_name, f.church_code AS family_church_code
       FROM members m
       INNER JOIN families f ON f.id = m.family_id
       WHERE m.is_active = 1 AND f.is_active = 1
       ORDER BY m.name ASC
       LIMIT 300`,
    );
  }

  return queryRows<
    MemberRecord &
      RowDataPacket & {
        family_head_name: string;
        family_church_code: string;
      }
  >(
    `SELECT m.*, f.family_head_name, f.church_code AS family_church_code
     FROM members m
     INNER JOIN families f ON f.id = m.family_id
     WHERE m.is_active = 1 AND f.is_active = 1
       AND (
         m.name LIKE :term OR
         COALESCE(m.permanent_address,'') LIKE :term OR
         COALESCE(m.current_address,'') LIKE :term OR
         COALESCE(m.prayer_group,'') LIKE :term OR
         COALESCE(m.mobile,'') LIKE :term OR
         COALESCE(m.home_phone,'') LIKE :term OR
         COALESCE(m.alt_mobile,'') LIKE :term OR
         COALESCE(m.email,'') LIKE :term OR
         COALESCE(m.profession,'') LIKE :term OR
         COALESCE(m.church_code,'') LIKE :term OR
         COALESCE(m.blood_group,'') LIKE :term OR
         COALESCE(m.membership_status,'') LIKE :term OR
         COALESCE(m.location,'') LIKE :term OR
         COALESCE(m.country,'') LIKE :term OR
         f.family_head_name LIKE :term OR
         f.church_code LIKE :term OR
         COALESCE(f.prayer_group,'') LIKE :term OR
         COALESCE(f.location,'') LIKE :term OR
         COALESCE(f.country,'') LIKE :term
       )
     ORDER BY m.name ASC
     LIMIT 300`,
    { term },
  );
}

export type { ResultSetHeader };
