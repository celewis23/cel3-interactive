export const DEMO_START = "2026-11-01";
export const DEMO_END = "2026-12-30";
export const demoIds = ["executive", "restaurant", "retail", "services", "marketing", "manufacturing"] as const;
export type DemoId = typeof demoIds[number];
export type DemoRow = {
  id: string; date: string; entity: string; segment: string; channel: string; hour: number;
  grossSalesCents: number; discountCents: number; refundCents: number; costOfGoodsCents: number;
  laborCostCents: number; adSpendCents: number; otherExpenseCents: number; targetRevenueCents: number;
  orders: number; unitsSold: number; visits: number; newCustomers: number; repeatCustomers: number;
  retentionEligible: number; retainedCustomers: number; leads: number; reservations: number;
  bookings: number; cancellations: number; bookingEnquiries: number; staffAvailableMinutes: number; staffBookedMinutes: number;
  inventoryOnHand: number; inventoryCostCents: number; reorderPoint: number;
  emailsSent: number; emailsClicked: number; producedUnits: number; defectiveUnits: number;
  availableMinutes: number; runningMinutes: number; idealUnitsPerMinute: number; maintenanceIncidents: number;
};
export type DemoFilters = { start: string; end: string; segment: string; query: string; entity: string };
export type Aggregate = ReturnType<typeof aggregateRows>;
export const defaultFilters: DemoFilters = { start: DEMO_START, end: DEMO_END, segment: "all", entity: "all", query: "" };

const entities: Record<DemoId, string[]> = {
  executive: ["Advisory", "Delivery", "Products", "Subscriptions"],
  restaurant: ["Seasonal bowl", "Roasted plate", "House flatbread", "Lunch special"],
  retail: ["Everyday collection", "Studio collection", "Essential collection", "Weekend collection"],
  services: ["Consultation", "Specialist session", "Follow-up session", "Workshop"],
  marketing: ["Search campaign", "Email campaign", "Social campaign", "Partner campaign"],
  manufacturing: ["Assembly line A", "Assembly line B", "Finishing line", "Packaging line"],
};
const segments: Record<DemoId, string[]> = {
  executive: ["North division", "Central division", "South division"],
  restaurant: ["Downtown", "Riverside", "West End"], retail: ["Online", "Central store", "West store"],
  services: ["Team A", "Team B", "Team C"], marketing: ["New customers", "Returning customers", "Regional audience"],
  manufacturing: ["Plant A", "Plant B", "Plant C"],
};

function random(seed: number) {
  let state = seed >>> 0;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
}
export function isDemoId(value: string): value is DemoId { return (demoIds as readonly string[]).includes(value); }
export function netRevenue(row: DemoRow) { return row.grossSalesCents - row.discountCents - row.refundCents; }
export function operatingExpenses(row: DemoRow) { return row.laborCostCents + row.adSpendCents + row.otherExpenseCents; }
export function profit(row: DemoRow) { return netRevenue(row) - row.costOfGoodsCents - operatingExpenses(row); }
export function ratio(numerator: number, denominator: number) { return denominator > 0 ? numerator / denominator : null; }

