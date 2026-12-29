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
  409: { description: "Conflict / business rule violation", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
};

export const materialRequestsProcurementDoc = {
  tags: [
    { name: "Material Requests", description: "Material request submission, review, approval, and audit logs" },
    { name: "Suppliers", description: "Supplier CRUD for procurement" },
    { name: "Purchase Orders", description: "Purchase orders created from approved material requests and status tracking" },
  ],
  schemas: {
    MaterialRequestItem: {
      type: "object",
      properties: {
        id: { type: "integer", example: 10 },
        request_id: { type: "integer", example: 3 },
        material_id: { type: "integer", example: 11 },
        material_name: { type: "string", example: "Cement" },
        sku: { type: "string", nullable: true, example: "CEM-001" },
        unit: { type: "string", nullable: true, example: "bag" },
        quantity_requested: { type: "number", example: 50 },
        quantity_approved: { type: "number", nullable: true, example: 40 },
        notes: { type: "string", nullable: true },
      },
    },
    MaterialRequest: {
      type: "object",
      properties: {
        id: { type: "integer", example: 3 },
        company_id: { type: "integer", example: 1 },
        project_id: { type: "integer", example: 2 },
        project_name: { type: "string", example: "Bole Commercial Complex" },
        requested_by: { type: "integer", example: 7 },
        status: { type: "string", enum: ["pending", "approved", "rejected"], example: "pending" },
        needed_by: { type: "string", format: "date", nullable: true, example: "2026-02-01" },
        notes: { type: "string", nullable: true },
        reviewed_by: { type: "integer", nullable: true },
        review_comment: { type: "string", nullable: true },
        reviewed_at: { type: "string", format: "date-time", nullable: true },
        created_at: { type: "string", format: "date-time" },
        updated_at: { type: "string", format: "date-time" },
        items: { type: "array", items: { $ref: "#/components/schemas/MaterialRequestItem" } },
      },
    },
    MaterialRequestLog: {
      type: "object",
      properties: {
        id: { type: "integer", example: 1 },
        company_id: { type: "integer", example: 1 },
        request_id: { type: "integer", example: 3 },
        action: { type: "string", example: "submitted" },
        from_status: { type: "string", nullable: true, example: null },
        to_status: { type: "string", nullable: true, example: "pending" },
        actor_id: { type: "integer", nullable: true, example: 7 },
        actor_name: { type: "string", nullable: true, example: "Abebe Kebede" },
        comment: { type: "string", nullable: true },
        created_at: { type: "string", format: "date-time" },
      },
    },
    SubmitMaterialRequestInput: {
      type: "object",
      required: ["project_id", "items"],
      properties: {
        project_id: { type: "integer", example: 2 },
        needed_by: { type: "string", format: "date", nullable: true, example: "2026-02-01" },
        notes: { type: "string", nullable: true, example: "Needed for foundation pour" },
        items: {
          type: "array",
          minItems: 1,
          items: {
            type: "object",
            required: ["material_id", "quantity_requested"],
            properties: {
              material_id: { type: "integer", example: 11 },
              quantity_requested: { type: "number", minimum: 0.0001, example: 50 },
              notes: { type: "string", nullable: true },
            },
          },
        },
      },
    },
    DecideMaterialRequestInput: {
      type: "object",
      properties: {
        review_comment: { type: "string", nullable: true, example: "Approved for phase 1" },
        items: {
          type: "array",
          description: "Optional per-item approved quantities (approve only). Omitted items default to requested quantity.",
          items: {
            type: "object",
            required: ["id", "quantity_approved"],
            properties: {
              id: { type: "integer", description: "Material request item ID", example: 10 },
              quantity_approved: { type: "number", minimum: 0, example: 40 },
            },
          },
        },
      },
    },
    Supplier: {
      type: "object",
      properties: {
        id: { type: "integer", example: 5 },
        company_id: { type: "integer", example: 1 },
        name: { type: "string", example: "Steel Suppliers PLC" },
        contact_person: { type: "string", nullable: true, example: "Hanna" },
        email: { type: "string", format: "email", nullable: true },
        phone: { type: "string", nullable: true },
        address: { type: "string", nullable: true },
        created_at: { type: "string", format: "date-time" },
      },
    },
    SupplierInput: {
      type: "object",
      required: ["name"],
      properties: {
        name: { type: "string", example: "Steel Suppliers PLC" },
        contact_person: { type: "string", nullable: true },
        email: { type: "string", format: "email", nullable: true },
        phone: { type: "string", nullable: true },
        address: { type: "string", nullable: true },
      },
    },
    PurchaseOrderItem: {
      type: "object",
      properties: {
        id: { type: "integer", example: 1 },
        purchase_order_id: { type: "integer", example: 9 },
        material_id: { type: "integer", example: 11 },
        material_name: { type: "string", example: "Cement" },
        sku: { type: "string", nullable: true },
        unit: { type: "string", nullable: true },
        quantity: { type: "number", example: 40 },
        unit_price: { type: "number", example: 12.5 },
      },
    },
    PurchaseOrder: {
      type: "object",
      properties: {
        id: { type: "integer", example: 9 },
        company_id: { type: "integer", example: 1 },
        request_id: { type: "integer", nullable: true, example: 3 },
        supplier_id: { type: "integer", example: 5 },
        supplier_name: { type: "string", example: "Steel Suppliers PLC" },
        created_by: { type: "integer", nullable: true },
        order_date: { type: "string", format: "date", nullable: true },
        status: { type: "string", enum: ["created", "confirmed", "delivered", "cancelled"], example: "created" },
        total_amount: { type: "number", example: 500 },
        notes: { type: "string", nullable: true },
        created_at: { type: "string", format: "date-time" },
        updated_at: { type: "string", format: "date-time" },
        items: { type: "array", items: { $ref: "#/components/schemas/PurchaseOrderItem" } },
      },
    },
    CreatePurchaseOrderInput: {
      type: "object",
      required: ["supplier_id"],
      properties: {
        supplier_id: { type: "integer", example: 5 },
        request_id: { type: "integer", nullable: true, description: "Approved material request ID. When provided, backend derives items/quantities from the approved request (reviewer quantities) and supports split POs by remaining quantity.", example: 3 },
        order_date: { type: "string", format: "date", nullable: true },
        notes: { type: "string", nullable: true },
        items: {
          type: "array",
          description: "Optional for request-based POs (used as quantity/price overrides per material). Required for manual POs without request_id.",
          items: {
            type: "object",
            required: ["material_id", "quantity"],
            properties: {
              material_id: { type: "integer", example: 11 },
              quantity: { type: "number", minimum: 0.0001, example: 40 },
              unit_price: { type: "number", minimum: 0, example: 12.5 },
            },
          },
        },
      },
    },
    UpdatePurchaseOrderStatusInput: {
      type: "object",
      required: ["status"],
      properties: {
        status: { type: "string", enum: ["created", "confirmed", "delivered", "cancelled"], example: "confirmed" },
      },
    },
  },
  paths: {
    "/material-requests": {
      get: {
        tags: ["Material Requests"],
        security: bearerSecurity,
        summary: "List material requests (company-scoped; workers limited to own requests)",
        parameters: [
          ...paginationQueryParams,
          { in: "query", name: "projectId", schema: { type: "integer" }, description: "Filter by project" },
          { in: "query", name: "status", schema: { type: "string", enum: ["pending", "approved", "rejected"] } },
        ],
        responses: { 200: { description: "Material request list" }, 401: errorResponses[401], 403: errorResponses[403] },
      },
      post: {
        tags: ["Material Requests"],
        security: bearerSecurity,
        summary: "Submit a material request (requests:submit or inventory:submit)",
        requestBody: jsonBody("#/components/schemas/SubmitMaterialRequestInput"),
        responses: { 201: { description: "Material request submitted" }, 400: errorResponses[400], 401: errorResponses[401], 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    "/material-requests/{id}": {
      get: {
        tags: ["Material Requests"],
        security: bearerSecurity,
        summary: "Get material request by ID (includes items)",
        parameters: [idParam("id", "Material request ID")],
        responses: { 200: { description: "Material request details" }, 401: errorResponses[401], 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    "/material-requests/{id}/logs": {
      get: {
        tags: ["Material Requests"],
        security: bearerSecurity,
        summary: "Get material request audit logs",
        parameters: [idParam("id", "Material request ID")],
        responses: { 200: { description: "Material request logs" }, 401: errorResponses[401], 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    "/material-requests/{id}/approve": {
      post: {
        tags: ["Material Requests"],
        security: bearerSecurity,
        summary: "Approve a pending material request (requests:approve; cannot self-approve; locked after decision)",
        parameters: [idParam("id", "Material request ID")],
        requestBody: jsonBody("#/components/schemas/DecideMaterialRequestInput"),
        responses: { 200: { description: "Material request approved" }, 400: errorResponses[400], 401: errorResponses[401], 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    "/material-requests/{id}/reject": {
      post: {
        tags: ["Material Requests"],
        security: bearerSecurity,
        summary: "Reject a pending material request (requests:approve; cannot self-reject; locked after decision)",
        parameters: [idParam("id", "Material request ID")],
        requestBody: jsonBody("#/components/schemas/DecideMaterialRequestInput"),
        responses: { 200: { description: "Material request rejected" }, 400: errorResponses[400], 401: errorResponses[401], 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    "/suppliers": {
      get: {
        tags: ["Suppliers"],
        security: bearerSecurity,
        summary: "List suppliers",
        parameters: [
          ...paginationQueryParams,
          { in: "query", name: "search", schema: { type: "string" }, description: "Search by name, contact person, or email" },
        ],
        responses: { 200: { description: "Supplier list" }, 401: errorResponses[401], 403: errorResponses[403] },
      },
      post: {
        tags: ["Suppliers"],
        security: bearerSecurity,
        summary: "Create supplier (inventory:manage)",
        requestBody: jsonBody("#/components/schemas/SupplierInput"),
        responses: { 201: { description: "Supplier created" }, 400: errorResponses[400], 401: errorResponses[401], 403: errorResponses[403] },
      },
    },
    "/suppliers/{id}": {
      get: {
        tags: ["Suppliers"],
        security: bearerSecurity,
        summary: "Get supplier by ID",
        parameters: [idParam("id", "Supplier ID")],
        responses: { 200: { description: "Supplier details" }, 401: errorResponses[401], 403: errorResponses[403], 404: errorResponses[404] },
      },
      put: {
        tags: ["Suppliers"],
        security: bearerSecurity,
        summary: "Update supplier (inventory:manage)",
        parameters: [idParam("id", "Supplier ID")],
        requestBody: jsonBody("#/components/schemas/SupplierInput"),
        responses: { 200: { description: "Supplier updated" }, 400: errorResponses[400], 401: errorResponses[401], 403: errorResponses[403], 404: errorResponses[404] },
      },
      delete: {
        tags: ["Suppliers"],
        security: bearerSecurity,
        summary: "Delete supplier (inventory:manage)",
        parameters: [idParam("id", "Supplier ID")],
        responses: { 200: { description: "Supplier deleted" }, 401: errorResponses[401], 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    "/purchase-orders": {
      get: {
        tags: ["Purchase Orders"],
        security: bearerSecurity,
        summary: "List purchase orders",
        parameters: [
          ...paginationQueryParams,
          { in: "query", name: "status", schema: { type: "string", enum: ["created", "confirmed", "delivered", "cancelled"] } },
          { in: "query", name: "supplierId", schema: { type: "integer" } },
        ],
        responses: { 200: { description: "Purchase order list" }, 401: errorResponses[401], 403: errorResponses[403] },
      },
      post: {
        tags: ["Purchase Orders"],
        security: bearerSecurity,
        summary: "Create purchase order (inventory:manage). When request_id is provided, items are derived from the approved request.",
        requestBody: jsonBody("#/components/schemas/CreatePurchaseOrderInput"),
        responses: { 201: { description: "Purchase order created" }, 400: errorResponses[400], 401: errorResponses[401], 403: errorResponses[403], 404: errorResponses[404], 409: errorResponses[409] },
      },
    },
    "/purchase-orders/{id}": {
      get: {
        tags: ["Purchase Orders"],
        security: bearerSecurity,
        summary: "Get purchase order by ID (includes items)",
        parameters: [idParam("id", "Purchase order ID")],
        responses: { 200: { description: "Purchase order details" }, 401: errorResponses[401], 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
    "/purchase-orders/{id}/status": {
      patch: {
        tags: ["Purchase Orders"],
        security: bearerSecurity,
        summary: "Update purchase order status (inventory:manage). Valid transitions: created->confirmed/cancelled, confirmed->delivered/cancelled. Delivered increments stock and records stock movements.",
        parameters: [idParam("id", "Purchase order ID")],
        requestBody: jsonBody("#/components/schemas/UpdatePurchaseOrderStatusInput"),
        responses: { 200: { description: "Purchase order status updated" }, 400: errorResponses[400], 401: errorResponses[401], 403: errorResponses[403], 404: errorResponses[404] },
      },
    },
  },
};

export default materialRequestsProcurementDoc;
