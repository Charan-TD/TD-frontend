const ADDRESS_FIELDS = ["house_no", "landmark", "city", "state", "pincode"] as const;
const LOCATION_FIELDS = new Set<string>([...ADDRESS_FIELDS, "lat", "lon", "latitude", "longitude"]);
type Values = Record<string, unknown>;

export type DisplayChange = { field: string; current: unknown; requested: unknown; currentMap?: string; requestedMap?: string; fields?: string[] };
const GROUPS: Record<string, string[]> = {
  bank_details: ["bank_name", "account_holder_name", "account_number", "ifsc", "bank_proof_id", "bank_proof", "bank_proof_url"],
  pan_document: ["pan_number", "pan_card", "pan_document_id", "pan_document_url"],
  aadhaar_document: ["aadhaar_number", "adhaar_card", "aadhaar_card", "aadhaar_document_id", "aadhaar_document_url"],
  gst_certificate: ["gst", "gst_document", "gst_document_id", "gst_document_url"],
  fssai_document: ["fssai", "fssai_number", "fssai_expiry_date", "fssai_valid_until", "fssai_document_id", "fssai_document_url"],
  business_document: ["business_proof", "business_proof_number", "business_proof_document_number", "business_proof_document_id", "business_proof_document_url"],
};
export const groupLabel = (field: string) => ({ bank_details: "Bank details", pan_document: "PAN card", aadhaar_document: "Aadhaar card", gst_certificate: "GST certificate", fssai_document: "FSSAI licence", business_document: "Business proof" } as Record<string, string>)[field];

const has = (values: Values, key: string) => Object.prototype.hasOwnProperty.call(values, key);
const address = (values: Values) => ADDRESS_FIELDS.map((key) => values[key]).filter((value) => value != null && String(value).trim()).map((value) => String(value).trim()).join(", ");
const coordinates = (values: Values) => {
  const lat = has(values, "lat") ? values.lat : values.latitude;
  const lon = has(values, "lon") ? values.lon : values.longitude;
  if (lat == null || lon == null || String(lat).trim() === "" || String(lon).trim() === "") return undefined;
  const latitude = Number(lat), longitude = Number(lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return undefined;
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
};

export function displayProfileChanges(requested: Values, previous: Values = {}, restaurant: Values = {}): DisplayChange[] {
  const current = { ...restaurant, ...previous };
  for (const [short, long] of [["lat", "latitude"], ["lon", "longitude"]]) {
    if (has(previous, long) && !has(previous, short)) current[short] = previous[long];
  }
  const next = { ...current, ...requested };
  for (const [short, long] of [["lat", "latitude"], ["lon", "longitude"]]) {
    if (has(requested, long) && !has(requested, short)) next[short] = requested[long];
  }
  const entries = Object.entries(requested);
  let locationAdded = false;
  const addedGroups = new Set<string>();
  return entries.flatMap(([field, value]) => {
    const group = Object.keys(GROUPS).find((key) => GROUPS[key].includes(field));
    if (group) {
      if (addedGroups.has(group)) return [];
      addedGroups.add(group);
      const fields = entries.map(([key]) => key).filter((key) => GROUPS[group].includes(key));
      return [{ field: group, fields, current: group === "bank_details" ? current.bank_name : groupLabel(group), requested: group === "bank_details" ? next.bank_name : groupLabel(group) }];
    }
    if (!LOCATION_FIELDS.has(field)) return [{ field, current: previous[field], requested: value }];
    if (locationAdded) return [];
    locationAdded = true;
    const coordinateChange = entries.some(([key]) => ["lat", "lon", "latitude", "longitude"].includes(key));
    return [{ field: "location", current: address(current), requested: address(next),
      currentMap: coordinateChange ? coordinates(current) : undefined,
      requestedMap: coordinateChange ? coordinates(next) : undefined }];
  });
}
