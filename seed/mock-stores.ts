/**
 * Mock Stores Dataset for Gopal Camphor Logistics (Rule 1, Rule 9)
 * Types: strictly "retail" | "store"
 * Covers multiple districts across southern states
 */

export interface MockStore {
  name: string;
  code: string;
  city: string;
  state: string;
  area: string;
  district: string;
  address: string;
  contactPhone: string;
  type: "retail" | "store";
  status: "active" | "inactive";
}

export const MOCK_STORES: MockStore[] = [
  {
    name: "DMart Peelamedu",
    code: "STR-1001",
    city: "Coimbatore",
    state: "Tamil Nadu",
    area: "Peelamedu",
    district: "Coimbatore",
    address: "Avinashi Road, Near PSG Tech, Peelamedu, Coimbatore - 641004",
    contactPhone: "98765 11001",
    type: "store",
    status: "active",
  },
  {
    name: "Reliance Smart Bazaar",
    code: "STR-1002",
    city: "Chennai",
    state: "Tamil Nadu",
    area: "Velachery",
    district: "Chennai",
    address: "100 Feet Bypass Road, Velachery, Chennai - 600042",
    contactPhone: "98765 11002",
    type: "store",
    status: "active",
  },
  {
    name: "Sri Krishna Pooja Stores",
    code: "STR-1003",
    city: "Madurai",
    state: "Tamil Nadu",
    area: "Meenakshi Bazaar",
    district: "Madurai",
    address: "East Chithirai Street, Meenakshi Amman Temple Zone, Madurai - 625001",
    contactPhone: "98765 11003",
    type: "retail",
    status: "active",
  },
  {
    name: "Saravana Supermarket",
    code: "STR-1004",
    city: "Tiruppur",
    state: "Tamil Nadu",
    area: "Tiruppur North",
    district: "Tiruppur",
    address: "Kumaran Road, Near Railway Station, Tiruppur - 641601",
    contactPhone: "98765 11004",
    type: "retail",
    status: "active",
  },
  {
    name: "Nilgiris Supermarket",
    code: "STR-1005",
    city: "Bengaluru",
    state: "Karnataka",
    area: "Indiranagar",
    district: "Bengaluru Urban",
    address: "100 Feet Road, HAL 2nd Stage, Indiranagar, Bengaluru - 560038",
    contactPhone: "98765 11005",
    type: "store",
    status: "active",
  },
  {
    name: "Malabar Pooja Mart",
    code: "STR-1006",
    city: "Kochi",
    state: "Kerala",
    area: "Edappally",
    district: "Ernakulam",
    address: "Toll Junction, Edappally, Kochi - 682024",
    contactPhone: "98765 11006",
    type: "retail",
    status: "active",
  },
  {
    name: "Sri Venkateswara Stores",
    code: "STR-1007",
    city: "Tirupati",
    state: "Andhra Pradesh",
    area: "Balaji Colony",
    district: "Chittoor",
    address: "Bhavani Nagar Main Road, Tirupati - 517501",
    contactPhone: "98765 11007",
    type: "retail",
    status: "active",
  },
  {
    name: "Jio Mart Wholesale",
    code: "STR-1008",
    city: "Salem",
    state: "Tamil Nadu",
    area: "Fairlands",
    district: "Salem",
    address: "Brindavan Road, Fairlands, Salem - 636016",
    contactPhone: "98765 11008",
    type: "store",
    status: "active",
  },
  {
    name: "Kovai Murugan Retail",
    code: "STR-1009",
    city: "Coimbatore",
    state: "Tamil Nadu",
    area: "Gandhipuram",
    district: "Coimbatore",
    address: "Cross Cut Road, Gandhipuram, Coimbatore - 641012",
    contactPhone: "98765 11009",
    type: "retail",
    status: "active",
  },
  {
    name: "Cauvery Pooja Emporium",
    code: "STR-1010",
    city: "Tiruchirappalli",
    state: "Tamil Nadu",
    area: "Srirangam",
    district: "Tiruchirappalli",
    address: "South Chithra Street, Srirangam, Trichy - 620006",
    contactPhone: "98765 11010",
    type: "retail",
    status: "active",
  },
];
