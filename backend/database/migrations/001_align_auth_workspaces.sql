-- ============================================================================
-- Migration 001: Align Auth & Multi-Company Workspace Tables
-- ============================================================================
-- Note: For existing MySQL 8 databases created before the auth workspace merge,
-- prefer running `npm run db:migrate` (src/scripts/migrate.js) which checks
-- INFORMATION_SCHEMA idempotently before altering `users`.
-- Fresh databases should import `backend/database/schema.sql` directly.
-- ============================================================================

INSERT IGNORE INTO `roles` (`name`, `description`) VALUES
  ('administrator', 'System administrator with full access to users, roles, and system configuration'),
  ('project_manager', 'Manages assigned projects, milestones, tasks, budgets, and request approvals'),
  ('engineer', 'Site or project engineer managing technical tasks, material requests, and documents'),
  ('worker', 'Field worker / employee with access to own tasks, attendance, and basic requests');

CREATE TABLE IF NOT EXISTS `system_admins` (
  `user_id`    INT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_system_admins_user_id`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `companies` (
  `id`         INT NOT NULL AUTO_INCREMENT,
  `name`       VARCHAR(150) NOT NULL,
  `code`       VARCHAR(50) NOT NULL,
  `status`     VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  `created_by` INT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_companies_code` (`code`),
  KEY `idx_companies_status` (`status`),
  CONSTRAINT `fk_companies_created_by`
    FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_companies_status`
    CHECK (`status` IN ('PENDING', 'APPROVED', 'SUSPENDED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `company_memberships` (
  `id`         INT NOT NULL AUTO_INCREMENT,
  `user_id`    INT NOT NULL,
  `company_id` INT NOT NULL,
  `role_id`    INT NOT NULL,
  `project_id` INT NULL,
  `status`     VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_company_membership` (`user_id`, `company_id`),
  KEY `idx_cm_company_id` (`company_id`),
  KEY `idx_cm_role_id` (`role_id`),
  KEY `idx_cm_project_id` (`project_id`),
  CONSTRAINT `fk_cm_user_id`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_cm_company_id`
    FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_cm_role_id`
    FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_cm_project_id`
    FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_cm_status`
    CHECK (`status` IN ('ACTIVE', 'INVITED', 'SUSPENDED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `invitations` (
  `id`          INT NOT NULL AUTO_INCREMENT,
  `company_id`  INT NOT NULL,
  `email`       VARCHAR(150) NOT NULL,
  `role_id`     INT NOT NULL,
  `token_hash`  CHAR(64) NOT NULL,
  `status`      VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  `invited_by`  INT NULL,
  `expires_at`  DATETIME NOT NULL,
  `accepted_at` DATETIME NULL,
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_invitations_token_hash` (`token_hash`),
  KEY `idx_invitations_company_email` (`company_id`, `email`),
  CONSTRAINT `fk_invitations_company_id`
    FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_invitations_role_id`
    FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_invitations_invited_by`
    FOREIGN KEY (`invited_by`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_invitations_status`
    CHECK (`status` IN ('PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
