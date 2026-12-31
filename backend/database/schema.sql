-- ============================================================================
-- Wamma Construction Integrated Management System (IMS)
-- Unified MySQL Database Schema (MySQL 8.0+)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Organization, Workforce & Access Control Foundation
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `roles` (
  `id`          INT NOT NULL AUTO_INCREMENT,
  `name`        VARCHAR(50) NOT NULL,
  `description` TEXT,
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_roles_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `departments` (
  `id`          INT NOT NULL AUTO_INCREMENT,
  `name`        VARCHAR(120) NOT NULL,
  `description` TEXT,
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_departments_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `employees` (
  `id`            INT NOT NULL AUTO_INCREMENT,
  `department_id` INT NULL,
  `employee_code` VARCHAR(50) NOT NULL,
  `full_name`     VARCHAR(180) NOT NULL,
  `email`         VARCHAR(255) NOT NULL,
  `position`      VARCHAR(100) NOT NULL,
  `phone`         VARCHAR(40),
  `hire_date`     DATE NOT NULL,
  `status`        ENUM('active', 'on_leave', 'inactive') NOT NULL DEFAULT 'active',
  `created_at`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_employees_code` (`employee_code`),
  UNIQUE KEY `uq_employees_email` (`email`),
  KEY `idx_employees_department_id` (`department_id`),
  CONSTRAINT `fk_employees_department`
    FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `id`            INT NOT NULL AUTO_INCREMENT,
  `role_id`       INT NOT NULL,
  `employee_id`   INT NULL,
  `full_name`     VARCHAR(120) NOT NULL,
  `username`      VARCHAR(50) NULL,
  `email`         VARCHAR(150) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `phone`         VARCHAR(30),
  `is_active`     TINYINT(1) NOT NULL DEFAULT 1,
  `last_login`    DATETIME NULL,
  `created_at`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  UNIQUE KEY `uq_users_username` (`username`),
  UNIQUE KEY `uq_users_employee_id` (`employee_id`),
  KEY `idx_users_role_id` (`role_id`),
  CONSTRAINT `fk_users_role_id`
    FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_users_employee_id`
    FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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

-- ----------------------------------------------------------------------------
-- 2. Project Management (Projects, Assignments, Milestones, Tasks)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `projects` (
  `id`               INT NOT NULL AUTO_INCREMENT,
  `company_id`       INT NULL,
  `department_id`    INT NULL,
  `project_code`     VARCHAR(50) NOT NULL,
  `name`             VARCHAR(180) NOT NULL,
  `client_name`      VARCHAR(160) NULL,
  `description`      TEXT,
  `site_location`    VARCHAR(255),
  `manager_id`       INT NULL,
  `start_date`       DATE,
  `planned_end_date` DATE,
  `actual_end_date`  DATE,
  `budget_estimate`  DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
  `status`           ENUM('planned', 'active', 'on_hold', 'completed', 'cancelled')
    NOT NULL DEFAULT 'planned',
  `created_at`       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_projects_company_code` (`company_id`, `project_code`),
  KEY `idx_projects_company_id` (`company_id`),
  KEY `idx_projects_department_id` (`department_id`),
  KEY `idx_projects_manager_id` (`manager_id`),
  KEY `idx_projects_status` (`status`),
  CONSTRAINT `fk_projects_company_id`
    FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_projects_department`
    FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `fk_projects_manager`
    FOREIGN KEY (`manager_id`) REFERENCES `employees` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_projects_budget`
    CHECK (`budget_estimate` >= 0),
  CONSTRAINT `chk_projects_dates`
    CHECK (
      `planned_end_date` IS NULL OR
      `start_date` IS NULL OR
      `planned_end_date` >= `start_date`
    )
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

CREATE TABLE IF NOT EXISTS `project_assignments` (
  `id`           INT NOT NULL AUTO_INCREMENT,
  `project_id`   INT NOT NULL,
  `employee_id`  INT NOT NULL,
  `project_role` VARCHAR(80) NOT NULL DEFAULT 'member',
  `assigned_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `removed_at`   DATETIME NULL,
  `is_active`    BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_project_employee` (`project_id`, `employee_id`),
  KEY `idx_assignments_employee_id` (`employee_id`),
  CONSTRAINT `fk_assignments_project`
    FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_assignments_employee`
    FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `project_milestones` (
  `id`               INT NOT NULL AUTO_INCREMENT,
  `project_id`       INT NOT NULL,
  `title`            VARCHAR(150) NOT NULL,
  `description`      TEXT,
  `due_date`         DATE,
  `status`           VARCHAR(30) NOT NULL DEFAULT 'pending',
  `progress_percent` SMALLINT NOT NULL DEFAULT 0,
  `created_at`       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_milestones_project_id` (`project_id`),
  CONSTRAINT `fk_milestones_project_id`
    FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `chk_milestones_status`
    CHECK (`status` IN ('pending', 'in_progress', 'completed', 'delayed')),
  CONSTRAINT `chk_milestones_progress`
    CHECK (`progress_percent` BETWEEN 0 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tasks` (
  `id`           INT NOT NULL AUTO_INCREMENT,
  `project_id`   INT NOT NULL,
  `milestone_id` INT,
  `assigned_to`  INT,
  `title`        VARCHAR(150) NOT NULL,
  `description`  TEXT,
  `priority`     VARCHAR(20) NOT NULL DEFAULT 'medium',
  `status`       VARCHAR(30) NOT NULL DEFAULT 'todo',
  `due_date`     DATE,
  `created_at`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_tasks_project_id` (`project_id`),
  KEY `idx_tasks_assigned_to` (`assigned_to`),
  CONSTRAINT `fk_tasks_project_id`
    FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_tasks_milestone_id`
    FOREIGN KEY (`milestone_id`) REFERENCES `project_milestones` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `fk_tasks_assigned_to`
    FOREIGN KEY (`assigned_to`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_tasks_priority`
    CHECK (`priority` IN ('low', 'medium', 'high', 'critical')),
  CONSTRAINT `chk_tasks_status`
    CHECK (`status` IN ('todo', 'in_progress', 'review', 'done'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Resource & Inventory Management (Suppliers, Materials, Equipment)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `suppliers` (
  `id`             INT NOT NULL AUTO_INCREMENT,
  `company_id`     INT NOT NULL,
  `name`           VARCHAR(150) NOT NULL,
  `contact_person` VARCHAR(120),
  `email`          VARCHAR(150),
  `phone`          VARCHAR(30),
  `address`        TEXT,
  `created_at`     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_suppliers_company_id` (`company_id`),
  CONSTRAINT `fk_suppliers_company_id`
    FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `materials` (
  `id`                INT NOT NULL AUTO_INCREMENT,
  `company_id`        INT NOT NULL,
  `sku`               VARCHAR(50) NOT NULL,
  `name`              VARCHAR(150) NOT NULL,
  `category`          VARCHAR(80) NOT NULL,
  `unit`              VARCHAR(30) NOT NULL,
  `quantity_in_stock` DECIMAL(12, 2) NOT NULL DEFAULT 0,
  `reorder_level`     DECIMAL(12, 2) NOT NULL DEFAULT 0,
  `unit_cost`         DECIMAL(12, 2) NOT NULL DEFAULT 0,
  `supplier_id`       INT,
  `created_at`        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_materials_company_sku` (`company_id`, `sku`),
  KEY `idx_materials_company_id` (`company_id`),
  KEY `idx_materials_supplier_id` (`supplier_id`),
  CONSTRAINT `fk_materials_company_id`
    FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_materials_supplier_id`
    FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_materials_quantity_in_stock` CHECK (`quantity_in_stock` >= 0),
  CONSTRAINT `chk_materials_reorder_level` CHECK (`reorder_level` >= 0),
  CONSTRAINT `chk_materials_unit_cost` CHECK (`unit_cost` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `project_materials` (
  `id`                 INT NOT NULL AUTO_INCREMENT,
  `project_id`         INT NOT NULL,
  `material_id`        INT NOT NULL,
  `allocated_by`       INT,
  `quantity_allocated` DECIMAL(12, 2) NOT NULL,
  `allocated_at`       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_project_materials_project_id` (`project_id`),
  KEY `idx_project_materials_material_id` (`material_id`),
  CONSTRAINT `fk_project_materials_project_id`
    FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_project_materials_material_id`
    FOREIGN KEY (`material_id`) REFERENCES `materials` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_project_materials_allocated_by`
    FOREIGN KEY (`allocated_by`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_project_materials_quantity` CHECK (`quantity_allocated` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `equipment` (
  `id`                  INT NOT NULL AUTO_INCREMENT,
  `asset_tag`           VARCHAR(50) NOT NULL,
  `name`                VARCHAR(150) NOT NULL,
  `category`            VARCHAR(80) NOT NULL,
  `status`              VARCHAR(30) NOT NULL DEFAULT 'available',
  `assigned_project_id` INT,
  `purchase_date`       DATE,
  `created_at`          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_equipment_asset_tag` (`asset_tag`),
  KEY `idx_equipment_assigned_project_id` (`assigned_project_id`),
  CONSTRAINT `fk_equipment_assigned_project_id`
    FOREIGN KEY (`assigned_project_id`) REFERENCES `projects` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_equipment_status`
    CHECK (`status` IN ('available', 'in_use', 'maintenance', 'retired'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `material_requests` (
  `id`             INT NOT NULL AUTO_INCREMENT,
  `company_id`     INT NOT NULL,
  `project_id`     INT NOT NULL,
  `requested_by`   INT NOT NULL,
  `status`         VARCHAR(20) NOT NULL DEFAULT 'pending',
  `needed_by`      DATE NULL,
  `notes`          TEXT NULL,
  `reviewed_by`    INT NULL,
  `review_comment` TEXT NULL,
  `reviewed_at`    DATETIME NULL,
  `created_at`     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_material_requests_company_id` (`company_id`),
  KEY `idx_material_requests_project_id` (`project_id`),
  KEY `idx_material_requests_status` (`status`),
  CONSTRAINT `fk_material_requests_company_id`
    FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_material_requests_project_id`
    FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_material_requests_requested_by`
    FOREIGN KEY (`requested_by`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_material_requests_reviewed_by`
    FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_material_requests_status`
    CHECK (`status` IN ('pending', 'approved', 'rejected'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `material_request_items` (
  `id`                 INT NOT NULL AUTO_INCREMENT,
  `request_id`         INT NOT NULL,
  `material_id`        INT NOT NULL,
  `quantity_requested` DECIMAL(12, 2) NOT NULL,
  `quantity_approved`  DECIMAL(12, 2) NULL,
  `notes`              TEXT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_mri_request_id` (`request_id`),
  KEY `idx_mri_material_id` (`material_id`),
  CONSTRAINT `fk_mri_request_id`
    FOREIGN KEY (`request_id`) REFERENCES `material_requests` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_mri_material_id`
    FOREIGN KEY (`material_id`) REFERENCES `materials` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `chk_mri_quantity_requested` CHECK (`quantity_requested` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `material_request_logs` (
  `id`          INT NOT NULL AUTO_INCREMENT,
  `company_id`  INT NOT NULL,
  `request_id`  INT NOT NULL,
  `action`      VARCHAR(30) NOT NULL,
  `from_status` VARCHAR(20) NULL,
  `to_status`   VARCHAR(20) NOT NULL,
  `actor_id`    INT NULL,
  `comment`     TEXT NULL,
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_mrl_company_id` (`company_id`),
  KEY `idx_mrl_request_id` (`request_id`),
  CONSTRAINT `fk_mrl_company_id`
    FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_mrl_request_id`
    FOREIGN KEY (`request_id`) REFERENCES `material_requests` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_mrl_actor_id`
    FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_mrl_action`
    CHECK (`action` IN ('submitted', 'approved', 'rejected'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `stock_movements` (
  `id`                 INT NOT NULL AUTO_INCREMENT,
  `company_id`         INT NOT NULL,
  `material_id`        INT NOT NULL,
  `project_id`         INT NULL,
  `from_project_id`    INT NULL,
  `to_project_id`      INT NULL,
  `movement_type`      VARCHAR(20) NOT NULL,
  `quantity`           DECIMAL(12, 2) NOT NULL,
  `resulting_quantity` DECIMAL(12, 2) NULL,
  `reference`          VARCHAR(120) NULL,
  `notes`              TEXT NULL,
  `performed_by`       INT NULL,
  `occurred_at`        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_stock_movements_company_id` (`company_id`),
  KEY `idx_stock_movements_material_id` (`material_id`),
  KEY `idx_stock_movements_project_id` (`project_id`),
  KEY `idx_stock_movements_from_project_id` (`from_project_id`),
  KEY `idx_stock_movements_to_project_id` (`to_project_id`),
  CONSTRAINT `fk_stock_movements_company_id`
    FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_stock_movements_material_id`
    FOREIGN KEY (`material_id`) REFERENCES `materials` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_stock_movements_project_id`
    FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `fk_stock_movements_from_project_id`
    FOREIGN KEY (`from_project_id`) REFERENCES `projects` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `fk_stock_movements_to_project_id`
    FOREIGN KEY (`to_project_id`) REFERENCES `projects` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `fk_stock_movements_performed_by`
    FOREIGN KEY (`performed_by`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_stock_movements_type`
    CHECK (`movement_type` IN ('in', 'out', 'transfer', 'adjustment')),
  CONSTRAINT `chk_stock_movements_quantity` CHECK (`quantity` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `purchase_orders` (
  `id`           INT NOT NULL AUTO_INCREMENT,
  `company_id`   INT NOT NULL,
  `request_id`   INT NULL,
  `supplier_id`  INT NOT NULL,
  `created_by`   INT NULL,
  `order_date`   DATE NOT NULL DEFAULT (CURRENT_DATE),
  `status`       VARCHAR(20) NOT NULL DEFAULT 'created',
  `total_amount` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
  `notes`        TEXT NULL,
  `created_at`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_po_company_id` (`company_id`),
  KEY `idx_po_request_id` (`request_id`),
  KEY `idx_po_supplier_id` (`supplier_id`),
  CONSTRAINT `fk_po_company_id`
    FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_po_request_id`
    FOREIGN KEY (`request_id`) REFERENCES `material_requests` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `fk_po_supplier_id`
    FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_po_created_by`
    FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_po_status`
    CHECK (`status` IN ('created', 'confirmed', 'delivered', 'cancelled'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `po_items` (
  `id`                INT NOT NULL AUTO_INCREMENT,
  `purchase_order_id` INT NOT NULL,
  `material_id`       INT NOT NULL,
  `quantity`          DECIMAL(12, 2) NOT NULL,
  `unit_price`        DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  PRIMARY KEY (`id`),
  KEY `idx_po_items_po_id` (`purchase_order_id`),
  KEY `idx_po_items_material_id` (`material_id`),
  CONSTRAINT `fk_po_items_po_id`
    FOREIGN KEY (`purchase_order_id`) REFERENCES `purchase_orders` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_po_items_material_id`
    FOREIGN KEY (`material_id`) REFERENCES `materials` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `chk_po_items_quantity` CHECK (`quantity` > 0),
  CONSTRAINT `chk_po_items_unit_price` CHECK (`unit_price` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Workforce Attendance
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `attendance` (
  `id`           INT NOT NULL AUTO_INCREMENT,
  `user_id`      INT NOT NULL,
  `project_id`   INT NOT NULL,
  `work_date`    DATE NOT NULL,
  `status`       VARCHAR(20) NOT NULL DEFAULT 'present',
  `hours_worked` DECIMAL(4, 2) NOT NULL DEFAULT 0,
  `notes`        TEXT,
  `created_at`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_attendance_user_project_date` (`user_id`, `project_id`, `work_date`),
  KEY `idx_attendance_user_date` (`user_id`, `work_date`),
  CONSTRAINT `fk_attendance_user_id`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_attendance_project_id`
    FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `chk_attendance_status`
    CHECK (`status` IN ('present', 'absent', 'late', 'leave')),
  CONSTRAINT `chk_attendance_hours_worked`
    CHECK (`hours_worked` >= 0 AND `hours_worked` <= 24)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Finance (Expenses & Invoices)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `expenses` (
  `id`           INT NOT NULL AUTO_INCREMENT,
  `company_id`   INT NOT NULL,
  `project_id`   INT NOT NULL,
  `recorded_by`  INT,
  `category`     VARCHAR(80) NOT NULL,
  `description`  TEXT NOT NULL,
  `amount`       DECIMAL(14, 2) NOT NULL,
  `expense_date` DATE NOT NULL DEFAULT (CURRENT_DATE),
  `status`       VARCHAR(30) NOT NULL DEFAULT 'pending',
  `created_at`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_expenses_company_id` (`company_id`),
  KEY `idx_expenses_project_id` (`project_id`),
  CONSTRAINT `fk_expenses_company_id`
    FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_expenses_project_id`
    FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_expenses_recorded_by`
    FOREIGN KEY (`recorded_by`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_expenses_amount` CHECK (`amount` > 0),
  CONSTRAINT `chk_expenses_status`
    CHECK (`status` IN ('pending', 'approved', 'rejected', 'paid'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `invoices` (
  `id`             INT NOT NULL AUTO_INCREMENT,
  `company_id`     INT NOT NULL,
  `invoice_number` VARCHAR(50) NOT NULL,
  `project_id`     INT NOT NULL,
  `created_by`     INT,
  `amount`         DECIMAL(14, 2) NOT NULL,
  `issue_date`     DATE NOT NULL DEFAULT (CURRENT_DATE),
  `due_date`       DATE NOT NULL,
  `status`         VARCHAR(30) NOT NULL DEFAULT 'draft',
  `created_at`     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_invoices_company_number` (`company_id`, `invoice_number`),
  KEY `idx_invoices_company_id` (`company_id`),
  KEY `idx_invoices_project_id` (`project_id`),
  CONSTRAINT `fk_invoices_company_id`
    FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_invoices_project_id`
    FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_invoices_created_by`
    FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_invoices_amount` CHECK (`amount` > 0),
  CONSTRAINT `chk_invoices_status`
    CHECK (`status` IN ('draft', 'issued', 'paid', 'overdue', 'cancelled')),
  CONSTRAINT `chk_invoices_dates` CHECK (`due_date` >= `issue_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Baseline Core Roles (Idempotent)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `roles` (`name`, `description`) VALUES
  ('administrator', 'System administrator with full access to users, roles, and system configuration'),
  ('project_manager', 'Manages assigned projects, milestones, tasks, budgets, and request approvals'),
  ('department_manager', 'Reviews and approves department material requests and views department operations'),
  ('procurement_officer', 'Manages suppliers, purchase orders, and tracks approved material requests'),
  ('storekeeper', 'Manages materials, stock in/out/transfer movements, and low-stock alerts'),
  ('finance_officer', 'Manages expenses, invoices, payments, and financial summaries'),
  ('engineer', 'Site or project engineer managing technical tasks, material requests, and documents'),
  ('worker', 'Field worker / employee with access to own tasks, attendance, and basic requests');
