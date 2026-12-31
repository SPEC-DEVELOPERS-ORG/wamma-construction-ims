import test from "node:test";
import assert from "node:assert/strict";

import app from "../src/app.js";
import { ROLES } from "../src/constants/roles.js";
import { generateAccessToken } from "../src/services/authService.js";
import {
  buildPaginationMeta,
  parsePaginationQuery,
} from "../src/utils/pagination.js";
import {
  isValidDateString,
  parseNumberInRange,
  parseOptionalBooleanQuery,
  parsePositiveInt,
  parseSearchQuery,
} from "../src/utils/validation.js";
import { resolveEmployeeForUser } from "../src/utils/accessControl.js";
import { createDepartmentService } from "../src/services/departmentService.js";
import { createEmployeeService } from "../src/services/employeeService.js";
import { createProjectService } from "../src/services/projectService.js";
import { createMilestoneService } from "../src/services/milestoneService.js";
import { createTaskService } from "../src/services/taskService.js";
import { createAttendanceService } from "../src/services/attendanceService.js";

process.env.JWT_SECRET = "test_secret_key_for_unit_tests_only";

const adminUser = { id: "1", role: ROLES.ADMINISTRATOR };
const pmUser = { id: "2", role: ROLES.PROJECT_MANAGER };
const otherPmUser = { id: "3", role: ROLES.PROJECT_MANAGER };
const workerUser = { id: "4", role: ROLES.WORKER };

const pmEmployee = { id: 20, email: "pm@wamma.com" };
const otherPmEmployee = { id: 30, email: "other.pm@wamma.com" };
const workerEmployee = { id: 40, email: "worker@wamma.com" };

const sharedUsers = {
  1: { id: 1, email: "admin@wamma.com" },
  2: { id: 2, email: "pm@wamma.com" },
  3: { id: 3, email: "other.pm@wamma.com" },
  4: { id: 4, email: "worker@wamma.com" },
};

const sharedEmployeesByEmail = {
  "pm@wamma.com": pmEmployee,
  "other.pm@wamma.com": otherPmEmployee,
  "worker@wamma.com": workerEmployee,
};

const mockUserModel = {
  findUserById: async (id) => sharedUsers[Number(id)] || null,
};

const mockEmployeeLookupModel = {
  findEmployeeByEmail: async (email) =>
    sharedEmployeesByEmail[String(email).toLowerCase()] || null,
  findEmployeeById: async (id) =>
    Object.values(sharedEmployeesByEmail).find((e) => e.id === Number(id)) || null,
};

// ---------------------------------------------------------------------------
// 1. Pagination & Validation Utilities
// ---------------------------------------------------------------------------
test("pagination & validation helpers parse valid queries and reject bad ones", () => {
  const pg = parsePaginationQuery(
    { page: "2", limit: "10", sortBy: "name", sortOrder: "asc" },
    { name: "name", created_at: "created_at" },
    "created_at",
    "desc",
  );
  assert.deepEqual(pg, {
    page: 2,
    limit: 10,
    offset: 10,
    sortColumn: "name",
    sortOrder: "ASC",
  });

  assert.deepEqual(buildPaginationMeta(25, 2, 10), {
    total: 25,
    page: 2,
    limit: 10,
    totalPages: 3,
    hasNextPage: true,
    hasPrevPage: true,
  });

  assert.throws(() => parsePaginationQuery({ page: "0" }), (e) => e.status === 400);
  assert.throws(() => parsePaginationQuery({ limit: "250" }), (e) => e.status === 400);
  assert.throws(
    () => parsePaginationQuery({ sortBy: "password_hash" }, { name: "name" }),
    (e) => e.status === 400,
  );
  assert.throws(() => parsePositiveInt("abc", "id"), (e) => e.status === 400);
  assert.equal(isValidDateString("2026-02-29"), false);
  assert.equal(isValidDateString("2026-12-17"), true);
});

