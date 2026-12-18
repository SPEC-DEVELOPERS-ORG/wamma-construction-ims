# Wamma Construction IMS — Database Setup

This directory contains the MySQL database schema, migrations, and setup instructions for the Wamma Construction Integrated Management System.

## Overview

The unified schema (`schema.sql`) defines 19 tables across the platform's domains:

- **Organization & Access Control**: `roles`, `departments`, `employees`, `users`, `system_admins`, `companies`, `company_memberships`, `invitations`
- **Project Management**: `projects`, `project_assignments`, `project_milestones`, `tasks`
- **Resource & Inventory**: `suppliers`, `materials`, `project_materials`, `equipment`
- **Workforce**: `attendance`
- **Finance**: `expenses`, `invoices`

All tables use the InnoDB engine with the `utf8mb4` character set and the case-insensitive `utf8mb4_unicode_ci` collation (so `LIKE` comparisons are case-insensitive). `updated_at` columns are maintained automatically through `ON UPDATE CURRENT_TIMESTAMP`, so no database triggers are required.

## Key Relationships

| Child Table | Foreign Key | Referenced Table | On Delete |
| --- | --- | --- | --- |
| `employees` | `department_id` | `departments(id)` | `SET NULL` |
| `users` | `role_id` | `roles(id)` | `RESTRICT` |
| `users` | `employee_id` | `employees(id)` | `SET NULL` |
| `system_admins` | `user_id` | `users(id)` | `CASCADE` |
| `companies` | `created_by` | `users(id)` | `SET NULL` |
| `company_memberships` | `user_id` | `users(id)` | `CASCADE` |
| `company_memberships` | `company_id` | `companies(id)` | `CASCADE` |
| `company_memberships` | `role_id` | `roles(id)` | `RESTRICT` |
| `company_memberships` | `project_id` | `projects(id)` | `SET NULL` |
| `invitations` | `company_id` | `companies(id)` | `CASCADE` |
| `invitations` | `role_id` | `roles(id)` | `RESTRICT` |
| `invitations` | `invited_by` | `users(id)` | `SET NULL` |
| `projects` | `department_id` | `departments(id)` | `SET NULL` |
| `projects` | `manager_id` | `employees(id)` | `SET NULL` |
| `project_assignments` | `project_id` | `projects(id)` | `CASCADE` |
| `project_assignments` | `employee_id` | `employees(id)` | `CASCADE` |
| `project_milestones` | `project_id` | `projects(id)` | `CASCADE` |
| `tasks` | `project_id` | `projects(id)` | `CASCADE` |
| `tasks` | `milestone_id` | `project_milestones(id)` | `SET NULL` |
| `tasks` | `assigned_to` | `users(id)` | `SET NULL` |
| `materials` | `supplier_id` | `suppliers(id)` | `SET NULL` |
| `project_materials` | `project_id` | `projects(id)` | `CASCADE` |
| `project_materials` | `material_id` | `materials(id)` | `RESTRICT` |
| `project_materials` | `allocated_by` | `users(id)` | `SET NULL` |
| `equipment` | `assigned_project_id` | `projects(id)` | `SET NULL` |
| `attendance` | `user_id` | `users(id)` | `CASCADE` |
| `attendance` | `project_id` | `projects(id)` | `CASCADE` |
| `expenses` | `project_id` | `projects(id)` | `CASCADE` |
| `expenses` | `recorded_by` | `users(id)` | `SET NULL` |
| `invoices` | `project_id` | `projects(id)` | `CASCADE` |
| `invoices` | `created_by` | `users(id)` | `SET NULL` |

## Setup Instructions

### 1. Create the MySQL Database

Using the `mysql` CLI:

```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS wamma_construction_ims CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

### 2. Apply the Schema (or Migrate Existing DB)

From the `backend/` directory:

```bash
# Fresh setup (also seeds core roles)
mysql -u root -p wamma_construction_ims < database/schema.sql

# Or upgrade an existing database idempotently
npm run db:migrate
```

### 3. Seed Roles, First Admin & Demo Users

From the `backend/` directory:

```bash
npm run db:seed
```

In development, this idempotently creates the 4 core roles (`administrator`, `project_manager`, `engineer`, `worker`), the initial system administrator (`admin@wamma.com` + `system_admins`), an approved workspace (`WAMMA-HQ`), and demo accounts (`pm@wamma.com`, `engineer@wamma.com`, `worker@wamma.com`).

### 4. Verify Tables

```bash
mysql -u root -p wamma_construction_ims -e "SHOW TABLES;"
```

### 5. Inspect a Table

```bash
mysql -u root -p wamma_construction_ims -e "DESCRIBE users;"
```
