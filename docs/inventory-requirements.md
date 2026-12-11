# Wamma Construction Inventory Management System (IMS)
## Inventory Requirements Document

**Module:** Inventory and Material Management  
**Assigned Role:** Member 6  
**Branch:** `feature/inventory-reporting-foundation`  
**Project:** Wamma Construction IMS

### 1. Introduction

The Inventory and Material Management module is responsible for managing construction materials across warehouses and construction sites.

It helps construction managers monitor available materials, track material usage, record stock movements, and identify materials that need restocking.

### 2. Objectives

- Maintain accurate records of construction materials.
- Monitor available material quantities.
- Track incoming and outgoing materials.
- Monitor stock levels and identify shortages.
- Track material distribution across locations.
- Provide inventory information for management decisions.

### 3. Functional Requirements

**FR-01: Material Registration**
- The system shall allow authorized users to register new materials.
- Each material shall have a unique identifier.
- Users shall provide material name, quantity, unit, location, and minimum stock level.

**FR-02: View Materials**
- The system shall display all registered materials.
- Users shall be able to search and filter materials.
- Users shall view material quantities and storage locations.

**FR-03: Update Materials**
- Authorized users shall update material information.
- The system shall maintain accurate material records.

**FR-04: Stock In**
- Users shall record newly received materials.
- The system shall increase the available stock quantity.
- Each stock-in transaction shall record its date, quantity, and responsible user.

**FR-05: Stock Out**
- Users shall record materials issued for construction activities.
- The system shall decrease the available stock quantity.
- The system shall prevent issuing more materials than are available.

**FR-06: Stock Movement**
- The system shall maintain records of incoming and outgoing materials.
- Each movement shall include material, quantity, movement type, date, location, and responsible user.

**FR-07: Low Stock Monitoring**
- The system shall compare available quantities with minimum stock levels.
- The system shall identify materials that have reached or fallen below their minimum stock level.

**FR-08: Inventory Reports**
- The system shall provide inventory and stock movement information for management.

### 4. Material Information Requirements

Each material should contain:

| Field | Description |
|---|---|
| Material ID | Unique identifier |
| Material Name | Name of construction material |
| Quantity | Available stock |
| Unit | kg, bags, pieces, m³, etc. |
| Location | Warehouse or construction site |
| Minimum Stock Level | Minimum acceptable quantity |
| Created At | Registration date |
| Updated At | Last update date |

### 5. Stock Movement Workflow

**Stock In:**
1. User receives construction materials.
2. User selects the material.
3. User enters the received quantity.
4. System increases available stock.
5. System records the transaction.

**Stock Out:**
1. User requests materials for construction activities.
2. User selects the material.
3. User enters the required quantity and destination.
4. System checks available stock.
5. System decreases available stock.
6. System records the transaction.

**Stock Transfer:**
1. User selects the material and source location.
2. User enters the destination location and quantity.
3. System checks available stock.
4. System records the transfer.
5. System updates quantities at both locations.

### 6. Reporting Requirements

The module should support the following reports:

- Current Inventory Report.
- Low Stock Report.
- Stock In Report.
- Stock Out Report.
- Material Usage Report.
- Stock Movement History.
- Inventory by Location Report.

Reports should support filtering by material, location, and date range where applicable.

### 7. Non-Functional Requirements

- **Security:** Only authorized users can manage inventory.
- **Accuracy:** Stock quantities must remain consistent with recorded transactions.
- **Usability:** Interfaces should be simple and understandable.
- **Performance:** Inventory lists and reports should load efficiently.
- **Traceability:** Every stock movement should be recorded for auditing.
- **Reliability:** Stock updates should be transactional to prevent inconsistent quantities.

### 8. Scope of Week 1

Week 1 focuses on:
- Identifying inventory requirements.
- Defining material information fields.
- Designing stock movement workflows.
- Identifying management reports.
- Preparing initial inventory and reporting interfaces.

A complete inventory transaction engine and reporting implementation are outside the initial Week 1 scope.

### 9. Expected Deliverables

1. Inventory Requirements Document.
2. Material Data Model Proposal.
3. Reporting Requirements.
4. Initial Inventory Interface Structure.
5. Initial Reports Interface Structure.

### 10. Conclusion

The Inventory and Material Management module will provide a structured way to manage construction materials, monitor stock availability, track material usage, and support construction management decisions.