// ---------------------------------------------------------------------------
// 2. Departments Service CRUD & Validation
// ---------------------------------------------------------------------------
test("departmentService handles CRUD, pagination, validation, and duplicate errors", async () => {
  let capturedListArgs = null;
  const service = createDepartmentService({
    departmentModel: {
      DEPARTMENT_SORT_FIELDS: { name: "name", created_at: "created_at" },
      findAllDepartments: async (args) => {
        capturedListArgs = args;
        return { items: [{ id: 1, name: "Civil" }], pagination: buildPaginationMeta(1, 1, 20) };
      },
      findDepartmentById: async (id) => (id === 1 ? { id: 1, name: "Civil" } : null),
      createDepartment: async ({ name }) => {
        if (name === "Duplicate") {
          const err = new Error("dup");
          err.code = "ER_DUP_ENTRY";
          throw err;
        }
        return { id: 2, name };
      },
      updateDepartment: async (id, updates) => ({ id, ...updates }),
      deleteDepartment: async (id) => id === 1,
    },
  });

  const list = await service.listDepartments({ search: " Civ ", page: "1", limit: "5" });
  assert.equal(list.items.length, 1);
  assert.equal(capturedListArgs.search, "Civ");
  assert.equal(capturedListArgs.limit, 5);

  await assert.rejects(() => service.addDepartment({ name: "  " }), (e) => e.status === 400);
  await assert.rejects(
    () => service.addDepartment({ name: "Duplicate" }),
    (e) => e.status === 409,
  );

  const created = await service.addDepartment({ name: "Electrical", description: "Power" });
  assert.equal(created.name, "Electrical");

  await assert.rejects(() => service.removeDepartment(999), (e) => e.status === 404);
});

// ---------------------------------------------------------------------------
// 3. Employees Service CRUD, Validation & Worker Own-Only Rule
// ---------------------------------------------------------------------------
test("employeeService validates fields and restricts workers to own employee record", async () => {
  let lastFilterEmail = null;
  const service = createEmployeeService({
    employeeModel: {
      EMPLOYEE_SORT_FIELDS: { created_at: "e.created_at" },
      findAllEmployees: async (args) => {
        lastFilterEmail = args.email;
        return { items: [workerEmployee], pagination: buildPaginationMeta(1, 1, 20) };
      },
      findEmployeeById: async (id) =>
        id === 40
          ? workerEmployee
          : id === 20
            ? pmEmployee
            : id === 41
              ? { id: 41, email: null }
              : null,
      createEmployee: async (data) => ({ id: 50, ...data }),
      updateEmployee: async (id, data) => ({ id, ...data }),
      deleteEmployee: async () => true,
    },
    departmentModel: {
      findDepartmentById: async (id) => (id === 1 ? { id: 1, name: "Engineering" } : null),
    },
    assignmentModel: {
      findAssignmentsByEmployee: async () => ({
        items: [],
        pagination: buildPaginationMeta(0, 1, 20),
      }),
    },
    userModel: mockUserModel,
  });

  await service.listEmployees({}, workerUser);
  assert.equal(lastFilterEmail, "worker@wamma.com");

  await assert.rejects(
    () => service.getEmployee(20, workerUser),
    (e) => e.status === 403,
  );
  await assert.rejects(
    () => service.getEmployee(41, workerUser),
    (e) => e.status === 403,
  );
  const ownEmp = await service.getEmployee(40, workerUser);
  assert.equal(ownEmp.id, 40);

  await assert.rejects(
    () =>
      service.addEmployee({
        employee_code: "EMP-1",
        full_name: "Test",
        email: "bad-email",
        position: "Worker",
        hire_date: "2026-12-01",
      }),
    (e) => e.status === 400,
  );

  const added = await service.addEmployee({
    employee_code: "EMP-50",
    full_name: "Dawit Abebe",
    email: "Dawit@Wamma.com",
    position: "Site Engineer",
    hire_date: "2026-12-01",
    department_id: 1,
  });
  assert.equal(added.email, "dawit@wamma.com");
});

