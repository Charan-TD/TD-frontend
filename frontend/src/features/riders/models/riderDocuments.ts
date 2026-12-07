type Data = Record<string, unknown>;

/** Approval details may contain a nested rider; the rider-details response is flat. */
export function riderRecord(data: Data): Data {
  const rider = data.rider;
  if (rider && typeof rider === "object" && !Array.isArray(rider)) return rider as Data;
  return ["rider_name", "phone_number", "rider_profile_img", "aadhaar_img", "license_img"].some((key) => key in data) ? data : {};
}

const DOCUMENTS = [
  { label: "Aadhaar", fields: ["aadhaar_img", "aadhaar_doc", "aadhaar_document", "aadhaar_img_url", "aadhaar_document_url"] },
  { label: "Driving licence", fields: ["license_img", "license_doc", "license_document", "license_img_url", "license_document_url"] },
  { label: "Vehicle RC", fields: ["bike_rc_img", "bike_rc_doc", "bike_rc_document", "bike_rc_img_url", "bike_rc_document_url"] },
  { label: "Police clearance", fields: ["police_clearance_doc", "police_clearance_document", "police_clearance_doc_url"] },
  { label: "Photo", fields: ["rider_profile_img", "rider_profile_img_url", "profile_image_url"] },
  { label: "PAN", fields: ["pan_img", "pan_doc", "pan_document", "pan_img_url", "pan_document_url"] },
];

/** Signed URLs can be null or omitted even when a document was submitted. */
export function riderDocuments(rider: Data) {
  const fields = new Map(Object.entries(rider).map(([key, value]) => [key.toLowerCase(), value]));
  return DOCUMENTS.map(({ label, fields: names }) => ({
    label,
    available: names.some((name) => {
      const value = fields.get(name);
      return typeof value === "string" && value.trim().length > 0;
    }),
  }));
}
