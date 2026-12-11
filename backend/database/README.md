# Wamma Construction IMS — Database Setup

This directory contains the MySQL database schema and setup instructions for the Wamma Construction Integrated Management System.

## Overview

The initial schema (`schema.sql`) defines 12 core tables across the platform's main domains:

- **Users & Access Control**: `roles`, `users`
- **Project Management**: `projects`, `project_milestones`, `tasks`
- **Resource & Inventory**: `suppliers`, `materials`, `project_materials`, `equipment`
- **Workforce**: `attendance`
- **Finance**: `expenses`, `invoices`

All tables use the InnoDB engine with the `utf8mb4` character set and the case-insensitive `utf8mb4_unicode_ci` collation (so `LIKE` comparisons are case-insensitive). `updated_at` columns are maintained automatically through `ON UPDATE CURRENT_TIMESTAMP`, so no database triggers are required.

## Key Relationships

| Child Table | Foreign Key | Referenced Table | On Delete |
| --- | --- | --- | --- |
| `users` | `role_id` | `roles(id)` | `RESTRICT` |
| `projects` | `manager_id` | `users(id)` | `SET NULL` |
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

### 2. Apply the Schema

From the `backend/` directory:

```bash
mysql -u root -p wamma_construction_ims < database/schema.sql
```

### 3. Verify Tables

```bash
mysql -u root -p wamma_construction_ims -e "SHOW TABLES;"
```

### 4. Inspect a Table

```bash
mysql -u root -p wamma_construction_ims -e "DESCRIBE users;"
```