// ---------------------------------------------------------------------------
// 4. Projects & Assignments Ownership (Admin / PM / Worker)
// ---------------------------------------------------------------------------
test("projectService enforces date validation and admin/PM/worker ownership rules", async () => {
  const sampleProject = {
    id: 10,
    project_code: "PRJ-10",
    name: "Addis Tower",
    manager_id: pmEmployee.id,
    start_date: "2026-01-01",
    planned_end_date: "2026-12-31",
  };

  const service = createProjectService({
    projectModel: {
      PROJECT_SORT_FIELDS: { created_at: "p.created_at" },
      findAllProjects: async () => ({
        items: [sampleProject],
        pagination: buildPaginationMeta(1, 1, 20),
      }),
      findProjectById: async (id) => (id === 10 ? sampleProject : null),
      createProject: async (data) => ({ id: 11, ...data }),
      updateProject: async (id, data) => ({ ...sampleProject, ...data }),
      deleteProject: async () => true,
    },
    departmentModel: { findDepartmentById: async () => ({ id: 1 }) },
    employeeModel: mockEmployeeLookupModel,
    assignmentModel: {
      findActiveAssignment: async (pid, eid) =>
        pid === 10 && eid === workerEmployee.id ? { id: 1 } : null,
      assignEmployeeToProject: async (data) => data,
      updateAssignmentRole: async (pid, eid, role) => ({
        project_id: pid,
        employee_id: eid,
        project_role: role,
      }),
      removeEmployeeFromProject: async () => true,
    },
    userModel: mockUserModel,
  });

  // Cross-field date check
  await assert.rejects(
    () =>
      service.addProject(
        {
          project_code: "PRJ-BAD",
          name: "Bad Dates",
          start_date: "2026-06-01",
          planned_end_date: "2026-05-01",
        },
        adminUser,
      ),
    (e) => e.status === 400,
  );

  // PM auto-sets manager_id to own employee; cannot create for another manager
  const pmCreated = await service.addProject(
    { project_code: "PRJ-PM", name: "PM Project" },
    pmUser,
  );
  assert.equal(pmCreated.manager_id, pmEmployee.id);

  await assert.rejects(
    () =>
      service.addProject(
        { project_code: "PRJ-PM2", name: "Other PM", manager_id: otherPmEmployee.id },
        pmUser,
      ),
    (e) => e.status === 403,
  );

  // Owning PM can edit & assign, non-owning PM gets 403
  const edited = await service.editProject(10, { status: "active" }, pmUser);
  assert.equal(edited.status, "active");

  // PM cannot clear manager_id to null, but passing same manager_id succeeds
  await assert.rejects(
    () => service.editProject(10, { manager_id: null }, pmUser),
    (e) => e.status === 403,
  );
  const sameManagerEdit = await service.editProject(
    10,
    { manager_id: pmEmployee.id, status: "active" },
    pmUser,
  );
  assert.equal(sameManagerEdit.manager_id, pmEmployee.id);

  await assert.rejects(
    () => service.editProject(10, { status: "active" }, otherPmUser),
    (e) => e.status === 403,
  );

  await assert.rejects(
    () =>
      service.assignEmployee(
        10,
        { employee_id: workerEmployee.id, project_role: "mason" },
        otherPmUser,
      ),
    (e) => e.status === 403,
  );

  const assigned = await service.assignEmployee(
    10,
    { employee_id: workerEmployee.id, project_role: "mason" },
    pmUser,
  );
  assert.equal(assigned.project_role, "mason");

  // Only admin can delete project
  await assert.rejects(
    () => service.removeProject(10, pmUser),
    (e) => e.status === 403,
  );
  await service.removeProject(10, adminUser);
});