/** Curated deterministic simulation; no network, customer records, or production connections. Money is integer cents. */
export function generateDemoRows(demo: DemoId): DemoRow[] {
  const rows: DemoRow[] = [];
  const demoIndex = demoIds.indexOf(demo);
  for (const year of [2025, 2026]) {
    const inventories = Array.from({ length: 3 }, () => [540, 620, 480, 560]);
    for (let day = 0; day < 60; day++) for (let item = 0; item < 4; item++) for (let segment = 0; segment < 3; segment++) {
      const inventory = inventories[segment];
      const next = random(104729 + demoIndex * 100000 + year * 71 + day * 997 + item * 101 + segment * 31);
      const date = new Date(Date.UTC(year, 10, 1 + day)).toISOString().slice(0, 10);
      const unitPrice = [2400, 4200, 6800, 9500][item];
      const baseOrders = 18 + Math.floor(next() * 28);
      let orders = Math.round(baseOrders * (year === 2026 ? 1.08 : 1));
      let unitsSold = orders * (1 + Math.floor(next() * 2));
      let bookings = 0, cancellations = 0, bookingEnquiries = 0, staffAvailableMinutes = 0, staffBookedMinutes = 0;
      let producedUnits = 0, defectiveUnits = 0, availableMinutes = 0, runningMinutes = 0, idealUnitsPerMinute = 0;
      if (demo === "services") {
        bookings = 5 + Math.floor(next() * 6); cancellations = Math.floor(next() * 3);
        orders = bookings - cancellations; unitsSold = orders;
        bookingEnquiries = bookings + 4 + Math.floor(next() * 10);
        staffAvailableMinutes = 480; staffBookedMinutes = orders * 40;
      }
      if (demo === "manufacturing") {
        availableMinutes = 480; runningMinutes = 330 + Math.floor(next() * 121); idealUnitsPerMinute = 2;
        producedUnits = Math.floor(runningMinutes * idealUnitsPerMinute * (0.78 + next() * 0.2));
        defectiveUnits = Math.floor(producedUnits * (0.01 + next() * 0.035));
        unitsSold = producedUnits - defectiveUnits; orders = Math.ceil(unitsSold / 40);
      }
      const reorderPoint = 120;
      if (inventory[item] < reorderPoint) inventory[item] += 560;
      if (demo === "retail") { unitsSold = Math.min(unitsSold, inventory[item]); orders = Math.min(orders, unitsSold); inventory[item] -= unitsSold; }
      const grossSalesCents = unitsSold * unitPrice;
      const discountCents = Math.floor(grossSalesCents * (0.01 + next() * 0.045));
      const refundCents = Math.floor(grossSalesCents * next() * 0.015);
      const revenue = grossSalesCents - discountCents - refundCents;
      const costOfGoodsCents = Math.round(revenue * (demo === "restaurant" ? 0.25 + next() * 0.1 : demo === "services" ? 0.08 : 0.31 + next() * 0.12));
      const laborCostCents = Math.round(revenue * (demo === "restaurant" ? 0.19 + next() * 0.08 : demo === "services" ? 0.42 : 0.14));
      const adSpendCents = Math.round(revenue * (demo === "marketing" ? 0.22 + next() * 0.12 : 0.035));
      const otherExpenseCents = Math.round(revenue * (0.06 + next() * 0.05));
      const newCustomers = Math.floor(orders * (0.45 + next() * 0.2));
      const retentionEligible = 8 + Math.floor(next() * 20);
      const retainedCustomers = Math.floor(retentionEligible * (0.5 + next() * 0.35));
      const emailsSent = 300 + Math.floor(next() * 500);
      rows.push({
        id: `${demo}-${year}-${day}-${item}-${segment}`, date, entity: entities[demo][item],
        segment: segments[demo][segment], channel: ["Direct", "Search", "Email", "Social"][item], hour: [11, 13, 18, 20][item],
        grossSalesCents, discountCents, refundCents, costOfGoodsCents, laborCostCents, adSpendCents, otherExpenseCents,
        targetRevenueCents: (demo === "services" ? 8 : demo === "manufacturing" ? 720 : 55) * unitPrice,
        orders, unitsSold, visits: orders * (12 + Math.floor(next() * 16)), newCustomers, repeatCustomers: orders - newCustomers,
        retentionEligible, retainedCustomers, leads: orders + 4 + Math.floor(next() * 20),
        reservations: demo === "restaurant" ? Math.floor(orders * 0.3) : 0,
        bookings, cancellations, bookingEnquiries, staffAvailableMinutes, staffBookedMinutes,
        inventoryOnHand: demo === "retail" ? inventory[item] : 75 + Math.floor(next() * 180),
        inventoryCostCents: Math.round(inventory[item] * unitPrice * 0.4), reorderPoint,
        emailsSent, emailsClicked: Math.floor(emailsSent * (0.025 + next() * 0.055)),
        producedUnits, defectiveUnits, availableMinutes, runningMinutes, idealUnitsPerMinute,
        maintenanceIncidents: demo === "manufacturing" && next() > 0.94 ? 1 : 0,
      });
    }
  }
  return rows;
}

export function filterDemoRows(rows: DemoRow[], filters: DemoFilters) {
  const query = filters.query.trim().toLowerCase();
  return rows.filter(row => row.date >= filters.start && row.date <= filters.end
    && (filters.segment === "all" || row.segment === filters.segment)
    && (filters.entity === "all" || row.entity === filters.entity)
    && (!query || `${row.entity} ${row.segment} ${row.channel} ${row.date}`.toLowerCase().includes(query)));
}
export function previousYearFilters(filters: DemoFilters): DemoFilters {
  const shift = (value: string) => `${Number(value.slice(0, 4)) - 1}${value.slice(4)}`;
  return { ...filters, start: shift(filters.start), end: shift(filters.end) };
}
export function validDateRange(start: string, end: string) {
  const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  return validDate(start) && validDate(end) && start >= DEMO_START && end <= DEMO_END && start <= end;
}

