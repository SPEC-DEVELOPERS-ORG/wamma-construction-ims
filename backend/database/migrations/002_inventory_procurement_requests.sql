-- Migration 002: Material Requests, Stock Movements, Purchase Orders,
-- and Multi-Company Scoping for Suppliers, Materials, Expenses, and Invoices.
-- Note: For existing MySQL 8 databases, prefer running `npm run db:migrate`
-- (src/scripts/migrate.js) which checks INFORMATION_SCHEMA idempotently.
-- Fresh databases should import `backend/database/schema.sql` and then apply
-- this migration for the new tables.

-- ----------------------------------------------------------------------------
-- Multi-Company Scoping for Existing Core Inventory & Finance Tables
-- ----------------------------------------------------------------------------
ALTER TABLE `suppliers`
  ADD COLUMN `company_id` INT NULL AFTER `id`,
  ADD KEY `idx_suppliers_company_id` (`company_id`);

UPDATE `suppliers`
SET `company_id` = (SELECT `id` FROM `companies` ORDER BY `id` ASC LIMIT 1)
WHERE `company_id` IS NULL;

ALTER TABLE `suppliers`
  MODIFY COLUMN `company_id` INT NOT NULL,
  ADD CONSTRAINT `fk_suppliers_company_id`
    FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE `materials`
  ADD COLUMN `company_id` INT NULL AFTER `id`,
  ADD KEY `idx_materials_company_id` (`company_id`);

UPDATE `materials`
SET `company_id` = (SELECT `id` FROM `companies` ORDER BY `id` ASC LIMIT 1)
WHERE `company_id` IS NULL;

ALTER TABLE `materials`
  MODIFY COLUMN `company_id` INT NOT NULL,
  DROP INDEX `uq_materials_sku`,
  ADD UNIQUE KEY `uq_materials_company_sku` (`company_id`, `sku`),
  ADD CONSTRAINT `fk_materials_company_id`
    FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE `expenses`
  ADD COLUMN `company_id` INT NULL AFTER `id`,
  ADD KEY `idx_expenses_company_id` (`company_id`);

UPDATE `expenses`
SET `company_id` = (SELECT `id` FROM `companies` ORDER BY `id` ASC LIMIT 1)
WHERE `company_id` IS NULL;

ALTER TABLE `expenses`
  MODIFY COLUMN `company_id` INT NOT NULL,
  ADD CONSTRAINT `fk_expenses_company_id`
    FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE `invoices`
  ADD COLUMN `company_id` INT NULL AFTER `id`,
  ADD KEY `idx_invoices_company_id` (`company_id`);

UPDATE `invoices`
SET `company_id` = (SELECT `id` FROM `companies` ORDER BY `id` ASC LIMIT 1)
WHERE `company_id` IS NULL;

ALTER TABLE `invoices`
  MODIFY COLUMN `company_id` INT NOT NULL,
  DROP INDEX `uq_invoices_invoice_number`,
  ADD UNIQUE KEY `uq_invoices_company_number` (`company_id`, `invoice_number`),
  ADD CONSTRAINT `fk_invoices_company_id`
    FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE;

-- ----------------------------------------------------------------------------
-- New Inventory, Request & Procurement Tables
-- ----------------------------------------------------------------------------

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

CREATE TABLE IF NOT EXISTS `stock_movements` (
  `id`            INT NOT NULL AUTO_INCREMENT,
  `company_id`    INT NOT NULL,
  `material_id`   INT NOT NULL,
  `project_id`    INT NULL,
  `movement_type` VARCHAR(20) NOT NULL,
  `quantity`      DECIMAL(12, 2) NOT NULL,
  `reference`     VARCHAR(120) NULL,
  `notes`         TEXT NULL,
  `performed_by`  INT NULL,
  `occurred_at`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_stock_movements_company_id` (`company_id`),
  KEY `idx_stock_movements_material_id` (`material_id`),
  KEY `idx_stock_movements_project_id` (`project_id`),
  CONSTRAINT `fk_stock_movements_company_id`
    FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_stock_movements_material_id`
    FOREIGN KEY (`material_id`) REFERENCES `materials` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_stock_movements_project_id`
    FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `fk_stock_movements_performed_by`
    FOREIGN KEY (`performed_by`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_stock_movements_type`
    CHECK (`movement_type` IN ('in', 'out', 'adjustment')),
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