// ---------------------------------------------------------------------------
// 5. Milestones CRUD & Ownership
// ---------------------------------------------------------------------------
test("milestoneService validates progress_percent and restricts mutations to admin/owning PM", async () => {
  const sampleProject = { id: 10, manager_id: pmEmployee.id };
  const sampleMilestone = {
    id: 5,
    project_id: 10,
    title: "Foundation",
    progress_percent: 50,
    status: "in_progress",
  };

  const service = createMilestoneService({
    milestoneModel: {
      MILESTONE_SORT_FIELDS: { due_date: "m.due_date" },
      findAllMilestones: async () => ({
        items: [sampleMilestone],
        pagination: buildPaginationMeta(1, 1, 20),
      }),
      findMilestoneById: async (id) => (id === 5 ? sampleMilestone : null),
      createMilestone: async (data) => ({ id: 6, ...data }),
      updateMilestone: async (id, data) => ({ ...sampleMilestone, ...data }),
      deleteMilestone: async () => true,
    },
    projectModel: { findProjectById: async (id) => (id === 10 ? sampleProject : null) },
    employeeModel: mockEmployeeLookupModel,
    assignmentModel: { findActiveAssignment: async () => null },
    userModel: mockUserModel,
  });

  await assert.rejects(
    () =>
      service.addMilestone(
        { project_id: 10, title: "Bad Progress", progress_percent: 150 },
        pmUser,
      ),
    (e) => e.status === 400,
  );

  await assert.rejects(
    () =>
      service.addMilestone(
        { project_id: 10, title: "Unauthorized" },
        otherPmUser,
      ),
    (e) => e.status === 403,
  );

  const created = await service.addMilestone(
    { project_id: 10, title: "Roofing", progress_percent: 25, due_date: "2026-10-01" },
    pmUser,
  );
  assert.equal(created.progress_percent, 25);
});

// ---------------------------------------------------------------------------
// 6. Tasks CRUD & Assignee Status-Only Rule
// ---------------------------------------------------------------------------
test("taskService allows PM full control on own project and limits worker assignee to status updates", async () => {
  const sampleProject = { id: 10, manager_id: pmEmployee.id };
  const sampleTask = {
    id: 7,
    project_id: 10,
    milestone_id: 5,
    assigned_to: Number(workerUser.id),
    title: "Pour concrete",
    priority: "high",
    status: "todo",
  };

  const service = createTaskService({
    taskModel: {
      TASK_SORT_FIELDS: { created_at: "t.created_at" },
      findAllTasks: async () => ({
        items: [sampleTask],
        pagination: buildPaginationMeta(1, 1, 20),
      }),
      findTaskById: async (id) => (id === 7 ? sampleTask : null),
      createTask: async (data) => ({ id: 8, ...data }),
      updateTask: async (id, data) => ({ ...sampleTask, ...data }),
      deleteTask: async () => true,
    },
    projectModel: { findProjectById: async (id) => (id === 10 ? sampleProject : null) },
    milestoneModel: {
      findMilestoneById: async (id) =>
        id === 5 ? { id: 5, project_id: 10 } : id === 99 ? { id: 99, project_id: 999 } : null,
    },
    employeeModel: mockEmployeeLookupModel,
    userModel: mockUserModel,
  });

  // Milestone must belong to project
  await assert.rejects(
    () =>
      service.addTask(
        { project_id: 10, milestone_id: 99, title: "Wrong milestone" },
        pmUser,
      ),
    (e) => e.status === 400,
  );

  // Worker assignee can update status
  const updatedStatus = await service.editTask(7, { status: "in_progress" }, workerUser);
  assert.equal(updatedStatus.status, "in_progress");

  // Worker assignee cannot modify priority/title
  await assert.rejects(
    () => service.editTask(7, { status: "done", priority: "low" }, workerUser),
    (e) => e.status === 403,
  );

  // Non-owning PM cannot edit or delete task
  await assert.rejects(
    () => service.editTask(7, { title: "Reassign" }, otherPmUser),
    (e) => e.status === 403,
  );
  await assert.rejects(
    () => service.removeTask(7, workerUser),
    (e) => e.status === 403,
  );
});

