export interface IndustryProfile {
  id: string;
  name: string;
  description: string;
  categories: string[];
  itemLabel: string;
  inventoryLabel: string;
  customerLabel: string;
  supplierLabel: string;
  saleLabel: string;
  purchaseLabel: string;
  defaultUnit: string;
  units: string[];
  tracksExpiry: boolean;
  hasPrescription: boolean;
  hasDosageDetails: boolean;
}

export const INDUSTRY_PROFILES: IndustryProfile[] = [
  {
    id: "general_retail",
    name: "General Retail",
    description: "Everyday retail shops and mixed product stores.",
    categories: ["General", "Accessories", "Home Goods", "Personal Care", "Food & Drink", "Other"],
    itemLabel: "Products",
    inventoryLabel: "Inventory",
    customerLabel: "Customers",
    supplierLabel: "Suppliers",
    saleLabel: "Sales",
    purchaseLabel: "Purchases",
    defaultUnit: "Piece",
    units: ["Piece", "Pack", "Box", "Set", "Pair", "Case", "Kilogram", "Litre"],
    tracksExpiry: false,
    hasPrescription: false,
    hasDosageDetails: false,
  },
  {
    id: "pharmacy",
    name: "Pharmacy & Healthcare",
    description: "Medicines, health products, batches and expiry dates.",
    categories: ["Analgesics", "Antimalarials", "Antibiotics", "Vitamins", "Antihypertensives", "OTC", "Antidiabetics", "Medical Supplies"],
    itemLabel: "Medicines & Products",
    inventoryLabel: "Inventory",
    customerLabel: "Customers",
    supplierLabel: "Suppliers",
    saleLabel: "Sales",
    purchaseLabel: "Purchases",
    defaultUnit: "Pack",
    units: ["Tablet", "Capsule", "Bottle", "Pack", "Vial", "Tube", "Sachet", "Box"],
    tracksExpiry: true,
    hasPrescription: true,
    hasDosageDetails: true,
  },
  {
    id: "supermarket",
    name: "Supermarket",
    description: "High-volume grocery and general merchandise retail.",
    categories: ["Grocery", "Produce", "Dairy", "Beverages", "Household", "Personal Care", "Bakery", "Frozen"],
    itemLabel: "Products",
    inventoryLabel: "Inventory",
    customerLabel: "Customers",
    supplierLabel: "Suppliers",
    saleLabel: "Point of Sale",
    purchaseLabel: "Purchases",
    defaultUnit: "Piece",
    units: ["Piece", "Pack", "Box", "Case", "Kilogram", "Gram", "Litre", "Millilitre"],
    tracksExpiry: true,
    hasPrescription: false,
    hasDosageDetails: false,
  },
  {
    id: "grocery",
    name: "Grocery & Produce",
    description: "Fresh food, packaged groceries and perishables.",
    categories: ["Produce", "Meat & Seafood", "Dairy", "Bakery", "Pantry", "Beverages", "Frozen", "Snacks"],
    itemLabel: "Products",
    inventoryLabel: "Stock",
    customerLabel: "Customers",
    supplierLabel: "Suppliers",
    saleLabel: "Point of Sale",
    purchaseLabel: "Purchases",
    defaultUnit: "Piece",
    units: ["Piece", "Pack", "Case", "Kilogram", "Gram", "Litre", "Millilitre", "Crate"],
    tracksExpiry: true,
    hasPrescription: false,
    hasDosageDetails: false,
  },
  {
    id: "warehouse",
    name: "Warehouse & Distribution",
    description: "Bulk stock, multiple storage locations and dispatch.",
    categories: ["Raw Materials", "Finished Goods", "Packaging", "Spare Parts", "Consumables", "Other"],
    itemLabel: "Items",
    inventoryLabel: "Warehouse Stock",
    customerLabel: "Accounts",
    supplierLabel: "Vendors",
    saleLabel: "Orders",
    purchaseLabel: "Procurement",
    defaultUnit: "Case",
    units: ["Piece", "Pack", "Box", "Case", "Pallet", "Kilogram", "Litre", "Metre"],
    tracksExpiry: false,
    hasPrescription: false,
    hasDosageDetails: false,
  },
  {
    id: "electronics",
    name: "Electronics & Appliances",
    description: "Consumer electronics, devices and accessories.",
    categories: ["Mobile Phones", "Computers", "Audio", "Accessories", "Appliances", "Gaming", "Cameras", "Other"],
    itemLabel: "Products",
    inventoryLabel: "Inventory",
    customerLabel: "Customers",
    supplierLabel: "Vendors",
    saleLabel: "Sales",
    purchaseLabel: "Purchases",
    defaultUnit: "Piece",
    units: ["Piece", "Box", "Set", "Pair", "Pack"],
    tracksExpiry: false,
    hasPrescription: false,
    hasDosageDetails: false,
  },
  {
    id: "fashion",
    name: "Fashion & Apparel",
    description: "Clothing, footwear, accessories and seasonal collections.",
    categories: ["Clothing", "Footwear", "Bags", "Jewelry", "Accessories", "Kids", "Sportswear", "Other"],
    itemLabel: "Products",
    inventoryLabel: "Catalog & Stock",
    customerLabel: "Customers",
    supplierLabel: "Suppliers",
    saleLabel: "Sales",
    purchaseLabel: "Purchases",
    defaultUnit: "Piece",
    units: ["Piece", "Pair", "Set", "Pack", "Dozen"],
    tracksExpiry: false,
    hasPrescription: false,
    hasDosageDetails: false,
  },
  {
    id: "hardware",
    name: "Hardware & Building Supplies",
    description: "Tools, building materials, electrical and plumbing supplies.",
    categories: ["Tools", "Building Materials", "Electrical", "Plumbing", "Paint", "Fasteners", "Safety Equipment", "Other"],
    itemLabel: "Products",
    inventoryLabel: "Stock & Materials",
    customerLabel: "Customers",
    supplierLabel: "Suppliers",
    saleLabel: "Sales",
    purchaseLabel: "Purchases",
    defaultUnit: "Piece",
    units: ["Piece", "Box", "Pack", "Bag", "Metre", "Square Metre", "Kilogram", "Litre"],
    tracksExpiry: false,
    hasPrescription: false,
    hasDosageDetails: false,
  },
  {
    id: "beauty",
    name: "Beauty & Cosmetics",
    description: "Skincare, haircare, cosmetics and personal care.",
    categories: ["Skincare", "Haircare", "Makeup", "Fragrance", "Nail Care", "Personal Care", "Tools", "Other"],
    itemLabel: "Products",
    inventoryLabel: "Inventory",
    customerLabel: "Customers",
    supplierLabel: "Suppliers",
    saleLabel: "Sales",
    purchaseLabel: "Purchases",
    defaultUnit: "Piece",
    units: ["Piece", "Bottle", "Jar", "Tube", "Pack", "Set", "Box"],
    tracksExpiry: true,
    hasPrescription: false,
    hasDosageDetails: false,
  },
  {
    id: "automotive",
    name: "Automotive & Parts",
    description: "Vehicle parts, tyres, lubricants and accessories.",
    categories: ["Engine Parts", "Brakes", "Electrical", "Tyres", "Lubricants", "Body Parts", "Accessories", "Other"],
    itemLabel: "Parts & Products",
    inventoryLabel: "Parts Inventory",
    customerLabel: "Customers",
    supplierLabel: "Suppliers",
    saleLabel: "Sales",
    purchaseLabel: "Purchases",
    defaultUnit: "Piece",
    units: ["Piece", "Set", "Pair", "Pack", "Litre", "Gallon", "Box"],
    tracksExpiry: false,
    hasPrescription: false,
    hasDosageDetails: false,
  },
  {
    id: "food_beverage",
    name: "Food & Beverage",
    description: "Food production, catering and beverage operations.",
    categories: ["Ingredients", "Produce", "Meat & Seafood", "Dairy", "Bakery", "Beverages", "Frozen", "Packaging"],
    itemLabel: "Items",
    inventoryLabel: "Stock & Ingredients",
    customerLabel: "Customers",
    supplierLabel: "Suppliers",
    saleLabel: "Sales",
    purchaseLabel: "Purchases",
    defaultUnit: "Kilogram",
    units: ["Piece", "Pack", "Case", "Kilogram", "Gram", "Litre", "Millilitre", "Crate"],
    tracksExpiry: true,
    hasPrescription: false,
    hasDosageDetails: false,
  },
];

export const DEFAULT_INDUSTRY = INDUSTRY_PROFILES[0];

export function getIndustryProfile(industryId?: string | null): IndustryProfile {
  return INDUSTRY_PROFILES.find((profile) => profile.id === industryId) ?? DEFAULT_INDUSTRY;
}

export function getItemSingular(profile: IndustryProfile): string {
  if (profile.id === "pharmacy") return "Medicine / Product";
  if (profile.id === "warehouse" || profile.id === "food_beverage") return "Item";
  if (profile.id === "automotive") return "Part";
  return "Product";
}
