-- ============================================================================
-- Wamma Construction Integrated Management System (IMS)
-- Initial MySQL Database Schema (MySQL 8.0+)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Roles & Users (Workforce & Access Control Foundation)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `roles` (
  `id`          INT NOT NULL AUTO_INCREMENT,
  `name`        VARCHAR(50) NOT NULL,
  `description` TEXT,
  `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_roles_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `id`            INT NOT NULL AUTO_INCREMENT,
  `role_id`       INT NOT NULL,
  `full_name`     VARCHAR(120) NOT NULL,
  `email`         VARCHAR(150) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `phone`         VARCHAR(30),
  `is_active`     TINYINT(1) NOT NULL DEFAULT 1,
  `created_at`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_role_id` (`role_id`),
  CONSTRAINT `fk_users_role_id`
    FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Project Management (Projects, Milestones, Tasks)
-- ----------------------------------------------------------------------------

-- ----------------------------------------------------------------------------
-- 2. Departments & Employees
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `departments` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `description` TEXT,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_departments_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `employees` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `department_id` INT NULL,
  `employee_code` VARCHAR(50) NOT NULL,
  `full_name` VARCHAR(180) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `position` VARCHAR(100) NOT NULL,
  `phone` VARCHAR(40),
  `hire_date` DATE NOT NULL,
  `status` ENUM('active', 'on_leave', 'inactive') NOT NULL DEFAULT 'active',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_employees_code` (`employee_code`),
  UNIQUE KEY `uq_employees_email` (`email`),
  KEY `idx_employees_department_id` (`department_id`),
  CONSTRAINT `fk_employees_department`
    FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE IF NOT EXISTS `projects` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `department_id` INT NULL,
  `project_code` VARCHAR(50) NOT NULL,
  `name` VARCHAR(180) NOT NULL,
  `client_name` VARCHAR(160) NULL,
  `description` TEXT,
  `site_location` VARCHAR(255),
  `manager_id` INT NULL,
  `start_date` DATE,
  `planned_end_date` DATE,
  `actual_end_date` DATE,
  `budget_estimate` DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
  `status` ENUM('planned', 'active', 'on_hold', 'completed', 'cancelled')
    NOT NULL DEFAULT 'planned',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_projects_code` (`project_code`),
  KEY `idx_projects_department_id` (`department_id`),
  KEY `idx_projects_manager_id` (`manager_id`),
  KEY `idx_projects_status` (`status`),
  CONSTRAINT `fk_projects_department`
    FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`)
    ON DELETE SET NULL,
  CONSTRAINT `fk_projects_manager`
    FOREIGN KEY (`manager_id`) REFERENCES `employees` (`id`)
    ON DELETE SET NULL,
  CONSTRAINT `chk_projects_budget`
    CHECK (`budget_estimate` >= 0),
  CONSTRAINT `chk_projects_dates`
    CHECK (
      `planned_end_date` IS NULL OR
      `start_date` IS NULL OR
      `planned_end_date` >= `start_date`
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `project_assignments` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `project_id` INT NOT NULL,
  `employee_id` INT NOT NULL,
  `project_role` VARCHAR(80) NOT NULL DEFAULT 'member',
  `assigned_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `removed_at` DATETIME NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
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
  `name`           VARCHAR(150) NOT NULL,
  `contact_person` VARCHAR(120),
  `email`          VARCHAR(150),
  `phone`          VARCHAR(30),
  `address`        TEXT,
  `created_at`     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `materials` (
  `id`                INT NOT NULL AUTO_INCREMENT,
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
  UNIQUE KEY `uq_materials_sku` (`sku`),
  KEY `idx_materials_supplier_id` (`supplier_id`),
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
  KEY `idx_expenses_project_id` (`project_id`),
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
  UNIQUE KEY `uq_invoices_invoice_number` (`invoice_number`),
  KEY `idx_invoices_project_id` (`project_id`),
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
