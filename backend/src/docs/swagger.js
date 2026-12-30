import { materialRequestsProcurementDoc } from "./materialRequestsProcurement.swagger.js";
import { companyAdminDoc } from "./companyAdmin.swagger.js";

const bearerSecurity = [{ bearerAuth: [] }];

const idParam = (name = "id", description = "Resource ID") => ({
  in: "path",
  name,
  required: true,
  schema: { type: "integer", minimum: 1 },
  description,
});

const paginationQueryParams = [
  { in: "query", name: "page", schema: { type: "integer", minimum: 1, default: 1 } },
  { in: "query", name: "limit", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
  { in: "query", name: "sortBy", schema: { type: "string" } },
  { in: "query", name: "sortOrder", schema: { type: "string", enum: ["asc", "desc"] } },
];

const jsonBody = (schemaRef) => ({
  required: true,
  content: {
    "application/json": {
      schema: typeof schemaRef === "string" ? { $ref: schemaRef } : schemaRef,
    },
  },
});

const errorResponses = {
  400: { description: "Validation or malformed input error", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
  401: { description: "Missing, invalid, expired, or revoked JWT", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
  403: { description: "Insufficient role, permission, or ownership", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
  404: { description: "Resource not found", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
  429: { description: "Rate limit exceeded or account temporarily locked", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
};

export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Wamma Construction Integrated Management System (WCIMS) API",
    version: "1.0.0",
    description:
      "Centralized REST API for Authentication, RBAC, Admin User Management, Company Workspaces, Workforce, and Project Operations.",
  },
  servers: [
    { url: "/api", description: "Current API server" },
  ],
  tags: [
    { name: "Health", description: "Service and MySQL connectivity checks" },
    { name: "Auth", description: "Registration, login, JWT sessions, password changes, and company workspaces" },
    { name: "Admin Users", description: "Administrator-only user provisioning, role assignment, and account status control" },
    { name: "Departments", description: "Company department CRUD" },
    { name: "Employees", description: "Employee records and project assignment lookups" },
    { name: "Projects", description: "Construction projects and employee project assignments" },
    { name: "Milestones", description: "Project milestone tracking" },
    { name: "Tasks", description: "Project tasks and status updates" },
    { name: "Attendance", description: "Workforce project attendance logs" },
    ...materialRequestsProcurementDoc.tags,
    ...companyAdminDoc.tags,
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "Paste your JWT access token (obtained from /auth/login or /auth/register).",
      },
    },
    schemas: {
      ErrorResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: false },
          message: { type: "string", example: "Validation or authorization error." },
        },
      },
      PaginationMeta: {
        type: "object",
        properties: {
          total: { type: "integer", example: 42 },
          page: { type: "integer", example: 1 },
          limit: { type: "integer", example: 20 },
          totalPages: { type: "integer", example: 3 },
          hasNextPage: { type: "boolean", example: true },
          hasPrevPage: { type: "boolean", example: false },
        },
      },
      RegisterRequest: {
        type: "object",
        required: ["fullName", "email", "password"],
        properties: {
          fullName: { type: "string", minLength: 2, maxLength: 120, example: "Abebe Kebede" },
          email: { type: "string", format: "email", example: "abebe@wamma.com" },
          password: { type: "string", minLength: 8, example: "StrongPass123" },
          phone: { type: "string", example: "+251911223344" },
        },
      },
      LoginRequest: {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: { type: "string", format: "email", example: "admin@wamma.com" },
          password: { type: "string", example: "Admin@123456" },
        },
      },
      ChangePasswordRequest: {
        type: "object",
        required: ["currentPassword", "newPassword"],
        properties: {
          currentPassword: { type: "string", example: "OldPass123" },
          newPassword: { type: "string", minLength: 8, example: "NewPass456" },
        },
      },
      AdminCreateUserRequest: {
        type: "object",
        required: ["fullName", "email", "password"],
        properties: {
          fullName: { type: "string", example: "Selamawit Bekele" },
          email: { type: "string", format: "email", example: "selam@wamma.com" },
          password: { type: "string", minLength: 8, example: "StrongPass123" },
          phone: { type: "string", example: "+251911000000" },
          role: { type: "string", enum: ["administrator", "project_manager", "engineer", "worker"], default: "worker" },
        },
      },
      DepartmentInput: {
        type: "object",
        required: ["name"],
        properties: {
          name: { type: "string", maxLength: 120, example: "Civil Engineering" },
          description: { type: "string", example: "Structural and site engineering department" },
        },
      },
      EmployeeInput: {
        type: "object",
        required: ["employee_code", "full_name", "email", "position", "hire_date"],
        properties: {
          department_id: { type: "integer", nullable: true, example: 1 },
          employee_code: { type: "string", maxLength: 50, example: "EMP-001" },
          full_name: { type: "string", maxLength: 180, example: "Dawit Tadesse" },
          email: { type: "string", format: "email", example: "dawit@wamma.com" },
          position: { type: "string", maxLength: 100, example: "Project Manager" },
          phone: { type: "string", maxLength: 40, example: "+251911123456" },
          hire_date: { type: "string", format: "date", example: "2026-01-15" },
          status: { type: "string", enum: ["active", "on_leave", "inactive"], default: "active" },
        },
      },
      ProjectInput: {
        type: "object",
        required: ["project_code", "name"],
        properties: {
          department_id: { type: "integer", nullable: true, example: 1 },
          project_code: { type: "string", maxLength: 50, example: "PRJ-2026-01" },
          name: { type: "string", maxLength: 180, example: "Bole Commercial Complex" },
          client_name: { type: "string", maxLength: 160, example: "Ethio Holdings" },
          description: { type: "string" },
          site_location: { type: "string", maxLength: 255, example: "Addis Ababa" },
          manager_id: { type: "integer", nullable: true, example: 1 },
          start_date: { type: "string", format: "date", example: "2026-02-01" },
          planned_end_date: { type: "string", format: "date", example: "2026-12-31" },
          budget_estimate: { type: "number", minimum: 0, example: 1500000 },
          status: { type: "string", enum: ["planned", "active", "on_hold", "completed", "cancelled"], default: "planned" },
        },
      },
      AssignmentInput: {
        type: "object",
        required: ["employee_id"],
        properties: {
          employee_id: { type: "integer", example: 2 },
          project_role: { type: "string", maxLength: 80, default: "member", example: "site_engineer" },
        },
      },
      MilestoneInput: {
        type: "object",
        required: ["project_id", "title"],
        properties: {
          project_id: { type: "integer", example: 1 },
          title: { type: "string", maxLength: 150, example: "Foundation Pouring" },
          description: { type: "string" },
          due_date: { type: "string", format: "date", example: "2026-05-01" },
          status: { type: "string", enum: ["pending", "in_progress", "completed", "delayed"], default: "pending" },
          progress_percent: { type: "integer", minimum: 0, maximum: 100, default: 0 },
        },
      },
      TaskInput: {
        type: "object",
        required: ["project_id", "title"],
        properties: {
          project_id: { type: "integer", example: 1 },
          milestone_id: { type: "integer", nullable: true, example: 1 },
          assigned_to: { type: "integer", nullable: true, example: 4 },
          title: { type: "string", maxLength: 150, example: "Rebar inspection" },
          description: { type: "string" },
          priority: { type: "string", enum: ["low", "medium", "high", "critical"], default: "medium" },
          status: { type: "string", enum: ["todo", "in_progress", "review", "done"], default: "todo" },
          due_date: { type: "string", format: "date", example: "2026-04-15" },
        },
      },
      AttendanceInput: {
        type: "object",
        required: ["project_id", "work_date"],
        properties: {
          user_id: { type: "integer", description: "Admin/PM can specify; defaults to current user", example: 4 },
          project_id: { type: "integer", example: 1 },
          work_date: { type: "string", format: "date", example: "2026-12-18" },
          status: { type: "string", enum: ["present", "absent", "late", "leave"], default: "present" },
          hours_worked: { type: "number", minimum: 0, maximum: 24, default: 0, example: 8 },
          notes: { type: "string" },
        },
      },
      ...materialRequestsProcurementDoc.schemas,
      ...companyAdminDoc.schemas,
    },
  },
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "API liveness check",
        responses: { 200: { description: "API is running" } },
      },
    },
    "/health/db": {
      get: {
        tags: ["Health"],
        summary: "MySQL database connectivity check",
        responses: { 200: { description: "Database healthy" }, 503: { description: "Database unavailable" } },
      },
    },
    "/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Public user registration (assigns default worker role)",
        requestBody: jsonBody("#/components/schemas/RegisterRequest"),
        responses: {
          201: { description: "User registered and JWT issued" },
          400: errorResponses[400],
          403: errorResponses[403],
          409: { description: "Email already registered" },
          429: errorResponses[429],
        },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Authenticate with email and password",
        requestBody: jsonBody("#/components/schemas/LoginRequest"),
        responses: {
          200: { description: "Login successful, returns JWT and memberships" },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
          429: errorResponses[429],
        },
      },
    },
    "/auth/accept-invitation": {
      post: {
        tags: ["Auth"],
        summary: "Accept a company workspace invitation",
        requestBody: jsonBody({
          type: "object",
          required: ["token", "fullName", "password"],
          properties: {
            token: { type: "string" },
            fullName: { type: "string" },
            password: { type: "string" },
          },
        }),
        responses: { 201: { description: "Invitation accepted" }, 400: errorResponses[400], 429: errorResponses[429] },
      },
    },
    "/auth/me": {
      get: {
        tags: ["Auth"],
        security: bearerSecurity,
        summary: "Get authenticated user profile, role, permissions, and active company",
        responses: { 200: { description: "Profile returned" }, 401: errorResponses[401] },
      },
    },
    "/auth/me/password": {
      patch: {
        tags: ["Auth"],
        security: bearerSecurity,
        summary: "Change own password and invalidate older sessions",
        requestBody: jsonBody("#/components/schemas/ChangePasswordRequest"),
        responses: { 200: { description: "Password updated" }, 400: errorResponses[400], 401: errorResponses[401], 429: errorResponses[429] },
      },
    },
    "/auth/roles": {
      get: {
        tags: ["Auth"],
        security: bearerSecurity,
        summary: "List defined roles and RBAC permissions",
        responses: { 200: { description: "Roles list" }, 401: errorResponses[401] },
      },
    },
    "/auth/select-company": {
      post: {
        tags: ["Auth"],
        security: bearerSecurity,
        summary: "Issue a company-scoped JWT for an active membership",
        requestBody: jsonBody({ type: "object", required: ["companyId"], properties: { companyId: { type: "integer", example: 1 } } }),
        responses: { 200: { description: "Scoped JWT issued" }, 401: errorResponses[401], 403: errorResponses[403] },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Auth"],
        security: bearerSecurity,
        summary: "Revoke the current JWT access token",
        responses: { 200: { description: "Logged out and token revoked" }, 401: errorResponses[401] },
      },
    },
    "/auth/users": {
      get: {
        tags: ["Admin Users"],
        security: bearerSecurity,
        summary: "List user accounts (Administrator only, live DB active/role verified)",
        parameters: [
          ...paginationQueryParams,
          { in: "query", name: "search", schema: { type: "string" } },
          { in: "query", name: "role", schema: { type: "string", enum: ["administrator", "project_manager", "engineer", "worker"] } },
          { in: "query", name: "isActive", schema: { type: "string", enum: ["true", "false"] } },
        ],
        responses: { 200: { description: "Paginated user list" }, 401: errorResponses[401], 403: errorResponses[403], 429: errorResponses[429] },
      },
      post: {
        tags: ["Admin Users"],
        security: bearerSecurity,
        summary: "Create a user account with any system role (Administrator only)",
        requestBody: jsonBody("#/components/schemas/AdminCreateUserRequest"),
        responses: { 201: { description: "User created" }, 400: errorResponses[400], 401: errorResponses[401], 403: errorResponses[403], 409: { description: "Email already exists" } },
      },
    },
    "/auth/users/{id}/role": {
      patch: {
        tags: ["Admin Users"],
        security: bearerSecurity,
        summary: "Assign a new role to a user and invalidate their existing tokens (Administrator only, cannot self-modify)",
        parameters: [idParam("id", "Target user ID")],
        requestBody: jsonBody({ type: "object", required: ["role"], properties: { role: { type: "string", enum: ["administrator", "project_manager", "engineer", "worker"] } } }),
        responses: { 200: { description: "Role updated" }, 400: errorResponses[400], 401: errorResponses[401], 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    "/auth/users/{id}/status": {
      patch: {
        tags: ["Admin Users"],
        security: bearerSecurity,
        summary: "Activate or deactivate a user account (Administrator only, cannot self-deactivate)",
        parameters: [idParam("id", "Target user ID")],
        requestBody: jsonBody({ type: "object", required: ["isActive"], properties: { isActive: { type: "boolean" } } }),
        responses: { 200: { description: "Status updated" }, 400: errorResponses[400], 401: errorResponses[401], 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    "/departments": {
      get: {
        tags: ["Departments"],
        security: bearerSecurity,
        summary: "List departments with pagination and search",
        parameters: [...paginationQueryParams, { in: "query", name: "search", schema: { type: "string" } }],
        responses: { 200: { description: "Paginated departments" }, 401: errorResponses[401] },
      },
      post: {
        tags: ["Departments"],
        security: bearerSecurity,
        summary: "Create a department (Administrator)",
        requestBody: jsonBody("#/components/schemas/DepartmentInput"),
        responses: { 201: { description: "Department created" }, 400: errorResponses[400], 403: errorResponses[403], 409: { description: "Duplicate department name" } },
      },
    },
    "/departments/{id}": {
      get: { tags: ["Departments"], security: bearerSecurity, summary: "Get department by ID", parameters: [idParam()], responses: { 200: { description: "Department details" }, 404: errorResponses[404] } },
      put: { tags: ["Departments"], security: bearerSecurity, summary: "Update department (Administrator)", parameters: [idParam()], requestBody: jsonBody("#/components/schemas/DepartmentInput"), responses: { 200: { description: "Department updated" }, 403: errorResponses[403], 404: errorResponses[404] } },
      patch: { tags: ["Departments"], security: bearerSecurity, summary: "Partially update department (Administrator)", parameters: [idParam()], requestBody: jsonBody("#/components/schemas/DepartmentInput"), responses: { 200: { description: "Department updated" }, 403: errorResponses[403], 404: errorResponses[404] } },
      delete: { tags: ["Departments"], security: bearerSecurity, summary: "Delete department (Administrator)", parameters: [idParam()], responses: { 200: { description: "Department deleted" }, 403: errorResponses[403], 404: errorResponses[404] } },
    },
    "/employees": {
      get: {
        tags: ["Employees"],
        security: bearerSecurity,
        summary: "List employees with pagination and filters",
        parameters: [
          ...paginationQueryParams,
          { in: "query", name: "departmentId", schema: { type: "integer" } },
          { in: "query", name: "status", schema: { type: "string", enum: ["active", "on_leave", "inactive"] } },
          { in: "query", name: "search", schema: { type: "string" } },
        ],
        responses: { 200: { description: "Paginated employees" }, 403: errorResponses[403] },
      },
      post: {
        tags: ["Employees"],
        security: bearerSecurity,
        summary: "Create an employee (Administrator)",
        requestBody: jsonBody("#/components/schemas/EmployeeInput"),
        responses: { 201: { description: "Employee created" }, 400: errorResponses[400], 403: errorResponses[403], 409: { description: "Duplicate code or email" } },
      },
    },
    "/employees/{id}": {
      get: { tags: ["Employees"], security: bearerSecurity, summary: "Get employee by ID", parameters: [idParam()], responses: { 200: { description: "Employee details" }, 404: errorResponses[404] } },
      put: { tags: ["Employees"], security: bearerSecurity, summary: "Update employee (Administrator)", parameters: [idParam()], requestBody: jsonBody("#/components/schemas/EmployeeInput"), responses: { 200: { description: "Employee updated" }, 403: errorResponses[403], 404: errorResponses[404] } },
      patch: { tags: ["Employees"], security: bearerSecurity, summary: "Partially update employee (Administrator)", parameters: [idParam()], requestBody: jsonBody("#/components/schemas/EmployeeInput"), responses: { 200: { description: "Employee updated" }, 403: errorResponses[403], 404: errorResponses[404] } },
      delete: { tags: ["Employees"], security: bearerSecurity, summary: "Delete employee (Administrator)", parameters: [idParam()], responses: { 200: { description: "Employee deleted" }, 403: errorResponses[403], 404: errorResponses[404] } },
    },
    "/employees/{id}/projects": {
      get: { tags: ["Employees"], security: bearerSecurity, summary: "List projects assigned to an employee", parameters: [idParam(), ...paginationQueryParams.slice(0, 2)], responses: { 200: { description: "Paginated assignments" } } },
    },
    "/projects": {
      get: {
        tags: ["Projects"],
        security: bearerSecurity,
        summary: "List projects (scoped to assigned/managed projects for non-admins)",
        parameters: [
          ...paginationQueryParams,
          { in: "query", name: "departmentId", schema: { type: "integer" } },
          { in: "query", name: "managerId", schema: { type: "integer" } },
          { in: "query", name: "status", schema: { type: "string", enum: ["planned", "active", "on_hold", "completed", "cancelled"] } },
          { in: "query", name: "search", schema: { type: "string" } },
        ],
        responses: { 200: { description: "Paginated projects" } },
      },
      post: {
        tags: ["Projects"],
        security: bearerSecurity,
        summary: "Create project (Administrator or Project Manager)",
        requestBody: jsonBody("#/components/schemas/ProjectInput"),
        responses: { 201: { description: "Project created" }, 400: errorResponses[400], 403: errorResponses[403] },
      },
    },
    "/projects/{id}": {
      get: { tags: ["Projects"], security: bearerSecurity, summary: "Get project by ID", parameters: [idParam()], responses: { 200: { description: "Project details" }, 403: errorResponses[403], 404: errorResponses[404] } },
      put: { tags: ["Projects"], security: bearerSecurity, summary: "Update project (Administrator or owning Project Manager)", parameters: [idParam()], requestBody: jsonBody("#/components/schemas/ProjectInput"), responses: { 200: { description: "Project updated" }, 403: errorResponses[403], 404: errorResponses[404] } },
      patch: { tags: ["Projects"], security: bearerSecurity, summary: "Partially update project (Administrator or owning Project Manager)", parameters: [idParam()], requestBody: jsonBody("#/components/schemas/ProjectInput"), responses: { 200: { description: "Project updated" }, 403: errorResponses[403], 404: errorResponses[404] } },
      delete: { tags: ["Projects"], security: bearerSecurity, summary: "Delete project (Administrator only)", parameters: [idParam()], responses: { 200: { description: "Project deleted" }, 403: errorResponses[403], 404: errorResponses[404] } },
    },
    "/projects/{id}/assignments": {
      get: { tags: ["Projects"], security: bearerSecurity, summary: "List project employee assignments", parameters: [idParam(), ...paginationQueryParams.slice(0, 2)], responses: { 200: { description: "Assignments list" } } },
      post: { tags: ["Projects"], security: bearerSecurity, summary: "Assign employee to project (Administrator or owning PM)", parameters: [idParam()], requestBody: jsonBody("#/components/schemas/AssignmentInput"), responses: { 201: { description: "Employee assigned" }, 403: errorResponses[403] } },
    },
    "/projects/{id}/assignments/{employeeId}": {
      patch: { tags: ["Projects"], security: bearerSecurity, summary: "Update assignment role (Administrator or owning PM)", parameters: [idParam("id", "Project ID"), idParam("employeeId", "Employee ID")], requestBody: jsonBody({ type: "object", required: ["project_role"], properties: { project_role: { type: "string" } } }), responses: { 200: { description: "Assignment updated" } } },
      delete: { tags: ["Projects"], security: bearerSecurity, summary: "Unassign employee from project (Administrator or owning PM)", parameters: [idParam("id", "Project ID"), idParam("employeeId", "Employee ID")], responses: { 200: { description: "Employee unassigned" } } },
    },
    "/projects/{projectId}/milestones": {
      get: { tags: ["Milestones"], security: bearerSecurity, summary: "List project milestones", parameters: [idParam("projectId", "Project ID"), ...paginationQueryParams, { in: "query", name: "status", schema: { type: "string" } }, { in: "query", name: "search", schema: { type: "string" } }], responses: { 200: { description: "Paginated milestones" } } },
      post: { tags: ["Milestones"], security: bearerSecurity, summary: "Create milestone (Administrator or owning PM)", parameters: [idParam("projectId", "Project ID")], requestBody: jsonBody("#/components/schemas/MilestoneInput"), responses: { 201: { description: "Milestone created" }, 403: errorResponses[403] } },
    },
    "/projects/{projectId}/milestones/{id}": {
      get: { tags: ["Milestones"], security: bearerSecurity, summary: "Get milestone by ID", parameters: [idParam("projectId", "Project ID"), idParam()], responses: { 200: { description: "Milestone details" } } },
      put: { tags: ["Milestones"], security: bearerSecurity, summary: "Update milestone (Administrator or owning PM)", parameters: [idParam("projectId", "Project ID"), idParam()], requestBody: jsonBody("#/components/schemas/MilestoneInput"), responses: { 200: { description: "Milestone updated" }, 403: errorResponses[403] } },
      patch: { tags: ["Milestones"], security: bearerSecurity, summary: "Partially update milestone (Administrator or owning PM)", parameters: [idParam("projectId", "Project ID"), idParam()], requestBody: jsonBody("#/components/schemas/MilestoneInput"), responses: { 200: { description: "Milestone updated" }, 403: errorResponses[403] } },
      delete: { tags: ["Milestones"], security: bearerSecurity, summary: "Delete milestone (Administrator or owning PM)", parameters: [idParam("projectId", "Project ID"), idParam()], responses: { 200: { description: "Milestone deleted" }, 403: errorResponses[403] } },
    },
    "/projects/{projectId}/tasks": {
      get: { tags: ["Tasks"], security: bearerSecurity, summary: "List project tasks (scoped by role and assignment)", parameters: [idParam("projectId", "Project ID"), ...paginationQueryParams, { in: "query", name: "status", schema: { type: "string" } }, { in: "query", name: "priority", schema: { type: "string" } }, { in: "query", name: "search", schema: { type: "string" } }], responses: { 200: { description: "Paginated tasks" } } },
      post: { tags: ["Tasks"], security: bearerSecurity, summary: "Create task (Administrator or owning PM)", parameters: [idParam("projectId", "Project ID")], requestBody: jsonBody("#/components/schemas/TaskInput"), responses: { 201: { description: "Task created" }, 403: errorResponses[403] } },
    },
    "/projects/{projectId}/tasks/{id}": {
      get: { tags: ["Tasks"], security: bearerSecurity, summary: "Get task by ID", parameters: [idParam("projectId", "Project ID"), idParam()], responses: { 200: { description: "Task details" } } },
      put: { tags: ["Tasks"], security: bearerSecurity, summary: "Update task (Admin/owning PM full update; assignee status-only)", parameters: [idParam("projectId", "Project ID"), idParam()], requestBody: jsonBody("#/components/schemas/TaskInput"), responses: { 200: { description: "Task updated" }, 403: errorResponses[403] } },
      patch: { tags: ["Tasks"], security: bearerSecurity, summary: "Partially update task (Admin/owning PM full update; assignee status-only)", parameters: [idParam("projectId", "Project ID"), idParam()], requestBody: jsonBody("#/components/schemas/TaskInput"), responses: { 200: { description: "Task updated" }, 403: errorResponses[403] } },
      delete: { tags: ["Tasks"], security: bearerSecurity, summary: "Delete task (Administrator or owning PM)", parameters: [idParam("projectId", "Project ID"), idParam()], responses: { 200: { description: "Task deleted" }, 403: errorResponses[403] } },
    },
    "/projects/{projectId}/attendance": {
      get: { tags: ["Attendance"], security: bearerSecurity, summary: "List project attendance (scoped to own records for workers)", parameters: [idParam("projectId", "Project ID"), ...paginationQueryParams, { in: "query", name: "userId", schema: { type: "integer" } }, { in: "query", name: "status", schema: { type: "string" } }, { in: "query", name: "fromDate", schema: { type: "string", format: "date" } }, { in: "query", name: "toDate", schema: { type: "string", format: "date" } }, { in: "query", name: "search", schema: { type: "string" } }], responses: { 200: { description: "Paginated attendance" } } },
      post: { tags: ["Attendance"], security: bearerSecurity, summary: "Log attendance (workers self-only on assigned projects)", parameters: [idParam("projectId", "Project ID")], requestBody: jsonBody("#/components/schemas/AttendanceInput"), responses: { 201: { description: "Attendance logged" }, 403: errorResponses[403], 409: { description: "Duplicate daily attendance" } } },
    },
    "/projects/{projectId}/attendance/{id}": {
      get: { tags: ["Attendance"], security: bearerSecurity, summary: "Get attendance record by ID", parameters: [idParam("projectId", "Project ID"), idParam()], responses: { 200: { description: "Attendance record" } } },
      put: { tags: ["Attendance"], security: bearerSecurity, summary: "Update attendance record", parameters: [idParam("projectId", "Project ID"), idParam()], requestBody: jsonBody("#/components/schemas/AttendanceInput"), responses: { 200: { description: "Attendance updated" }, 403: errorResponses[403] } },
      patch: { tags: ["Attendance"], security: bearerSecurity, summary: "Partially update attendance record", parameters: [idParam("projectId", "Project ID"), idParam()], requestBody: jsonBody("#/components/schemas/AttendanceInput"), responses: { 200: { description: "Attendance updated" }, 403: errorResponses[403] } },
      delete: { tags: ["Attendance"], security: bearerSecurity, summary: "Delete attendance record (Administrator or owning PM)", parameters: [idParam("projectId", "Project ID"), idParam()], responses: { 200: { description: "Attendance deleted" }, 403: errorResponses[403] } },
    },
    ...materialRequestsProcurementDoc.paths,
    ...companyAdminDoc.paths,
  },
};
