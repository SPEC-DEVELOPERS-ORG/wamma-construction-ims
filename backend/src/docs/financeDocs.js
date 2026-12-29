const security = [{ bearerAuth: [] }];

const idParam = {
  in: "path",
  name: "id",
  required: true,
  schema: { type: "integer", minimum: 1 },
};

const query = (name, schema = { type: "integer" }) => ({ in: "query", name, schema });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });

const body = (name) => ({
  required: true,
  content: { "application/json": { schema: ref(name) } },
});

const error = (description) => ({
  description,
  content: { "application/json": { schema: ref("ErrorResponse") } },
});

const operation = (tag, summary, extra = {}, success = 200) => ({
  tags: [tag],
  summary,
  security,
  ...extra,
  responses: {
    [success]: { description: "Success" },
    401: error("Missing or invalid token"),
    403: error("Permission or company access denied"),
    ...extra.responses,
  },
});

const expenseStatus = { type: "string", enum: ["pending", "approved", "rejected", "paid"] };
const invoiceStatus = { type: "string", enum: ["draft", "issued", "paid", "overdue", "cancelled"] };
const amount = { type: "number", exclusiveMinimum: true, minimum: 0, example: 500 };
const date = { type: "string", format: "date", example: "2026-12-29" };

const expenseFields = {
  category: { type: "string", example: "Materials" },
  description: { type: "string", example: "Cement purchase" },
  amount,
  expense_date: date,
  status: expenseStatus,
};

const invoiceFields = {
  invoice_number: { type: "string", example: "INV-001" },
  amount,
  issue_date: date,
  due_date: date,
  status: invoiceStatus,
};

const projectId = { type: "integer", example: 1 };
const notFound = error("Record not found");
const invalid = error("Validation error");
const duplicate = error("Invoice number already exists");

const crud = (label, tag, createSchema, updateSchema, statusSchema, filters, createErrors, updateErrors) => ({
  collection: {
    get: operation(tag, `List ${label}s`, {
      parameters: [
        query("projectId"),
        ...filters,
        query("status", statusSchema),
        query("page"),
        query("limit"),
      ],
    }),
    post: operation(tag, `Create ${label}`, {
      requestBody: body(createSchema),
      responses: { 400: invalid, 404: error("Project not found for this company"), ...createErrors },
    }, 201),
  },
  item: {
    get: operation(tag, `Get ${label} by ID`, {
      parameters: [idParam],
      responses: { 404: notFound },
    }),
    put: operation(tag, `Update ${label}`, {
      parameters: [idParam],
      requestBody: body(updateSchema),
      responses: { 400: invalid, 404: notFound, ...updateErrors },
    }),
    delete: operation(tag, `Delete ${label}`, {
      parameters: [idParam],
      responses: { 404: notFound },
    }),
  },
});

const expenses = crud("expense", "Expenses", "ExpenseInput", "ExpenseUpdate", expenseStatus,
  [query("category", { type: "string" })], {}, {});
const invoices = crud("invoice", "Invoices", "InvoiceInput", "InvoiceUpdate", invoiceStatus,
  [], { 409: duplicate }, { 409: duplicate });

export const financeDocs = {
  tags: [
    { name: "Expenses", description: "Company project expenses" },
    { name: "Invoices", description: "Company project invoices" },
    { name: "Dashboard", description: "Company summary and finance figures" },
  ],
  schemas: {
    ExpenseInput: {
      type: "object",
      required: ["project_id", "category", "description", "amount"],
      properties: { project_id: projectId, ...expenseFields },
    },
    ExpenseUpdate: { type: "object", properties: expenseFields },
    InvoiceInput: {
      type: "object",
      required: ["invoice_number", "project_id", "amount", "due_date"],
      properties: { project_id: projectId, ...invoiceFields },
    },
    InvoiceUpdate: { type: "object", properties: invoiceFields },
  },
  paths: {
    "/finance/expenses": expenses.collection,
    "/finance/expenses/{id}": expenses.item,
    "/finance/invoices": invoices.collection,
    "/finance/invoices/{id}": invoices.item,
    "/dashboard/summary": { get: operation("Dashboard", "Get company summary") },
    "/dashboard/finance": { get: operation("Dashboard", "Get expense and invoice totals") },
    "/dashboard/operations": { get: operation("Dashboard", "Get low stock, pending requests and stock movements") },
  },
};

