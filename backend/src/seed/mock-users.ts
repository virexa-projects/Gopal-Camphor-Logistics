/**
 * Mock Users & Profiles Dataset for Gopal Camphor Logistics (Rule 1, Rule 9)
 * Roles: admin, marketing, shop, agency, account
 * Default password: Password@123
 */

export interface MockUser {
  staffId: string;
  name: string;
  phone: string;
  role: "admin" | "marketing" | "shop" | "agency" | "account";
  email: string;
  companyName: string;
  gstin: string;
  tagline: string;
  address: string;
  state?: string;
  district?: string;
  status: "active" | "inactive";
}

export const MOCK_USERS: MockUser[] = [
  {
    staffId: "EMP-001",
    name: "Sivabalan M (System Admin)",
    phone: "+919080256542",
    role: "admin",
    email: "sivabalan@gopalkarpooram.com",
    companyName: "Gopal Camphor Logistics",
    gstin: "33AABCG1234F1Z5",
    tagline: "Divine Camphor & Sacred Pooja Essentials",
    address: "Coimbatore Head Office, Tamil Nadu",
    status: "active",
  },
  {
    staffId: "EMP-002",
    name: "Ragu Admin",
    phone: "9876543210",
    role: "admin",
    email: "admin@gopalkarpooram.com",
    companyName: "Gopal Karpooram",
    gstin: "33AABCG1234F1Z5",
    tagline: "Divine Camphor & Sacred Pooja Essentials",
    address: "Trichy Road, Coimbatore, Tamil Nadu",
    status: "active",
  },
  {
    staffId: "EMP-003",
    name: "Ramesh Kumar",
    phone: "9876543211",
    role: "marketing",
    email: "ramesh@gopalkarpooram.com",
    companyName: "Gopal Karpooram",
    gstin: "33AABCG1234F1Z5",
    tagline: "Field Sales & Marketing",
    address: "Gandhipuram, Coimbatore, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Coimbatore",
    status: "active",
  },
  {
    staffId: "EMP-004",
    name: "Priya Sundaram",
    phone: "9876543212",
    role: "marketing",
    email: "priya@gopalkarpooram.com",
    companyName: "Gopal Karpooram",
    gstin: "33AABCG1234F1Z5",
    tagline: "Field Sales & Marketing",
    address: "T. Nagar, Chennai, Tamil Nadu",
    state: "Tamil Nadu",
    district: "Chennai",
    status: "active",
  },
  {
    staffId: "EMP-005",
    name: "Anand Shop Operations",
    phone: "9876543213",
    role: "shop",
    email: "anand.shop@gopalkarpooram.com",
    companyName: "Gopal Karpooram Outlet",
    gstin: "33AABCG1234F1Z5",
    tagline: "Store & Agency Operations",
    address: "Simmakkal, Madurai, Tamil Nadu",
    status: "active",
  },
  {
    staffId: "EMP-006",
    name: "Murugan Agency Distributor",
    phone: "9876543214",
    role: "agency",
    email: "murugan.agency@gopalkarpooram.com",
    companyName: "Sri Murugan Pooja Agency",
    gstin: "33AABCG1234F1Z5",
    tagline: "Authorized Regional Wholesaler",
    address: "Shevapet, Salem, Tamil Nadu",
    status: "active",
  },
  {
    staffId: "EMP-007",
    name: "Kavitha Accounts Manager",
    phone: "9876543215",
    role: "account",
    email: "kavitha.accounts@gopalkarpooram.com",
    companyName: "Gopal Karpooram Accounts",
    gstin: "33AABCG1234F1Z5",
    tagline: "Financial Audits & Invoicing",
    address: "Thillai Nagar, Tiruchirappalli, Tamil Nadu",
    status: "active",
  },
];
