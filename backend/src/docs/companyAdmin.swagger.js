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
  { in: "query", name: "search", schema: { type: "string" } },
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
  409: { description: "Conflict / business rule violation", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
};

const response = (description, schemaRef = undefined) => ({
  description,
  content: {
    "application/json": {
      schema: {
        type: "object",
        properties: {
          success: { type: "boolean", example: true },
          message: { type: "string", example: description },
          ...(schemaRef ? { data: { $ref: schemaRef } } : { data: {} }),
        },
      },
    },
  },
});

const errorResponsesFor = (codes) =>
  Object.fromEntries(codes.map((code) => [code, errorResponses[code]]));

export const companyAdminDoc = {
  tags: [
    { name: "Companies", description: "System administrator company registration, approval, suspension, and member management" },
    { name: "Invitations", description: "System administrator company invitation creation, listing, and revocation" },
  ],
  schemas: {
    Company: {
      type: "object",
      properties: {
        id: { type: "integer", example: 1 },
        name: { type: "string", example: "Wamma Construction" },
        code: { type: "string", example: "WAMMA" },
        status: { type: "string", enum: ["PENDING", "APPROVED", "SUSPENDED"], example: "APPROVED" },
        created_by: { type: "integer", nullable: true, example: 1 },
        created_by_name: { type: "string", nullable: true },
        active_members: { type: "integer", example: 4 },
        pending_invitations: { type: "integer", example: 2 },
        created_at: { type: "string", format: "date-time" },
        updated_at: { type: "string", format: "date-time" },
      },
    },
    CreateCompanyInput: {
      type: "object",
      required: ["name", "code"],
      properties: {
        name: { type: "string", minLength: 2, maxLength: 150, example: "Wamma Construction" },
        code: { type: "string", minLength: 2, maxLength: 50, example: "WAMMA" },
        status: { type: "string", enum: ["PENDING", "APPROVED", "SUSPENDED"], default: "PENDING" },
      },
    },
    Invitation: {
      type: "object",
      properties: {
        id: { type: "integer", example: 5 },
        company_id: { type: "integer", example: 1 },
        company_name: { type: "string", example: "Wamma Construction" },
        company_code: { type: "string", example: "WAMMA" },
        email: { type: "string", format: "email", example: "engineer@wamma.com" },
        role_id: { type: "integer", example: 3 },
        role_name: { type: "string", example: "engineer" },
        status: { type: "string", enum: ["PENDING", "ACCEPTED", "EXPIRED", "REVOKED"], example: "PENDING" },
        effective_status: { type: "string", enum: ["PENDING", "ACCEPTED", "EXPIRED", "REVOKED"], example: "PENDING" },
        invited_by: { type: "integer", nullable: true },
        invited_by_name: { type: "string", nullable: true },
        expires_at: { type: "string", format: "date-time" },
        accepted_at: { type: "string", format: "date-time", nullable: true },
        created_at: { type: "string", format: "date-time" },
      },
    },
    CreateInvitationInput: {
      type: "object",
      required: ["email", "roleName"],
      properties: {
        email: { type: "string", format: "email", example: "engineer@wamma.com" },
        roleName: { type: "string", enum: ["project_manager", "department_manager", "procurement_officer", "storekeeper", "finance_officer", "engineer", "worker"], example: "engineer", description: "Company-scoped role; administrator is a system role and cannot be invited." },
        role_name: { type: "string", description: "Alias for roleName" },
        company_id: { type: "integer", description: "Required for /invitations, ignored on /companies/{id}/invitations" },
        expiresInDays: { type: "integer", minimum: 1, maximum: 30, default: 7 },
      },
    },
    CompanyListResponse: {
      type: "object",
      properties: {
        items: { type: "array", items: { $ref: "#/components/schemas/Company" } },
        pagination: { $ref: "#/components/schemas/PaginationMeta" },
      },
    },
    InvitationListResponse: {
      type: "object",
      properties: {
        items: { type: "array", items: { $ref: "#/components/schemas/Invitation" } },
        pagination: { $ref: "#/components/schemas/PaginationMeta" },
      },
    },
    CreateInvitationResponse: {
      type: "object",
      properties: {
        invitation: { $ref: "#/components/schemas/Invitation" },
        token: { type: "string", description: "Plaintext invitation token returned once; only SHA-256 hash is stored" },
      },
    },
  },
  paths: {
    "/companies": {
      get: {
        tags: ["Companies"],
        security: bearerSecurity,
        summary: "List companies (system administrator only)",
        parameters: [
          ...paginationQueryParams,
          { in: "query", name: "status", schema: { type: "string", enum: ["PENDING", "APPROVED", "SUSPENDED"] } },
        ],
        responses: { 200: response("Companies fetched successfully.", "#/components/schemas/CompanyListResponse"), ...errorResponsesFor([400, 401, 403]) },
      },
      post: {
        tags: ["Companies"],
        security: bearerSecurity,
        summary: "Register a new company; defaults to PENDING (system administrator only)",
        requestBody: jsonBody("#/components/schemas/CreateCompanyInput"),
        responses: { 201: response("Company created successfully."), ...errorResponsesFor([400, 401, 403, 409]) },
      },
    },
    "/companies/roles": {
      get: {
        tags: ["Companies"],
        security: bearerSecurity,
        summary: "List roles with descriptions and permission matrix (system administrator only)",
        responses: { 200: response("Roles fetched successfully."), ...errorResponsesFor([401, 403]) },
      },
    },
    "/companies/invitations": {
      get: {
        tags: ["Invitations"],
        security: bearerSecurity,
        summary: "List invitations across companies (system administrator only)",
        parameters: [
          ...paginationQueryParams,
          { in: "query", name: "status", schema: { type: "string", enum: ["PENDING", "ACCEPTED", "EXPIRED", "REVOKED"] } },
          { in: "query", name: "company_id", schema: { type: "integer" } },
        ],
        responses: { 200: response("Invitations fetched successfully.", "#/components/schemas/InvitationListResponse"), ...errorResponsesFor([400, 401, 403, 404]) },
      },
      post: {
        tags: ["Invitations"],
        security: bearerSecurity,
        summary: "Invite a user to an approved company (system administrator only)",
        requestBody: jsonBody("#/components/schemas/CreateInvitationInput"),
        responses: { 201: response("Invitation created successfully with one-time plaintext token.", "#/components/schemas/CreateInvitationResponse"), ...errorResponsesFor([400, 401, 403, 404, 409]) },
      },
    },
    "/companies/invitations/{id}/revoke": {
      post: {
        tags: ["Invitations"],
        security: bearerSecurity,
        summary: "Revoke a pending company invitation (system administrator only)",
        parameters: [idParam("id", "Invitation ID")],
        responses: { 200: response("Invitation revoked successfully."), ...errorResponsesFor([400, 401, 403, 404, 409]) },
      },
    },
    "/companies/{id}": {
      get: {
        tags: ["Companies"],
        security: bearerSecurity,
        summary: "Get company by ID (system administrator only)",
        parameters: [idParam("id", "Company ID")],
        responses: { 200: response("Company fetched successfully."), ...errorResponsesFor([400, 401, 403, 404]) },
      },
    },
    "/companies/{id}/approve": {
      patch: {
        tags: ["Companies"],
        security: bearerSecurity,
        summary: "Approve a PENDING or SUSPENDED company (system administrator only)",
        parameters: [idParam("id", "Company ID")],
        responses: { 200: response("Company approved successfully."), ...errorResponsesFor([400, 401, 403, 404, 409]) },
      },
    },
    "/companies/{id}/suspend": {
      patch: {
        tags: ["Companies"],
        security: bearerSecurity,
        summary: "Suspend a PENDING or APPROVED company and revoke its pending invitations (system administrator only)",
        parameters: [idParam("id", "Company ID")],
        responses: { 200: response("Company suspended successfully."), ...errorResponsesFor([400, 401, 403, 404, 409]) },
      },
    },
    "/companies/{id}/members": {
      get: {
        tags: ["Companies"],
        security: bearerSecurity,
        summary: "List active members of a company (system administrator only)",
        parameters: [idParam("id", "Company ID")],
        responses: { 200: response("Company members fetched successfully."), ...errorResponsesFor([400, 401, 403, 404]) },
      },
    },
    "/companies/{id}/invitations": {
      get: {
        tags: ["Invitations"],
        security: bearerSecurity,
        summary: "List invitations for a company (system administrator only)",
        parameters: [idParam("id", "Company ID"), ...paginationQueryParams],
        responses: { 200: response("Company invitations fetched successfully.", "#/components/schemas/InvitationListResponse"), ...errorResponsesFor([400, 401, 403, 404]) },
      },
      post: {
        tags: ["Invitations"],
        security: bearerSecurity,
        summary: "Invite a user to this company (system administrator only; company must be APPROVED)",
        parameters: [idParam("id", "Company ID")],
        requestBody: jsonBody("#/components/schemas/CreateInvitationInput"),
        responses: { 201: response("Invitation created successfully with one-time plaintext token.", "#/components/schemas/CreateInvitationResponse"), ...errorResponsesFor([400, 401, 403, 404, 409]) },
      },
    },
    "/invitations": {
      get: {
        tags: ["Invitations"],
        security: bearerSecurity,
        summary: "List all invitations (system administrator only)",
        parameters: [
          ...paginationQueryParams,
          { in: "query", name: "status", schema: { type: "string", enum: ["PENDING", "ACCEPTED", "EXPIRED", "REVOKED"] } },
          { in: "query", name: "company_id", schema: { type: "integer" } },
        ],
        responses: { 200: response("Invitations fetched successfully.", "#/components/schemas/InvitationListResponse"), ...errorResponsesFor([400, 401, 403, 404]) },
      },
      post: {
        tags: ["Invitations"],
        security: bearerSecurity,
        summary: "Create a company invitation (system administrator only)",
        requestBody: jsonBody("#/components/schemas/CreateInvitationInput"),
        responses: { 201: response("Invitation created successfully with one-time plaintext token.", "#/components/schemas/CreateInvitationResponse"), ...errorResponsesFor([400, 401, 403, 404, 409]) },
      },
    },
    "/invitations/{id}": {
      get: {
        tags: ["Invitations"],
        security: bearerSecurity,
        summary: "Get invitation by ID (system administrator only)",
        parameters: [idParam("id", "Invitation ID")],
        responses: { 200: response("Invitation fetched successfully."), ...errorResponsesFor([400, 401, 403, 404]) },
      },
      delete: {
        tags: ["Invitations"],
        security: bearerSecurity,
        summary: "Revoke a pending invitation by ID (system administrator only)",
        parameters: [idParam("id", "Invitation ID")],
        responses: { 200: response("Invitation revoked successfully."), ...errorResponsesFor([400, 401, 403, 404, 409]) },
      },
    },
    "/invitations/{id}/revoke": {
      post: {
        tags: ["Invitations"],
        security: bearerSecurity,
        summary: "Revoke a pending invitation (system administrator only)",
        parameters: [idParam("id", "Invitation ID")],
        responses: { 200: response("Invitation revoked successfully."), ...errorResponsesFor([400, 401, 403, 404, 409]) },
      },
      patch: {
        tags: ["Invitations"],
        security: bearerSecurity,
        summary: "Revoke a pending invitation (system administrator only)",
        parameters: [idParam("id", "Invitation ID")],
        responses: { 200: response("Invitation revoked successfully."), ...errorResponsesFor([400, 401, 403, 404, 409]) },
      },
    },
  },
};

export default companyAdminDoc;
