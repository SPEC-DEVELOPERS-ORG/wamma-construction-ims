export const ACTIVE_COMPANY = {
  id: 'comp-wamma',
  name: 'Wamma Construction',
  code: 'WCIMS',
};

export const MOCK_USERS = [
  {
    id: 'usr-eng-1',
    name: 'Abebe Bikila',
    role: 'Site Engineer',
    canApprove: false,
    department: 'Field Operations',
    company_id: 'comp-wamma',
    company_name: 'Wamma Construction',
  },
  {
    id: 'usr-mgr-1',
    name: 'Mekdes Tadesse',
    role: 'Department Manager',
    canApprove: true,
    department: 'Procurement & Engineering',
    company_id: 'comp-wamma',
    company_name: 'Wamma Construction',
  },
  {
    id: 'usr-gm-1',
    name: 'Dawit Kebede',
    role: 'General Manager',
    canApprove: true,
    department: 'Executive Management',
    company_id: 'comp-wamma',
    company_name: 'Wamma Construction',
  },
];

export const MATERIAL_UNITS = [
  'bags',
  'tons',
  'kg',
  'pieces',
  'm³',
  'm²',
  'meters',
  'liters',
  'bundles',
];

export const MOCK_PROJECTS = [
  {
    id: 'proj-wamma-01',
    company_id: 'comp-wamma',
    name: 'Jimma Commercial Plaza',
    location: 'Jimma',
    status: 'Active',
  },
  {
    id: 'proj-wamma-02',
    company_id: 'comp-wamma',
    name: 'Addis–Adama Road Rehabilitation',
    location: 'Oromia Corridor',
    status: 'Active',
  },
  {
    id: 'proj-wamma-03',
    company_id: 'comp-wamma',
    name: 'Bole Mixed-Use Tower',
    location: 'Addis Ababa',
    status: 'Active',
  },
  // External tenant project used to verify strict multi-tenant isolation
  {
    id: 'proj-other-01',
    company_id: 'comp-horizon',
    name: 'Horizon Industrial Warehouse',
    location: 'Hawassa',
    status: 'Active',
  },
];

export const INITIAL_REQUESTS = [
  {
    id: 'MR-2026-001',
    company_id: 'comp-wamma',
    project_id: 'proj-wamma-01',
    project_name: 'Jimma Commercial Plaza',
    requester_id: 'usr-eng-1',
    requester_name: 'Abebe Bikila',
    requester_role: 'Site Engineer',
    description:
      'Foundation slab pouring scheduled for Block B next week. Urgent batch needed to maintain pour schedule.',
    items: [
      { id: 'item-101', materialName: 'OPC Portland Cement (50kg)', quantity: 250, unit: 'bags' },
      { id: 'item-102', materialName: '16mm Deformed Rebar', quantity: 4.5, unit: 'tons' },
      { id: 'item-103', materialName: 'Washed River Sand', quantity: 36, unit: 'm³' },
    ],
    status: 'Pending',
    created_at: '2026-12-11T09:15:00Z',
    decided_by: null,
    decided_by_name: null,
    decided_at: null,
    comment: null,
  },
  {
    id: 'MR-2026-002',
    company_id: 'comp-wamma',
    project_id: 'proj-wamma-03',
    project_name: 'Bole Mixed-Use Tower',
    requester_id: 'usr-mgr-1',
    requester_name: 'Mekdes Tadesse',
    requester_role: 'Department Manager',
    description:
      'Safety scaffolding and formwork accessories for 4th floor perimeter decking.',
    items: [
      { id: 'item-201', materialName: 'Steel Scaffolding Pipes (6m)', quantity: 120, unit: 'pieces' },
      { id: 'item-202', materialName: 'Marine Plywood Formwork (18mm)', quantity: 60, unit: 'pieces' },
    ],
    status: 'Pending',
    created_at: '2026-12-11T14:40:00Z',
    decided_by: null,
    decided_by_name: null,
    decided_at: null,
    comment: null,
  },
  {
    id: 'MR-2026-003',
    company_id: 'comp-wamma',
    project_id: 'proj-wamma-02',
    project_name: 'Addis–Adama Road Rehabilitation',
    requester_id: 'usr-eng-1',
    requester_name: 'Abebe Bikila',
    requester_role: 'Site Engineer',
    description:
      'Sub-base drainage culvert installation materials for KM 14–18 section.',
    items: [
      { id: 'item-301', materialName: 'Precast Concrete Culvert Pipes (900mm)', quantity: 24, unit: 'pieces' },
      { id: 'item-302', materialName: 'Crushed Basalt Aggregate (0-20mm)', quantity: 55, unit: 'm³' },
    ],
    status: 'Approved',
    created_at: '2026-12-08T10:05:00Z',
    decided_by: 'usr-mgr-1',
    decided_by_name: 'Mekdes Tadesse (Department Manager)',
    decided_at: '2026-12-08T15:30:00Z',
    comment: 'Approved for immediate procurement. Coordinate delivery with site storekeeper.',
  },
  {
    id: 'MR-2026-004',
    company_id: 'comp-wamma',
    project_id: 'proj-wamma-01',
    project_name: 'Jimma Commercial Plaza',
    requester_id: 'usr-eng-1',
    requester_name: 'Abebe Bikila',
    requester_role: 'Site Engineer',
    description:
      'Decorative exterior aluminum cladding panels requested ahead of structural framing.',
    items: [
      { id: 'item-401', materialName: 'Aluminum Composite Cladding Panels', quantity: 180, unit: 'm²' },
    ],
    status: 'Rejected',
    created_at: '2026-12-06T08:20:00Z',
    decided_by: 'usr-gm-1',
    decided_by_name: 'Dawit Kebede (General Manager)',
    decided_at: '2026-12-06T16:10:00Z',
    comment: 'Deferred to Phase 2 finishing milestone; structural glazing specs not finalized yet.',
  },
  // External tenant record used to verify multi-tenant isolation (must never appear for comp-wamma)
  {
    id: 'MR-EXT-999',
    company_id: 'comp-horizon',
    project_id: 'proj-other-01',
    project_name: 'Horizon Industrial Warehouse',
    requester_id: 'usr-ext-1',
    requester_name: 'Samuel Bekele',
    requester_role: 'Site Engineer',
    description: 'External tenant roof truss steel beams (must be hidden from Wamma users).',
    items: [
      { id: 'item-999', materialName: 'H-Beam Structural Steel', quantity: 12, unit: 'tons' },
    ],
    status: 'Pending',
    created_at: '2026-12-12T07:00:00Z',
    decided_by: null,
    decided_by_name: null,
    decided_at: null,
    comment: null,
  },
];
