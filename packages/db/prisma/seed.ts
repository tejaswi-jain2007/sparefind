import { PrismaClient, OrgType, UserRole, PartCondition, InventoryStatus } from "@prisma/client";
import { normalizePartNumber } from "@sparefind/shared";
import { DEFAULT_ZONES } from "@sparefind/shared";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding SpareFind Nagpur pilot database...");

  // 0. Seed industrial zones (MIDC Hingna, MIDC Butibori, MIHAN SEZ)
  const zones = [];
  for (const z of DEFAULT_ZONES) {
    const record = await prisma.zone.upsert({
      where: { code: z.code },
      update: z,
      create: z,
    });
    zones.push(record);
  }
  console.log(`Seeded ${zones.length} industrial zones.`);

  // 1. Seed 5 organizations (Butibori MIDC, Hingna MIDC, MIHAN, Nagpur)
  const orgsData = [
    {
      name: "Vidarbha Precision Fabricators",
      type: OrgType.FACTORY,
      phone: "+919822001001",
      address: "Plot E-14, Butibori MIDC, Nagpur 441122",
      latitude: 20.9225,
      longitude: 78.9985,
      gstNumber: "27AABCV1234F1Z5",
      verified: true,
    },
    {
      name: "Nagpur Agro & Packaging Pvt Ltd",
      type: OrgType.FACTORY,
      phone: "+919822001002",
      address: "Plot K-22, Hingna MIDC, Nagpur 440016",
      latitude: 21.1112,
      longitude: 78.9834,
      gstNumber: "27AABCN5678G1Z2",
      verified: true,
    },
    {
      name: "Salim Bearings & Power Transmission",
      type: OrgType.DEALER,
      phone: "+919822002001",
      address: "Shop 4, Central Avenue, Butibori MIDC, Nagpur 441122",
      latitude: 20.9261,
      longitude: 79.0022,
      gstNumber: "27AABCS9012H1Z8",
      verified: true,
    },
    {
      name: "Mahalaxmi Industrial Spares & Valves",
      type: OrgType.DEALER,
      phone: "+919822002002",
      address: "Gala 11, Hingna Industrial Estate, Nagpur 440016",
      latitude: 21.1065,
      longitude: 78.9912,
      gstNumber: "27AABCM3456J1Z1",
      verified: true,
    },
    {
      name: "SpareFind Operations Hub",
      type: OrgType.ADMIN,
      phone: "+919822000001",
      address: "MIHAN SEZ Incubation Centre, Nagpur 441108",
      latitude: 21.0631,
      longitude: 79.0543,
      gstNumber: null,
      verified: true,
    },
  ];

  // Assign zones to organizations based on proximity
  const orgZoneMap: Record<string, string> = {
    "+919822001001": "MIDC-BUTIBORI", // Vidarbha Precision Fabricators - Butibori
    "+919822001002": "MIDC-HINGNA", // Nagpur Agro & Packaging - Hingna
    "+919822002001": "MIDC-BUTIBORI", // Salim Bearings - Butibori
    "+919822002002": "MIDC-HINGNA", // Mahalaxmi Spares - Hingna
    "+919822000001": "MIHAN-SEZ", // SpareFind Operations Hub - MIHAN
  };

  // Map zone codes to their UUIDs
  const zoneIdByCode = new Map(zones.map((z) => [z.code, z.id]));

  const orgs = [];
  for (const org of orgsData) {
    const record = await prisma.organization.upsert({
      where: { phone: org.phone },
      update: { ...org, zoneId: zoneIdByCode.get(orgZoneMap[org.phone]) },
      create: { ...org, zoneId: zoneIdByCode.get(orgZoneMap[org.phone]) },
    });
    orgs.push(record);
  }

  // Seed users for each organization
  const usersData = [
    { organizationId: orgs[0].id, name: "Ramesh Deshmukh", phone: "+919822001001", role: UserRole.MAINTENANCE },
    { organizationId: orgs[1].id, name: "Suresh Kulkarni", phone: "+919822001002", role: UserRole.OWNER },
    { organizationId: orgs[2].id, name: "Salim Khan", phone: "+919822002001", role: UserRole.OWNER },
    { organizationId: orgs[3].id, name: "Rajesh Agrawal", phone: "+919822002002", role: UserRole.OWNER },
    { organizationId: orgs[4].id, name: "Priya Sharma", phone: "+919822000001", role: UserRole.OPS },
  ];

  for (const user of usersData) {
    await prisma.user.upsert({
      where: { phone: user.phone },
      update: user,
      create: user,
    });
  }

  // 2. Seed 20 industrial parts
  const partsData = [
    { raw: "SKF 6205-2RS", name: "Deep Groove Ball Bearing 6205-2RS", brand: "SKF", category: "Bearing", aliases: ["6205-2RS", "62052RS", "6205 RS"] },
    { raw: "SKF 6206-ZZ", name: "Deep Groove Ball Bearing 6206-ZZ", brand: "SKF", category: "Bearing", aliases: ["6206-ZZ", "6206ZZ"] },
    { raw: "FAG 6308-2RSR", name: "Deep Groove Ball Bearing 6308-2RSR", brand: "FAG", category: "Bearing", aliases: ["6308-2RS", "63082RSR"] },
    { raw: "NTN 6004-ZZ", name: "Ball Bearing 6004-ZZ", brand: "NTN", category: "Bearing", aliases: ["6004ZZ", "6004"] },
    { raw: "TIMKEN 30206", name: "Tapered Roller Bearing 30206", brand: "TIMKEN", category: "Bearing", aliases: ["30206", "HR30206"] },
    { raw: "SKF 22210-E", name: "Spherical Roller Bearing 22210-E", brand: "SKF", category: "Bearing", aliases: ["22210E", "22210"] },
    { raw: "OMRON E2E-X5ME1", name: "Inductive Proximity Sensor M18", brand: "OMRON", category: "Sensor", aliases: ["E2EX5ME1", "E2E-X5ME1"] },
    { raw: "OMRON E3Z-D61", name: "Photoelectric Diffuse Sensor", brand: "OMRON", category: "Sensor", aliases: ["E3ZD61", "E3Z-D61"] },
    { raw: "SIEMENS 3RT2026-1AP00", name: "Power Contactor 25A 230VAC", brand: "SIEMENS", category: "Electrical", aliases: ["3RT20261AP00", "3RT2026"] },
    { raw: "SCHNEIDER LC1D18M7", name: "TeSys D Contactor 18A 220VAC", brand: "SCHNEIDER", category: "Electrical", aliases: ["LC1D18M7", "LC1D18"] },
    { raw: "ABB ACS355-03E-08A8-4", name: "VFD Drive 4kW 3-Phase", brand: "ABB", category: "Electrical", aliases: ["ACS355-4KW", "ACS35503E08A84"] },
    { raw: "GATES B-52", name: "Classic V-Belt B52", brand: "GATES", category: "Belt", aliases: ["B52", "B-52"] },
    { raw: "FENNER SPB-2120", name: "Wedge V-Belt SPB 2120", brand: "FENNER", category: "Belt", aliases: ["SPB2120", "SPB-2120"] },
    { raw: "GATES 8MGT-1120-30", name: "Poly Chain Timing Belt 1120", brand: "GATES", category: "Belt", aliases: ["8MGT112030", "1120-8M-30"] },
    { raw: "SMC SY5120-5LZD-01", name: "5/2 Way Solenoid Valve 24VDC", brand: "SMC", category: "Valve", aliases: ["SY5120-5LZD", "SY5120"] },
    { raw: "FESTO VUVG-L14-M52-AT-G18-1P3", name: "Pneumatic Solenoid Valve G1/8", brand: "FESTO", category: "Valve", aliases: ["VUVG-L14-M52", "VUVGL14"] },
    { raw: "PARKER D1VW020BNJW", name: "Hydraulic Directional Valve 24VDC", brand: "PARKER", category: "Valve", aliases: ["D1VW020BNJW", "D1VW020"] },
    { raw: "SMC AC30-03G-A", name: "FRL Unit 3/8 BSP with Gauge", brand: "SMC", category: "Pneumatic", aliases: ["AC3003GA", "AC30-03"] },
    { raw: "SKF UCP206", name: "Pillow Block Bearing Unit UCP206", brand: "SKF", category: "Bearing", aliases: ["UCP206", "NP30"] },
    { raw: "DANFOSS MBS3000-060G1123", name: "Pressure Transmitter 0-16 Bar", brand: "DANFOSS", category: "Sensor", aliases: ["MBS3000-16BAR", "MBS3000"] },
  ];

  const parts = [];
  for (const p of partsData) {
    const normalized = normalizePartNumber(p.raw);
    const record = await prisma.part.upsert({
      where: { partNumber: normalized },
      update: { name: p.name, brand: p.brand, category: p.category, aliases: p.aliases },
      create: {
        partNumber: normalized,
        name: p.name,
        brand: p.brand,
        category: p.category,
        aliases: p.aliases,
      },
    });
    parts.push(record);
  }

  // 3. Seed 50 inventory rows across dealers (orgs[2], orgs[3]) and factory surplus (orgs[0])
  const now = Date.now();
  const daysAgo = (d: number) => new Date(now - d * 24 * 60 * 60 * 1000);

  const inventoryPairs: Array<{
    orgId: string;
    partId: string;
    qty: number;
    price: number;
    days: number;
    rack: string;
  }> = [];

  // 20 parts at Salim Bearings (Butibori)
  parts.forEach((part, idx) => {
    inventoryPairs.push({
      orgId: orgs[2].id,
      partId: part.id,
      qty: (idx % 5) * 4 + 2,
      price: 250 + idx * 120,
      days: idx % 4 === 0 ? 0 : idx % 10,
      rack: `A-${(idx % 6) + 1}`,
    });
  });

  // 20 parts at Mahalaxmi Spares (Hingna)
  parts.forEach((part, idx) => {
    inventoryPairs.push({
      orgId: orgs[3].id,
      partId: part.id,
      qty: idx % 7 === 0 ? 1 : ((idx + 2) % 6) * 3 + 2,
      price: 240 + idx * 115,
      days: idx % 3 === 0 ? 1 : (idx * 2) % 25,
      rack: `B-${(idx % 5) + 1}`,
    });
  });

  // 10 surplus parts at Vidarbha Precision (Butibori) -> total 50 inventory rows
  parts.slice(0, 10).forEach((part, idx) => {
    inventoryPairs.push({
      orgId: orgs[0].id,
      partId: part.id,
      qty: 2 + (idx % 3),
      price: 220 + idx * 110,
      days: idx % 2 === 0 ? 0 : 12,
      rack: `Store-${idx + 1}`,
    });
  });

  for (const item of inventoryPairs) {
    const status =
      item.qty <= 0
        ? InventoryStatus.OUT
        : item.qty <= 2
        ? InventoryStatus.LOW
        : InventoryStatus.AVAILABLE;

    await prisma.inventory.upsert({
      where: {
        organizationId_partId: {
          organizationId: item.orgId,
          partId: item.partId,
        },
      },
      update: {
        quantity: item.qty,
        unitPrice: item.price,
        lastConfirmedAt: daysAgo(item.days),
        status,
        locationInShop: item.rack,
      },
      create: {
        organizationId: item.orgId,
        partId: item.partId,
        quantity: item.qty,
        condition: PartCondition.NEW,
        unitPrice: item.price,
        locationInShop: item.rack,
        lastConfirmedAt: daysAgo(item.days),
        status,
      },
    });
  }

  console.log(`Seeded ${orgs.length} organizations, ${parts.length} parts, ${inventoryPairs.length} inventory rows.`);
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
