const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

const KOOLP_DIR = path.join(__dirname, "koolp");
const DB_FILE = path.join(KOOLP_DIR, "users_data.json");

if (!fs.existsSync(KOOLP_DIR)) {
  fs.mkdirSync(KOOLP_DIR, { recursive: true });
}
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify({}, null, 2), "utf8");
}

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const otpStore = new Map();

function readDatabase() {
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
  } catch {
    return {};
  }
}

function writeDatabase(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
}

function normalizePhone(phone) {
  return String(phone || "").replace(/[^+0-9]/g, "").trim();
}

// 1. Send OTP
app.post("/api/send-otp", (req, res) => {
  const phone = normalizePhone(req.body.phone);
  if (!phone || phone.length < 8) {
    return res.status(400).json({ ok: false, message: "Invalid phone number" });
  }
  const otp = String(Math.floor(1000 + Math.random() * 9000));
  otpStore.set(phone, {
    otp,
    expiresAt: Date.now() + 5 * 60 * 1000,
    verified: false
  });
  console.log(`[OTP] ${phone} -> ${otp}`);
  res.json({ ok: true, otp });
});

// 2. Verify OTP & check if phone already exists in koolp/users_data.json
app.post("/api/verify-otp", (req, res) => {
  const phone = normalizePhone(req.body.phone);
  const otp = String(req.body.otp || "").trim();
  const record = otpStore.get(phone);

  if (!record || record.expiresAt < Date.now()) {
    return res.status(400).json({ ok: false, message: "OTP expired or not requested" });
  }
  if (record.otp !== otp) {
    return res.status(400).json({ ok: false, message: "Incorrect OTP" });
  }

  record.verified = true;
  otpStore.set(phone, record);

  const db = readDatabase();
  const existingUser = db[phone] || null;
  res.json({ ok: true, exists: Boolean(existingUser), user: existingUser });
});

// 3. Save or Update user data inside koolp folder (no duplicate phone keys)
app.post("/api/save-user", (req, res) => {
  const phone = normalizePhone(req.body.phone);
  const otpRecord = otpStore.get(phone);

  if (!otpRecord || !otpRecord.verified) {
    return res.status(403).json({ ok: false, message: "Phone not verified via OTP" });
  }

  const {
    language,
    name,
    location,
    dob,
    healthProblem,
    healthDescription,
    emergencyContacts,
    bloodGroup,
    organDonor
  } = req.body;

  if (!name || !dob || !bloodGroup || !organDonor || !location || !location.province || !location.district || !location.municipality || !location.ward) {
    return res.status(400).json({ ok: false, message: "All required fields must be filled" });
  }

  if (!Array.isArray(emergencyContacts) || emergencyContacts.length !== 5 || emergencyContacts.some(c => !String(c || "").trim())) {
    return res.status(400).json({ ok: false, message: "Exactly 5 emergency contact numbers are required" });
  }

  const db = readDatabase();
  const now = new Date().toISOString();

  const userPayload = {
    phone,
    language: language || "en",
    name: String(name).trim(),
    location: {
      province: String(location.province).trim(),
      district: String(location.district).trim(),
      municipality: String(location.municipality).trim(),
      ward: String(location.ward).trim(),
      tole: String(location.tole || "").trim()
    },
    dob: String(dob).trim(),
    healthProblem: String(healthProblem || "").trim(),
    healthDescription: String(healthDescription || "").trim(),
    emergencyContacts: emergencyContacts.map(c => String(c).trim()),
    bloodGroup: String(bloodGroup).trim(),
    organDonor: String(organDonor).trim(),
    createdAt: db[phone] ? db[phone].createdAt : now,
    updatedAt: now
  };

  // Keyed strictly by verified phone number -> zero redundancy
  db[phone] = userPayload;
  writeDatabase(db);

  // Also write/overwrite individual file per verified phone inside koolp/
  const safePhoneFile = phone.replace(/[^0-9]/g, "");
  fs.writeFileSync(
    path.join(KOOLP_DIR, `user_${safePhoneFile}.json`),
    JSON.stringify(userPayload, null, 2),
    "utf8"
  );

  res.json({ ok: true, savedTo: "koolp", user: userPayload });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`All user records are saved inside: ${KOOLP_DIR}`);
});
