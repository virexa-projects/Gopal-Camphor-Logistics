/**
 * Mock Users Dataset for Gopal Camphor Logistics (Rule 1, Rule 9)
 * Covers all roles: admin, marketing, shop, agency, account
 * Default password for all seeded users: "Password@123"
 */

export interface MockUser {
  staffId: string;
  name: string;
  phone: string;
  role: "admin" | "marketing" | "shop" | "agency" | "account";
  address: string;
  status: "active" | "inactive";
}

export const MOCK_USERS: MockUser[] = [
  {
    staffId: "EMP-1001",
    name: "Sivabalan M (System Admin)",
    phone: "+919080256542",
    role: "admin",
    address: "Coimbatore Head Office, Tamil Nadu",
    status: "active",
  },
  {
    staffId: "EMP-1002",
    name: "Ragu Admin",
    phone: "9876543210",
    role: "admin",
    address: "Trichy Road, Coimbatore, Tamil Nadu",
    status: "active",
  },
  {
    staffId: "EMP-1003",
    name: "Ramesh Kumar",
    phone: "9876543211",
    role: "marketing",
    address: "Gandhipuram, Coimbatore, Tamil Nadu",
    status: "active",
  },
  {
    staffId: "EMP-1004",
    name: "Priya Sundaram",
    phone: "9876543212",
    role: "marketing",
    address: "T. Nagar, Chennai, Tamil Nadu",
    status: "active",
  },
  {
    staffId: "EMP-1005",
    name: "Anand Shop Operations",
    phone: "9876543213",
    role: "shop",
    address: "Simmakkal, Madurai, Tamil Nadu",
    status: "active",
  },
  {
    staffId: "EMP-1006",
    name: "Murugan Agency Distributor",
    phone: "9876543214",
    role: "agency",
    address: "Avinashi Road, Tiruppur, Tamil Nadu",
    status: "active",
  },
  {
    staffId: "EMP-1007",
    name: "Lakshmi Accounts Lead",
    phone: "9876543215",
    role: "account",
    address: "Fairlands, Salem, Tamil Nadu",
    status: "active",
  },
];
