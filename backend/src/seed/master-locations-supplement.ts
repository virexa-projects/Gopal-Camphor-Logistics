/**
 * Master Location Supplementary Dataset (Rule 1, Rule 2, Rule 9, Rule 10)
 * Modern 2026 administrative geography for India:
 * - 28 States and 8 Union Territories
 * - Modern 38 Tamil Nadu districts (including Chengalpattu, Tenkasi, Ranipet, Tirupathur, Kallakurichi, Mayiladuthurai)
 * - Detailed commercial hubs & neighborhoods for Chennai, Madurai, Coimbatore, Tiruppur, Salem, Trichy
 * - Modern Telangana districts (carved out of AP in 2014)
 * - Modern Ladakh districts (carved out of J&K in 2019)
 * - Bangalore, Kochi, Hyderabad, and major South Indian trade corridors.
 */

export interface LocationEntry {
  state: string;
  district: string;
  city: string;
}

/**
 * Standardize historical / census spelling variations to official modern names
 */
export const STATE_RENAME_MAP: Record<string, string> = {
  orissa: "Odisha",
  uttaranchal: "Uttarakhand",
  "pondicherry *": "Puducherry",
  pondicherry: "Puducherry",
  "delhi *": "Delhi",
  delhi: "Delhi",
  "chandigarh *": "Chandigarh",
  chandigarh: "Chandigarh",
  "daman & diu *": "Dadra and Nagar Haveli and Daman and Diu",
  "daman & diu": "Dadra and Nagar Haveli and Daman and Diu",
  "dadra & nagar haveli *": "Dadra and Nagar Haveli and Daman and Diu",
  "dadra & nagar haveli": "Dadra and Nagar Haveli and Daman and Diu",
  "andaman & nicobar islands *": "Andaman and Nicobar Islands",
  "andaman & nicobar islands": "Andaman and Nicobar Islands",
  "lakshadweep *": "Lakshadweep",
  lakshadweep: "Lakshadweep",
};

/**
 * Correct known typographical errors in legacy CSV district names
 */
export const DISTRICT_RENAME_MAP: Record<string, string> = {
  kapur: "Karur",
  toothukudi: "Thoothukudi",
  tiruvanamalai: "Tiruvannamalai",
  thiruvallur: "Tiruvallur",
  thiruvarur: "Tiruvarur",
  kanniyakumari: "Kanyakumari",
  rangareddi: "Rangareddy",
};

/**
 * Districts that were under Andhra Pradesh in the 2011 census but belong to Telangana today
 */
export const TELANGANA_DISTRICTS_LEGACY = new Set([
  "adilabad",
  "hyderabad",
  "karimnagar",
  "khammam",
  "mahabubnagar",
  "mahbubnagar",
  "medak",
  "nalgonda",
  "nizamabad",
  "rangareddi",
  "rangareddy",
  "warangal",
]);

/**
 * Comprehensive supplement of missing modern States, Districts, and Commercial Cities
 */
