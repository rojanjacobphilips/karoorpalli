import { readFileSync } from "fs";
import mysql from "mysql2/promise";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1)];
    }),
);

const c = await mysql.createConnection({
  host: env.DB_HOST,
  port: Number(env.DB_PORT || 3306),
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  multipleStatements: true,
});

await c.query(`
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
`);

const [tables] = await c.query("SHOW TABLES");
console.log(tables);
await c.end();
