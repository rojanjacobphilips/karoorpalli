import mysql, {
  type Pool,
  type RowDataPacket,
  type ResultSetHeader,
  type QueryValues,
  type ExecuteValues,
} from "mysql2/promise";

let pool: Pool | null = null;
let schemaReady: Promise<void> | null = null;

export function dbConfigured() {
  return Boolean(process.env.DB_HOST && process.env.DB_NAME && process.env.DB_USER && process.env.DB_PASSWORD);
}

export function getPool() {
  if (!dbConfigured()) {
    throw new Error("Directory database is not configured (DB_HOST / DB_NAME / DB_USER / DB_PASSWORD).");
  }
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      waitForConnections: true,
      connectionLimit: 5,
      namedPlaceholders: true,
      // Keep DATE/DATETIME as strings so form date inputs get YYYY-MM-DD
      dateStrings: true,
      timezone: "Z",
    });
  }
  return pool;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS families (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  family_head_name VARCHAR(200) NOT NULL,
  permanent_address TEXT NULL,
  current_address TEXT NULL,
  prayer_group VARCHAR(120) NULL,
  mobile VARCHAR(40) NULL,
  home_phone VARCHAR(40) NULL,
  alt_mobile VARCHAR(40) NULL,
  email VARCHAR(190) NULL,
  profession VARCHAR(120) NULL,
  church_code VARCHAR(64) NOT NULL,
  membership_status ENUM('active','inactive','pending') NOT NULL DEFAULT 'active',
  membership_started_on DATE NULL,
  blood_group VARCHAR(16) NULL,
  location VARCHAR(160) NULL,
  country VARCHAR(120) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_families_church_code (church_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS members (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  family_id INT UNSIGNED NOT NULL,
  is_family_head TINYINT(1) NOT NULL DEFAULT 0,
  name VARCHAR(200) NOT NULL,
  relationship VARCHAR(80) NULL,
  permanent_address TEXT NULL,
  current_address TEXT NULL,
  prayer_group VARCHAR(120) NULL,
  mobile VARCHAR(40) NULL,
  home_phone VARCHAR(40) NULL,
  alt_mobile VARCHAR(40) NULL,
  email VARCHAR(190) NULL,
  profession VARCHAR(120) NULL,
  church_code VARCHAR(64) NULL,
  membership_status ENUM('active','inactive','pending') NOT NULL DEFAULT 'active',
  membership_started_on DATE NULL,
  blood_group VARCHAR(16) NULL,
  location VARCHAR(160) NULL,
  country VARCHAR(120) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_members_family (family_id),
  KEY idx_members_church_code (church_code),
  KEY idx_members_name (name),
  CONSTRAINT fk_members_family FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS directory_users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  member_id INT UNSIGNED NOT NULL,
  username VARCHAR(80) NOT NULL,
  password_hash VARCHAR(255) NULL,
  email VARCHAR(190) NOT NULL,
  mobile VARCHAR(40) NULL,
  status ENUM('pending','approved','rejected','deactivated') NOT NULL DEFAULT 'pending',
  email_verified_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_directory_users_member (member_id),
  UNIQUE KEY uq_directory_users_username (username),
  KEY idx_directory_users_email (email),
  CONSTRAINT fk_directory_users_member FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS directory_otps (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL,
  purpose ENUM('register','reset') NOT NULL,
  code_hash VARCHAR(255) NOT NULL,
  payload_json JSON NULL,
  expires_at TIMESTAMP NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  consumed_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_directory_otps_email_purpose (email, purpose)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS directory_password_resets (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  email VARCHAR(190) NOT NULL,
  token_hash VARCHAR(255) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  consumed_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_directory_password_resets_token (token_hash),
  KEY idx_directory_password_resets_user (user_id),
  CONSTRAINT fk_directory_password_resets_user FOREIGN KEY (user_id) REFERENCES directory_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS directory_change_requests (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  member_id INT UNSIGNED NOT NULL,
  family_id INT UNSIGNED NOT NULL,
  action ENUM('update_member','add_member','delete_member') NOT NULL,
  target_member_id INT UNSIGNED NULL,
  payload_json JSON NOT NULL,
  summary VARCHAR(500) NOT NULL,
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  reviewed_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_directory_change_requests_status (status),
  KEY idx_directory_change_requests_user (user_id),
  CONSTRAINT fk_directory_change_requests_user FOREIGN KEY (user_id) REFERENCES directory_users(id) ON DELETE CASCADE,
  CONSTRAINT fk_directory_change_requests_member FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE,
  CONSTRAINT fk_directory_change_requests_family FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

const SCHEMA_MIGRATIONS = [
  "ALTER TABLE families ADD COLUMN location VARCHAR(160) NULL",
  "ALTER TABLE families ADD COLUMN country VARCHAR(120) NULL",
  "ALTER TABLE members ADD COLUMN location VARCHAR(160) NULL",
  "ALTER TABLE members ADD COLUMN country VARCHAR(120) NULL",
];

export async function ensureDirectorySchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      const db = getPool();
      for (const statement of SCHEMA_SQL.split(";").map((s) => s.trim()).filter(Boolean)) {
        await db.query(statement);
      }
      for (const statement of SCHEMA_MIGRATIONS) {
        try {
          await db.query(statement);
        } catch (err) {
          const code = (err as { code?: string }).code;
          // Duplicate column = already migrated
          if (code !== "ER_DUP_FIELDNAME") throw err;
        }
      }
    })().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}

export async function queryRows<T extends RowDataPacket>(sql: string, params?: QueryValues) {
  await ensureDirectorySchema();
  const [rows] = await getPool().query<T[]>(sql, params);
  return rows;
}

export async function execute(sql: string, params?: ExecuteValues) {
  await ensureDirectorySchema();
  const [result] = await getPool().execute<ResultSetHeader>(sql, params ?? []);
  return result;
}