// ---------------------------------------------------------------------------
// 7. Attendance CRUD, Validation & Ownership
// ---------------------------------------------------------------------------
test("attendanceService restricts workers to self and actively assigned projects", async () => {
  const sampleProject = { id: 10, manager_id: pmEmployee.id };

  const service = createAttendanceService({
    attendanceModel: {
      ATTENDANCE_SORT_FIELDS: { work_date: "a.work_date" },
      findAllAttendance: async () => ({
        items: [],
        pagination: buildPaginationMeta(0, 1, 20),
      }),
      findAttendanceById: async (id) =>
        id === 1
          ? { id: 1, user_id: Number(workerUser.id), project_id: 10, work_date: "2026-12-17" }
          : null,
      createAttendance: async (data) => ({ id: 2, ...data }),
      updateAttendance: async (id, data) => ({ id, ...data }),
      deleteAttendance: async () => true,
    },
    projectModel: {
      findProjectById: async (id) =>
        id === 10
          ? sampleProject
          : id === 11
            ? { id: 11, manager_id: otherPmEmployee.id }
            : null,
    },
    employeeModel: mockEmployeeLookupModel,
    assignmentModel: {
      findActiveAssignment: async (pid, eid) =>
        pid === 10 && eid === workerEmployee.id ? { id: 1 } : null,
    },
    userModel: mockUserModel,
  });

  // Worker cannot view another user's attendance
  await assert.rejects(
    () => service.listAttendance({ userId: "1" }, workerUser),
    (e) => e.status === 403,
  );

  // Worker cannot log attendance for another user
  await assert.rejects(
    () =>
      service.addAttendance(
        { project_id: 10, user_id: 2, work_date: "2026-12-17" },
        workerUser,
      ),
    (e) => e.status === 403,
  );

  // Worker cannot log attendance on unassigned project
  await assert.rejects(
    () =>
      service.addAttendance(
        { project_id: 11, work_date: "2026-12-17" },
        workerUser,
      ),
    (e) => e.status === 403,
  );

  // Invalid hours_worked > 24 rejected
  await assert.rejects(
    () =>
      service.addAttendance(
        { project_id: 10, work_date: "2026-12-17", hours_worked: 28 },
        workerUser,
      ),
    (e) => e.status === 400,
  );

  // Worker can log own attendance on assigned project
  const logged = await service.addAttendance(
    { project_id: 10, work_date: "2026-12-17", hours_worked: 8, status: "present" },
    workerUser,
  );
  assert.equal(logged.user_id, Number(workerUser.id));
  assert.equal(logged.hours_worked, 8);
});