export const SUPPLEMENTARY_LOCATIONS: LocationEntry[] = [
  // =========================================================================
  // 1. TAMIL NADU — 38 Modern Districts & High-Density Commercial Neighborhoods
  // =========================================================================

  // Chennai (Commercial Zones, Trade Localities & Neighborhoods)
  ...[
    "T. Nagar", "Anna Nagar", "Adyar", "Velachery", "Mylapore", "Guindy",
    "Alwarpet", "Nungambakkam", "Royapettah", "Kodambakkam", "Vadapalani",
    "Egmore", "Triplicane", "Porur", "Sholinganallur", "Thiruvanmiyur",
    "Saidapet", "Perambur", "Kolathur", "Ambattur", "Kilpauk", "Chetpet",
    "Sowcarpet", "George Town", "Royapuram", "Tondiarpet", "Perungudi",
    "Thoraipakkam", "Kotturpuram", "R.A. Puram", "Mandaveli", "Santhome",
    "Ashok Nagar", "K.K. Nagar", "West Mambalam", "Virugambakkam", "Valasaravakkam",
    "Koyambedu", "Mogappair", "Villivakkam", "Madhavaram", "Red Hills",
    "Poonamallee", "Avadi", "Central", "Broadway", "Parrys", "Washermanpet",
  ].map((city) => ({ state: "Tamil Nadu", district: "Chennai", city })),

  // Chengalpattu (Created from Kancheepuram in 2019)
  ...[
    "Tambaram", "Chromepet", "Pallavaram", "Chengalpattu", "Maraimalai Nagar",
    "Guduvancheri", "Vandalur", "Kelambakkam", "Thiruporur", "Mamallapuram",
    "Maduranthakam", "Singaperumal Koil", "Medavakkam", "Madipakkam", "Selaiyur",
    "East Tambaram", "West Tambaram", "Sembakkam", "Hasthinapuram", "Chitlapakkam",
  ].map((city) => ({ state: "Tamil Nadu", district: "Chengalpattu", city })),

  // Tiruppur (Textile & Trade Capital)
  ...[
    "Tiruppur", "Avinashi", "Palladam", "Kangeyam", "Dharapuram", "Uthukuli",
    "Vellakoil", "Kumar Nagar", "Anupparpalayam", "Veerapandi", "Muthanampalayam",
    "Rayapuram", "Cotton Market", "Pandian Nagar", "Boyampalayam", "Mangalam",
    "Chettipalayam", "Nallur", "Udumalaipettai", "Madathukulam",
  ].map((city) => ({ state: "Tamil Nadu", district: "Tiruppur", city })),

  // Madurai (Temple City & South Trade Hub)
  ...[
    "Mattuthavani", "Goripalayam", "Simmakkal", "Anna Nagar", "K.K. Nagar",
    "Villapuram", "Teppakulam", "Sellur", "Thirunagar", "Othakadai",
    "Samayanallur", "Arapalayam", "Periyar Bus Stand", "South Gate", "Munichalai",
    "Jaihindpuram", "Pasumalai", "Tirupparankundram", "Nagamalai Pudukkottai",
    "Vadipatti", "Usilampatti", "Melur", "Sholavandan", "Alanganallur", "Anaiyur",
    "Avaniapuram", "Kochadai", "Kalavasal", "Bypass Road", "S.S. Colony", "Ellis Nagar",
  ].map((city) => ({ state: "Tamil Nadu", district: "Madurai", city })),

  // Coimbatore (Manchester of South India)
  ...[
    "Gandhipuram", "R.S. Puram", "Peelamedu", "Singanallur", "Saravanampatti",
    "Saibaba Colony", "Ukkadam", "Kuniyamuthur", "Ganapathy", "Thudiyalur",
    "Kovaipudur", "Ramanathapuram", "Race Course", "Town Hall", "Hopes College",
    "Ondipudur", "Sundarapuram", "Vadavalli", "Perur", "Sulur", "Podanur",
    "Eachanari", "Malumichampatti", "Karumathampatti", "Annur", "Pollachi", "Mettupalayam",
  ].map((city) => ({ state: "Tamil Nadu", district: "Coimbatore", city })),

  // Salem (Commercial Steel & Mango Hub)
  ...[
    "Salem", "New Bus Stand", "Old Bus Stand", "Fairlands", "Suramangalam",
    "Hasthampatti", "Ammapet", "Shevapet", "Salem Junction", "Gugai",
    "Meyyanur", "Attur", "Mettur", "Edappadi", "Omalur", "Sankari",
    "Vazhapadi", "Yercaud", "Jalakandapuram", "Tharamangalam",
  ].map((city) => ({ state: "Tamil Nadu", district: "Salem", city })),

  // Tiruchirappalli (Central Tamil Nadu Logistics Hub)
  ...[
    "Trichy", "Thillai Nagar", "Cantonment", "Srirangam", "K.K. Nagar",
    "Central Bus Stand", "Chathiram Bus Stand", "Ponmalai", "Palakkarai", "Woraiyur",
    "Kattur", "Thuvakudi", "Lalgudi", "Manapparai", "Musiri", "Thottiyam",
    "Thuraiyur", "Tiruverumbur", "Airport", "Crawford", "Karumandapam",
  ].map((city) => ({ state: "Tamil Nadu", district: "Tiruchirappalli", city })),

  // Tenkasi (Created from Tirunelveli in 2019)
  ...[
    "Tenkasi", "Courtallam", "Sankarankovil", "Kadayanallur", "Sengottai",
    "Alangulam", "Surandai", "Puliyangudi", "Vasudevanallur", "Pavoorchatram",
  ].map((city) => ({ state: "Tamil Nadu", district: "Tenkasi", city })),

  // Ranipet (Created from Vellore in 2019)
  ...[
    "Ranipet", "Arakkonam", "Arcot", "Walajapet", "Melvisharam",
    "Sholinghur", "Nemili", "Thakkolam", "Panapakkam",
  ].map((city) => ({ state: "Tamil Nadu", district: "Ranipet", city })),

  // Tirupathur (Created from Vellore in 2019)
  ...[
    "Tirupathur", "Vaniyambadi", "Ambur", "Jolarpet", "Natrampalli",
    "Alangayam", "Yelagiri Hills",
  ].map((city) => ({ state: "Tamil Nadu", district: "Tirupathur", city })),

  // Kallakurichi (Created from Viluppuram in 2019)
  ...[
    "Kallakurichi", "Ulundurpet", "Sankarapuram", "Chinnasalem",
    "Tirukoilur", "Rishivandiyam", "Kalvarayan Hills",
  ].map((city) => ({ state: "Tamil Nadu", district: "Kallakurichi", city })),

  // Mayiladuthurai (Created from Nagapattinam in 2020)
  ...[
    "Mayiladuthurai", "Sirkazhi", "Tharangambadi", "Kuthalam",
    "Poompuhar", "Vaitheeswarankoil", "Sembanarkoil",
  ].map((city) => ({ state: "Tamil Nadu", district: "Mayiladuthurai", city })),

  // Krishnagiri (Industrial border district)
  ...[
    "Krishnagiri", "Hosur", "Pochampalli", "Uthangarai", "Bargur",
    "Denkanikottai", "Kelamangalam", "Rayakottai", "Shoolagiri",
  ].map((city) => ({ state: "Tamil Nadu", district: "Krishnagiri", city })),

  // Thoothukudi (Port City & Southern Hub)
  ...[
    "Thoothukudi", "Kovilpatti", "Tiruchendur", "Kayalpattinam",
    "Sathankulam", "Vilathikulam", "Ottapidaram", "Eral", "Sawyerpuram",
  ].map((city) => ({ state: "Tamil Nadu", district: "Thoothukudi", city })),

  // Tiruvannamalai (Spiritual & Trade Center)
  ...[
    "Tiruvannamalai", "Arani", "Chengam", "Polur", "Cheyyar",
    "Vandavasi", "Kalasapakkam", "Kilpennathur",
  ].map((city) => ({ state: "Tamil Nadu", district: "Tiruvannamalai", city })),

  // Kanyakumari
  ...[
    "Nagercoil", "Kanyakumari", "Marthandam", "Colachel", "Padmanabhapuram",
    "Thuckalay", "Kuzhithurai", "Karungal", "Killiyoor",
  ].map((city) => ({ state: "Tamil Nadu", district: "Kanyakumari", city })),

  // =========================================================================
  // 2. TELANGANA — Formed 2014 (All Major Districts & Trade Hubs)
  // =========================================================================
  ...[
    "Hyderabad", "Secunderabad", "Hitec City", "Gachibowli", "Banjara Hills",
    "Jubilee Hills", "Madhapur", "Kukatpally", "Kondapur", "Ameerpet",
    "Begumpet", "Dilsukhnagar", "LB Nagar", "Charminar", "Mehdipatnam",
    "Uppal", "Miyapur", "KPHB", "Somajiguda", "Abids", "Malakpet",
  ].map((city) => ({ state: "Telangana", district: "Hyderabad", city })),

  ...[
    "Kompally", "Malkajgiri", "Alwal", "Medchal", "Quthbullapur", "Bowenpally",
  ].map((city) => ({ state: "Telangana", district: "Medchal-Malkajgiri", city })),

  ...[
    "Shamshabad", "Rajendranagar", "Gachibowli", "Manikonda", "Attapur", "Shadnagar",
  ].map((city) => ({ state: "Telangana", district: "Rangareddy", city })),

  ...[
    "Warangal", "Kazipet", "Hanamkonda", "Narsampet", "Parkal",
  ].map((city) => ({ state: "Telangana", district: "Warangal", city })),

  ...[
    "Karimnagar", "Huzurabad", "Jammikunta", "Choppadandi",
  ].map((city) => ({ state: "Telangana", district: "Karimnagar", city })),

  ...[
    "Nizamabad", "Bodhan", "Armoor", "Bheemgal",
  ].map((city) => ({ state: "Telangana", district: "Nizamabad", city })),

  ...[
    "Khammam", "Madhira", "Sathupalli", "Wyra",
  ].map((city) => ({ state: "Telangana", district: "Khammam", city })),

  ...[
    "Nalgonda", "Miryalaguda", "Devarakonda", "Nakrekal",
  ].map((city) => ({ state: "Telangana", district: "Nalgonda", city })),

  ...[
    "Mahbubnagar", "Jadcherla", "Bhoothpur", "Devarkadra",
  ].map((city) => ({ state: "Telangana", district: "Mahbubnagar", city })),

  ...[
    "Siddipet", "Gajwel", "Dubbak", "Husnabad",
  ].map((city) => ({ state: "Telangana", district: "Siddipet", city })),

  ...[
    "Sangareddy", "Patancheru", "Zaheerabad", "Ameenpur",
  ].map((city) => ({ state: "Telangana", district: "Sangareddy", city })),

  ...[
    "Adilabad", "Utnoor", "Boath", "Bela",
  ].map((city) => ({ state: "Telangana", district: "Adilabad", city })),

  // =========================================================================
  // 3. KARNATAKA — Bengaluru Core Commercial Zones & Key Districts
  // =========================================================================
  ...[
    "Bangalore", "Whitefield", "Indiranagar", "Koramangala", "Jayanagar",
    "Marathahalli", "HSR Layout", "Electronic City", "BTM Layout", "Rajajinagar",
    "Malleshwaram", "Hebbal", "Yelahanka", "Bannerghatta Road", "Banashankari",
    "Basavanagudi", "Bellandur", "K.R. Puram", "Sarjapur Road", "RT Nagar",
    "Vijayanagar", "Peenya", "Yeshwanthpur", "Domlur", "Richmond Town",
    "Shivajinagar", "Majestic", "Kalasipalyam", "Chickpet",
  ].map((city) => ({ state: "Karnataka", district: "Bangalore Urban", city })),

  // =========================================================================
  // 4. KERALA — Kochi (Ernakulam), Trivandrum & Key Trade Centers
  // =========================================================================
  ...[
    "Kochi", "Ernakulam", "MG Road", "Edappally", "Kaloor", "Kakkanad",
    "Palarivattom", "Marine Drive", "Fort Kochi", "Mattancherry", "Vyttila",
    "Aluva", "Tripunithura", "Kalamassery", "Angamaly", "Perumbavoor", "Panampilly Nagar",
  ].map((city) => ({ state: "Kerala", district: "Ernakulam", city })),

  ...[
    "Trivandrum", "East Fort", "Palayam", "Kowdiar", "Pattom", "Vellayambalam",
    "Kazhakkoottam", "Technopark", "Sreekaryam", "Thampanoor", "Statue", "Neyyattinkara", "Attingal",
  ].map((city) => ({ state: "Kerala", district: "Thiruvananthapuram", city })),

  // =========================================================================
  // 5. ANDHRA PRADESH — Key Commercial Hubs
  // =========================================================================
  ...[
    "Tirupati", "Renigunta", "Chandragiri", "Srikalahasti",
  ].map((city) => ({ state: "Andhra Pradesh", district: "Tirupati", city })),

  ...[
    "Vijayawada", "Gannavaram", "Gudivada", "Machilipatnam", "Vuyyuru",
  ].map((city) => ({ state: "Andhra Pradesh", district: "NTR", city })),

  ...[
    "Visakhapatnam", "Gajuwaka", "Anakapalle", "Bheemunipatnam", "Madhurawada", "Pendurthi",
  ].map((city) => ({ state: "Andhra Pradesh", district: "Visakhapatnam", city })),

  // =========================================================================
  // 6. LADAKH — Formed 2019 (Leh & Kargil)
  // =========================================================================
  { state: "Ladakh", district: "Leh", city: "Leh" },
  { state: "Ladakh", district: "Leh", city: "Diskit" },
  { state: "Ladakh", district: "Kargil", city: "Kargil" },
  { state: "Ladakh", district: "Kargil", city: "Drass" },

  // =========================================================================
  // 7. PUDUCHERRY — All 4 Districts
  // =========================================================================
  { state: "Puducherry", district: "Puducherry", city: "Puducherry" },
  { state: "Puducherry", district: "Puducherry", city: "Ariyankuppam" },
  { state: "Puducherry", district: "Puducherry", city: "Villianur" },
  { state: "Puducherry", district: "Karaikal", city: "Karaikal" },
  { state: "Puducherry", district: "Mahe", city: "Mahe" },
  { state: "Puducherry", district: "Yanam", city: "Yanam" },
];

/**
 * Complete list of all 28 States and 8 Union Territories in India (2026)
 * Guaranteed to be present in Master Location.
 */
export const ALL_INDIAN_STATES_UTS = [
  // 28 States
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  // 8 Union Territories
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];