export function aggregateRows(rows: DemoRow[]) {
  const sum = (key: keyof DemoRow) => rows.reduce((total, row) => total + (typeof row[key] === "number" ? row[key] as number : 0), 0);
  const grossSalesCents = sum("grossSalesCents"), discountCents = sum("discountCents"), refundCents = sum("refundCents");
  const revenueCents = grossSalesCents - discountCents - refundCents, costOfGoodsCents = sum("costOfGoodsCents");
  const laborCostCents = sum("laborCostCents"), adSpendCents = sum("adSpendCents");
  const operatingExpenseCents = laborCostCents + adSpendCents + sum("otherExpenseCents");
  const grossProfitCents = revenueCents - costOfGoodsCents, netProfitCents = grossProfitCents - operatingExpenseCents;
  const orders = sum("orders"), visits = sum("visits"), bookings = sum("bookings"), cancellations = sum("cancellations");
  const producedUnits = sum("producedUnits"), defectiveUnits = sum("defectiveUnits");
  const availableMinutes = sum("availableMinutes"), runningMinutes = sum("runningMinutes");
  const idealOutput = rows.reduce((total, row) => total + row.runningMinutes * row.idealUnitsPerMinute, 0);
  const availability = ratio(runningMinutes, availableMinutes), performance = ratio(producedUnits, idealOutput), quality = ratio(producedUnits - defectiveUnits, producedUnits);
  const inventoryByDate = new Map<string, number>();
  for (const row of rows) inventoryByDate.set(row.date, (inventoryByDate.get(row.date) ?? 0) + row.inventoryCostCents);
  const averageInventoryCostCents = inventoryByDate.size ? [...inventoryByDate.values()].reduce((a, b) => a + b, 0) / inventoryByDate.size : 0;
  const latestByEntity = new Map<string, DemoRow>();
  for (const row of rows) { const key = `${row.entity}|${row.segment}`, previous = latestByEntity.get(key); if (!previous || row.date > previous.date) latestByEntity.set(key, row); }
  const peakHours = new Map<number, number>();
  for (const row of rows) peakHours.set(row.hour, (peakHours.get(row.hour) ?? 0) + netRevenue(row));
  const peakHour = [...peakHours].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return {
    records: rows.length, grossSalesCents, discountCents, refundCents, revenueCents, costOfGoodsCents,
    laborCostCents, adSpendCents, operatingExpenseCents, grossProfitCents, netProfitCents,
    targetRevenueCents: sum("targetRevenueCents"), orders, visits, unitsSold: sum("unitsSold"),
    averageOrderCents: ratio(revenueCents, orders), conversionRate: ratio(orders, visits),
    foodCostRate: ratio(costOfGoodsCents, revenueCents), laborCostRate: ratio(laborCostCents, revenueCents),
    profitMargin: ratio(netProfitCents, revenueCents), retentionRate: ratio(sum("retainedCustomers"), sum("retentionEligible")),
    newCustomers: sum("newCustomers"), repeatCustomers: sum("repeatCustomers"),
    inventoryTurnover: ratio(costOfGoodsCents, averageInventoryCostCents),
    inventoryAlerts: [...latestByEntity.values()].filter(row => row.inventoryOnHand < row.reorderPoint).length,
    reservations: sum("reservations"), peakHour, bookings, cancellations,
    bookingConversion: ratio(bookings, sum("bookingEnquiries")), cancellationRate: ratio(cancellations, bookings),
    staffUtilization: ratio(sum("staffBookedMinutes"), sum("staffAvailableMinutes")),
    leads: sum("leads"), customerAcquisitionCents: ratio(adSpendCents, sum("newCustomers")), returnOnAdSpend: ratio(revenueCents, adSpendCents),
    emailsSent: sum("emailsSent"), emailClickRate: ratio(sum("emailsClicked"), sum("emailsSent")),
    producedUnits, defectiveUnits, availableMinutes, runningMinutes, uptimeRate: availability,
    qualityRate: quality, productivity: ratio(producedUnits, runningMinutes / 60),
    operationalEfficiency: availability !== null && performance !== null && quality !== null ? availability * performance * quality : null,
    resourceUtilization: availability, maintenanceIncidents: sum("maintenanceIncidents"),
  };
}

export function groupRows(rows: DemoRow[], dimension: "entity" | "segment" | "channel" | "date") {
  const groups = new Map<string, DemoRow[]>();
  for (const row of rows) { const group = groups.get(row[dimension]) ?? []; group.push(row); groups.set(row[dimension], group); }
  return [...groups].map(([label, records]) => ({ label, records, totals: aggregateRows(records) }));
}

export function demoCsv(rows: DemoRow[]) {
  const escape = (value: string | number) => {
    let text = String(value);
    if (typeof value === "string" && /^[=+@-]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  const header = ["Synthetic record", "Date", "Entity", "Segment", "Channel", "Currency", "Gross sales", "Discounts", "Refunds", "Net revenue", "Cost of goods", "Operating expenses", "Net profit", "Orders", "Units sold", "Produced units", "Defective units"];
  const lines = rows.map(row => [row.id, row.date, row.entity, row.segment, row.channel, "USD", Number((row.grossSalesCents / 100).toFixed(2)), Number((row.discountCents / 100).toFixed(2)), Number((row.refundCents / 100).toFixed(2)), Number((netRevenue(row) / 100).toFixed(2)), Number((row.costOfGoodsCents / 100).toFixed(2)), Number((operatingExpenses(row) / 100).toFixed(2)), Number((profit(row) / 100).toFixed(2)), row.orders, row.unitsSold, row.producedUnits, row.defectiveUnits]);
  return [header, ...lines].map(line => line.map(escape).join(",")).join("\r\n");
}