// ---------------------------------------------------------------------------
// 8. Express HTTP Route RBAC & Param Validation Smoke Tests
// ---------------------------------------------------------------------------
test("Workforce & projects Express routes enforce JWT auth, RBAC roles, and param validation", async () => {
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  const workerToken = generateAccessToken({
    userId: 4,
    role: ROLES.WORKER,
    roleId: 4,
  });
  const pmToken = generateAccessToken({
    userId: 2,
    role: ROLES.PROJECT_MANAGER,
    roleId: 2,
  });

  try {
    // Unauthenticated endpoints return 401
    for (const path of [
      "/departments",
      "/employees",
      "/projects",
      "/milestones",
      "/tasks",
      "/attendance",
      "/projects/1/milestones",
    ]) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.equal(res.status, 401, `Expected 401 on ${path}`);
    }

    // Worker blocked on admin/PM mutations (403)
    for (const [method, path, body] of [
      ["POST", "/departments", { name: "Safety" }],
      ["POST", "/employees", { employee_code: "E1" }],
      ["POST", "/projects", { project_code: "P1", name: "Proj" }],
      ["POST", "/milestones", { project_id: 1, title: "M1" }],
      ["POST", "/tasks", { project_id: 1, title: "T1" }],
    ]) {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${workerToken}`,
        },
        body: JSON.stringify(body),
      });
      assert.equal(res.status, 403, `Expected 403 for worker on ${method} ${path}`);
    }

    // PM blocked from deleting projects (403)
    const pmDeleteRes = await fetch(`${baseUrl}/projects/1`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${pmToken}` },
    });
    assert.equal(pmDeleteRes.status, 403);

    // Invalid ID param returns 400
    const badIdRes = await fetch(`${baseUrl}/projects/not-an-id`, {
      headers: { Authorization: `Bearer ${pmToken}` },
    });
    assert.equal(badIdRes.status, 400);

    // Empty PATCH body returns 400
    const emptyPatchRes = await fetch(`${baseUrl}/tasks/1`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${workerToken}`,
      },
      body: JSON.stringify({}),
    });
    assert.equal(emptyPatchRes.status, 400);

    // Mismatched project_id on nested project endpoints returns 400
    for (const [path, body] of [
      ["/projects/1/milestones", { project_id: 99, title: "Mismatch" }],
      ["/projects/1/tasks", { project_id: 99, title: "Mismatch" }],
      ["/projects/1/attendance", { project_id: 99, work_date: "2026-12-24" }],
    ]) {
      const res = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${path.includes("attendance") ? workerToken : pmToken}`,
        },
        body: JSON.stringify(body),
      });
      assert.equal(res.status, 400, `Expected 400 for mismatched project_id on ${path}`);
    }

    // Worker cannot delete attendance record
    const workerDelAtt = await fetch(`${baseUrl}/attendance/1`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${workerToken}` },
    });
    assert.equal(workerDelAtt.status, 403);

    // HPP duplicate search array rejected with 400
    const hppRes = await fetch(`${baseUrl}/departments?search=a&search=b`, {
      headers: { Authorization: `Bearer ${pmToken}` },
    });
    assert.equal(hppRes.status, 400);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

// ---------------------------------------------------------------------------
// 9. Strict Validation, Filter Edge Cases & Role Ownership Matrix Tests
// ---------------------------------------------------------------------------
test("strict validators reject boolean, float, HPP array, and oversized search inputs", () => {
  for (const bad of [true, false, 1.5, "1e2", "0", "-5", {}, []]) {
    assert.throws(() => parsePositiveInt(bad, "id"), (e) => e.status === 400);
  }
  for (const badNum of [true, false, " ", {}, []]) {
    assert.throws(
      () => parseNumberInRange(badNum, "budget", { min: 0 }),
      (e) => e.status === 400,
    );
  }
  assert.throws(
    () => parsePaginationQuery({ sortBy: ["a", "b"] }, { name: "name" }),
    (e) => e.status === 400,
  );
  assert.throws(
    () => parsePaginationQuery({ sortBy: "name" }, {}),
    (e) => e.status === 400,
  );
  assert.equal(parseOptionalBooleanQuery("TRUE", "activeOnly", false), true);
  assert.throws(
    () => parseOptionalBooleanQuery("maybe", "activeOnly", true),
    (e) => e.status === 400,
  );
  assert.throws(
    () => parseSearchQuery(["a", "b"]),
    (e) => e.status === 400,
  );
  assert.throws(
    () => parseSearchQuery("x".repeat(101)),
    (e) => e.status === 400,
  );
});

test("resolveEmployeeForUser enforces active user check and employee_id precedence", async () => {
  await assert.rejects(
    () =>
      resolveEmployeeForUser(
        { id: 9 },
        {
          userModel: { findUserById: async () => ({ id: 9, email: "a@b.com", is_active: 0 }) },
          employeeModel: mockEmployeeLookupModel,
        },
      ),
    (e) => e.status === 401,
  );

  const resolvedById = await resolveEmployeeForUser(
    { id: 5 },
    {
      userModel: {
        findUserById: async () => ({
          id: 5,
          employee_id: 20,
          email: "different@wamma.com",
          is_active: 1,
        }),
      },
      employeeModel: mockEmployeeLookupModel,
    },
  );
  assert.equal(resolvedById.id, 20);
});

test("project, milestone, task, and attendance edge cases enforce ownership and date rules", async () => {
  const projectWithDateObj = {
    id: 10,
    project_code: "PRJ-10",
    name: "Addis Tower",
    manager_id: pmEmployee.id,
    start_date: new Date("2026-01-01T00:00:00.000Z"),
    planned_end_date: new Date("2026-12-31T00:00:00.000Z"),
    actual_end_date: null,
  };

  // PM assigned as regular member on project 10 (managed by otherPmEmployee)
  const memberPmProject = {
    id: 12,
    project_code: "PRJ-12",
    name: "Other PM Site",
    manager_id: otherPmEmployee.id,
  };

  const projectSvc = createProjectService({
    projectModel: {
      PROJECT_SORT_FIELDS: { created_at: "p.created_at" },
      findAllProjects: async () => ({ items: [], pagination: buildPaginationMeta(0, 1, 20) }),
      findProjectById: async (id) =>
        id === 10 ? projectWithDateObj : id === 12 ? memberPmProject : null,
      updateProject: async (id, data) => ({ ...projectWithDateObj, ...data }),
    },
    departmentModel: { findDepartmentById: async () => ({ id: 1 }) },
    employeeModel: mockEmployeeLookupModel,
    assignmentModel: {
      ASSIGNMENT_SORT_FIELDS: { assigned_at: "pa.assigned_at" },
      findActiveAssignment: async (pid, eid) =>
        pid === 12 && eid === pmEmployee.id ? { id: 99 } : null,
      findAssignmentsByProject: async () => ({ items: [], pagination: buildPaginationMeta(0, 1, 20) }),
    },
    userModel: mockUserModel,
  });

  // MySQL Date object on existing.start_date compares cleanly against string planned_end_date
  const dateUpdate = await projectSvc.editProject(
    10,
    { planned_end_date: "2026-06-30" },
    pmUser,
  );
  assert.equal(dateUpdate.planned_end_date, "2026-06-30");

  // actual_end_date < start_date rejected
  await assert.rejects(
    () => projectSvc.editProject(10, { actual_end_date: "2025-12-31" }, pmUser),
    (e) => e.status === 400,
  );

  // PM assigned as member on project 12 can read project & assignments, but cannot edit
  const readMemberProj = await projectSvc.getProject(12, pmUser);
  assert.equal(readMemberProj.id, 12);
  await assert.rejects(
    () => projectSvc.editProject(12, { status: "active" }, pmUser),
    (e) => e.status === 403,
  );
  await assert.rejects(
    () => projectSvc.listProjectAssignments(12, { activeOnly: "invalid" }, pmUser),
    (e) => e.status === 400,
  );

  // Milestones inverted date filter & unassigned read
  const milestoneSvc = createMilestoneService({
    milestoneModel: {
      MILESTONE_SORT_FIELDS: { due_date: "m.due_date" },
      findMilestoneById: async () => ({ id: 5, project_id: 10 }),
    },
    projectModel: { findProjectById: async () => projectWithDateObj },
    employeeModel: mockEmployeeLookupModel,
    assignmentModel: { findActiveAssignment: async () => null },
    userModel: mockUserModel,
  });
  await assert.rejects(
    () =>
      milestoneSvc.listMilestones(
        { dueAfter: "2026-12-01", dueBefore: "2026-01-01" },
        adminUser,
      ),
    (e) => e.status === 400,
  );
  await assert.rejects(
    () => milestoneSvc.getMilestone(5, workerUser),
    (e) => e.status === 403,
  );

  // Tasks: worker querying another assignedTo -> 403; PM who is only assignee on another PM's task -> status-only
  const taskSvc = createTaskService({
    taskModel: {
      TASK_SORT_FIELDS: { created_at: "t.created_at" },
      findTaskById: async () => ({
        id: 7,
        project_id: 12,
        assigned_to: Number(pmUser.id),
        status: "todo",
      }),
      updateTask: async (id, data) => ({ id, ...data }),
    },
    projectModel: { findProjectById: async () => memberPmProject },
    milestoneModel: { findMilestoneById: async () => null },
    employeeModel: mockEmployeeLookupModel,
    userModel: mockUserModel,
  });
  await assert.rejects(
    () => taskSvc.listTasks({ assignedTo: "99" }, workerUser),
    (e) => e.status === 403,
  );
  const pmSelfTask = await taskSvc.editTask(7, { status: "done" }, pmUser);
  assert.equal(pmSelfTask.status, "done");
  await assert.rejects(
    () => taskSvc.editTask(7, { title: "Take over" }, pmUser),
    (e) => e.status === 403,
  );

  // Attendance: inverted date range, inactive user check, immutable user_id/project_id
  const attendanceSvc = createAttendanceService({
    attendanceModel: {
      ATTENDANCE_SORT_FIELDS: { work_date: "a.work_date" },
      findAttendanceById: async () => ({
        id: 1,
        user_id: Number(workerUser.id),
        project_id: 10,
      }),
      updateAttendance: async (id, data) => ({ id, ...data }),
    },
    projectModel: { findProjectById: async () => projectWithDateObj },
    employeeModel: mockEmployeeLookupModel,
    assignmentModel: { findActiveAssignment: async () => ({ id: 1 }) },
    userModel: {
      findUserById: async (id) =>
        Number(id) === 99
          ? { id: 99, email: "inactive@wamma.com", is_active: 0 }
          : sharedUsers[Number(id)] || null,
    },
  });
  await assert.rejects(
    () =>
      attendanceSvc.listAttendance(
        { fromDate: "2026-12-10", toDate: "2026-12-01" },
        adminUser,
      ),
    (e) => e.status === 400,
  );
  await assert.rejects(
    () =>
      attendanceSvc.addAttendance(
        { project_id: 10, user_id: 99, work_date: "2026-12-24" },
        pmUser,
      ),
    (e) => e.status === 400,
  );
  await assert.rejects(
    () => attendanceSvc.editAttendance(1, { project_id: 12 }, workerUser),
    (e) => e.status === 400,
  );
  await assert.rejects(
    () => attendanceSvc.removeAttendance(1, workerUser),
    (e) => e.status === 403,
  );
});

test("projectService scopes newly created projects and lookups to active companyId and POST /api/projects enforces requireCompany", async () => {
  let capturedListFilters = null;
  let capturedCreatedPayload = null;
  let companyLookupArgs = null;

  const companyAdmin = { id: "1", role: ROLES.ADMINISTRATOR, companyId: "7" };
  const otherCompanyAdmin = { id: "1", role: ROLES.ADMINISTRATOR, companyId: "9" };
  const scopedProject = {
    id: 101,
    company_id: 7,
    project_code: "PRJ-CO7",
    name: "Company 7 Tower",
    manager_id: pmEmployee.id,
  };

  const service = createProjectService({
    projectModel: {
      PROJECT_SORT_FIELDS: { created_at: "p.created_at" },
      findAllProjects: async (filters) => {
        capturedListFilters = filters;
        return { items: [scopedProject], pagination: buildPaginationMeta(1, 1, 20) };
      },
      findProjectById: async () => scopedProject,
      findProjectByIdForCompany: async (id, companyId) => {
        companyLookupArgs = { id, companyId };
        return Number(id) === 101 && Number(companyId) === 7 ? scopedProject : null;
      },
      createProject: async (data) => {
        capturedCreatedPayload = data;
        return { id: 102, ...data };
      },
      updateProject: async (id, data) => ({ ...scopedProject, ...data }),
      deleteProject: async () => true,
    },
    departmentModel: { findDepartmentById: async () => ({ id: 1 }) },
    employeeModel: mockEmployeeLookupModel,
    assignmentModel: { findActiveAssignment: async () => null },
    userModel: mockUserModel,
  });

  const created = await service.addProject(
    { project_code: "PRJ-CO7-NEW", name: "Active Company Site" },
    companyAdmin,
  );
  assert.equal(created.company_id, 7);
  assert.equal(capturedCreatedPayload.company_id, 7);

  await service.listProjects({}, companyAdmin);
  assert.equal(capturedListFilters.companyId, 7);

  const fetched = await service.getProject(101, companyAdmin);
  assert.equal(fetched.id, 101);
  assert.deepEqual(companyLookupArgs, { id: 101, companyId: 7 });

  await assert.rejects(
    () => service.getProject(101, otherCompanyAdmin),
    (e) => e.status === 404,
  );
  await assert.rejects(
    () => service.editProject(101, { status: "active" }, otherCompanyAdmin),
    (e) => e.status === 404,
  );
  await assert.rejects(
    () => service.removeProject(101, otherCompanyAdmin),
    (e) => e.status === 404,
  );

  // HTTP POST /api/projects without companyId in token is rejected by requireCompany (403)
  const tokenWithoutCompany = generateAccessToken({
    userId: 1,
    role: ROLES.ADMINISTRATOR,
    roleId: 1,
    isSystemAdmin: true,
  });
  const server = app.listen(0);
  const { port } = server.address();
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/projects`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenWithoutCompany}`,
      },
      body: JSON.stringify({ project_code: "PRJ-NO-CO", name: "No Company" }),
    });
    assert.equal(res.status, 403);
    const body = await res.json();
    assert.match(body.message, /select a company/i);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
