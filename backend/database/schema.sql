-- ============================================================================
-- Wamma Construction Integrated Management System (IMS)
-- Initial PostgreSQL Database Schema
-- ============================================================================

-- Automatically update updated_at timestamps on row modification
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ----------------------------------------------------------------------------
-- 1. Roles & Users (Workforce & Access Control Foundation)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(50) NOT NULL UNIQUE,
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  role_id       INTEGER NOT NULL REFERENCES roles(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  full_name     VARCHAR(120) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone         VARCHAR(30),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. Project Management (Projects, Milestones, Tasks)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS projects (
  id          SERIAL PRIMARY KEY,
  code        VARCHAR(30) NOT NULL UNIQUE,
  name        VARCHAR(150) NOT NULL,
  client_name VARCHAR(150) NOT NULL,
  location    VARCHAR(200),
  description TEXT,
  status      VARCHAR(30) NOT NULL DEFAULT 'planned'
              CHECK (status IN ('planned', 'in_progress', 'on_hold', 'completed', 'cancelled')),
  budget      NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (budget >= 0),
  start_date  DATE,
  end_date    DATE,
  manager_id  INTEGER REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_projects_dates CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS project_milestones (
  id               SERIAL PRIMARY KEY,
  project_id       INTEGER NOT NULL REFERENCES projects(id) ON UPDATE CASCADE ON DELETE CASCADE,
  title            VARCHAR(150) NOT NULL,
  description      TEXT,
  due_date         DATE,
  status           VARCHAR(30) NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'in_progress', 'completed', 'delayed')),
  progress_percent SMALLINT NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tasks (
  id           SERIAL PRIMARY KEY,
  project_id   INTEGER NOT NULL REFERENCES projects(id) ON UPDATE CASCADE ON DELETE CASCADE,
  milestone_id INTEGER REFERENCES project_milestones(id) ON UPDATE CASCADE ON DELETE SET NULL,
  assigned_to  INTEGER REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
  title        VARCHAR(150) NOT NULL,
  description  TEXT,
  priority     VARCHAR(20) NOT NULL DEFAULT 'medium'
               CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  status       VARCHAR(30) NOT NULL DEFAULT 'todo'
               CHECK (status IN ('todo', 'in_progress', 'review', 'done')),
  due_date     DATE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. Resource & Inventory Management (Suppliers, Materials, Equipment)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS suppliers (
  id             SERIAL PRIMARY KEY,
  name           VARCHAR(150) NOT NULL,
  contact_person VARCHAR(120),
  email          VARCHAR(150),
  phone          VARCHAR(30),
  address        TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS materials (
  id                SERIAL PRIMARY KEY,
  sku               VARCHAR(50) NOT NULL UNIQUE,
  name              VARCHAR(150) NOT NULL,
  category          VARCHAR(80) NOT NULL,
  unit              VARCHAR(30) NOT NULL,
  quantity_in_stock NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (quantity_in_stock >= 0),
  reorder_level     NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (reorder_level >= 0),
  unit_cost         NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  supplier_id       INTEGER REFERENCES suppliers(id) ON UPDATE CASCADE ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS project_materials (
  id                 SERIAL PRIMARY KEY,
  project_id         INTEGER NOT NULL REFERENCES projects(id) ON UPDATE CASCADE ON DELETE CASCADE,
  material_id        INTEGER NOT NULL REFERENCES materials(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  allocated_by       INTEGER REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
  quantity_allocated NUMERIC(12, 2) NOT NULL CHECK (quantity_allocated > 0),
  allocated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS equipment (
  id                  SERIAL PRIMARY KEY,
  asset_tag           VARCHAR(50) NOT NULL UNIQUE,
  name                VARCHAR(150) NOT NULL,
  category            VARCHAR(80) NOT NULL,
  status              VARCHAR(30) NOT NULL DEFAULT 'available'
                      CHECK (status IN ('available', 'in_use', 'maintenance', 'retired')),
  assigned_project_id INTEGER REFERENCES projects(id) ON UPDATE CASCADE ON DELETE SET NULL,
  purchase_date       DATE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 4. Workforce Attendance
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS attendance (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE,
  project_id   INTEGER NOT NULL REFERENCES projects(id) ON UPDATE CASCADE ON DELETE CASCADE,
  work_date    DATE NOT NULL,
  status       VARCHAR(20) NOT NULL DEFAULT 'present'
               CHECK (status IN ('present', 'absent', 'late', 'leave')),
  hours_worked NUMERIC(4, 2) NOT NULL DEFAULT 0 CHECK (hours_worked >= 0 AND hours_worked <= 24),
  notes        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_attendance_user_project_date UNIQUE (user_id, project_id, work_date)
);

-- ----------------------------------------------------------------------------
-- 5. Finance (Expenses & Invoices)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS expenses (
  id           SERIAL PRIMARY KEY,
  project_id   INTEGER NOT NULL REFERENCES projects(id) ON UPDATE CASCADE ON DELETE CASCADE,
  recorded_by  INTEGER REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
  category     VARCHAR(80) NOT NULL,
  description  TEXT NOT NULL,
  amount       NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status       VARCHAR(30) NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending', 'approved', 'rejected', 'paid')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS invoices (
  id             SERIAL PRIMARY KEY,
  invoice_number VARCHAR(50) NOT NULL UNIQUE,
  project_id     INTEGER NOT NULL REFERENCES projects(id) ON UPDATE CASCADE ON DELETE CASCADE,
  created_by     INTEGER REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
  amount         NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  issue_date     DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date       DATE NOT NULL,
  status         VARCHAR(30) NOT NULL DEFAULT 'draft'
                 CHECK (status IN ('draft', 'issued', 'paid', 'overdue', 'cancelled')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_invoices_dates CHECK (due_date >= issue_date)
);

-- ----------------------------------------------------------------------------
-- Indexes for Foreign Keys & Frequent Lookups
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_users_role_id ON users(role_id);
CREATE INDEX IF NOT EXISTS idx_projects_manager_id ON projects(manager_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
CREATE INDEX IF NOT EXISTS idx_milestones_project_id ON project_milestones(project_id);
CREATE INDEX IF NOT EXISTS idx_tasks_project_id ON tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON tasks(assigned_to);
CREATE INDEX IF NOT EXISTS idx_materials_supplier_id ON materials(supplier_id);
CREATE INDEX IF NOT EXISTS idx_project_materials_project_id ON project_materials(project_id);
CREATE INDEX IF NOT EXISTS idx_project_materials_material_id ON project_materials(material_id);
CREATE INDEX IF NOT EXISTS idx_equipment_assigned_project_id ON equipment(assigned_project_id);
CREATE INDEX IF NOT EXISTS idx_attendance_user_date ON attendance(user_id, work_date);
CREATE INDEX IF NOT EXISTS idx_expenses_project_id ON expenses(project_id);
CREATE INDEX IF NOT EXISTS idx_invoices_project_id ON invoices(project_id);

-- ----------------------------------------------------------------------------
-- Updated-at Triggers
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_projects_updated_at ON projects;
CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_project_milestones_updated_at ON project_milestones;
CREATE TRIGGER trg_project_milestones_updated_at
  BEFORE UPDATE ON project_milestones
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_tasks_updated_at ON tasks;
CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_materials_updated_at ON materials;
CREATE TRIGGER trg_materials_updated_at
  BEFORE UPDATE ON materials
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_equipment_updated_at ON equipment;
CREATE TRIGGER trg_equipment_updated_at
  BEFORE UPDATE ON equipment
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_expenses_updated_at ON expenses;
CREATE TRIGGER trg_expenses_updated_at
  BEFORE UPDATE ON expenses
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_invoices_updated_at ON invoices;
CREATE TRIGGER trg_invoices_updated_at
  BEFORE UPDATE ON invoices
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
