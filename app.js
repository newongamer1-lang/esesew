let currentLang = "en";
let verifiedPhone = "";
let existingUser = null;

document.addEventListener("DOMContentLoaded", () => {
  initNepalLocations();

  // 1. Select Language
  document.querySelectorAll("[data-lang]").forEach(btn => {
    btn.addEventListener("click", () => {
      currentLang = btn.dataset.lang;
      applyLang();
      showStep(2);
    });
  });

  // Back buttons
  document.querySelectorAll("[data-back]").forEach(btn => {
    btn.addEventListener("click", () => showStep(Number(btn.dataset.back)));
  });

  // 2. Send OTP
  document.getElementById("btnSendOtp").addEventListener("click", async () => {
    const code = document.getElementById("countryCode").value;
    const raw = document.getElementById("phoneInput").value.trim();
    const errEl = document.getElementById("step2Error");
    errEl.textContent = "";

    if (!/^[0-9]{7,14}$/.test(raw)) {
      errEl.textContent = "Enter a valid phone number.";
      return;
    }

    const phone = `${code}${raw}`;
    const res = await fetch("/api/send-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone })
    });
    const data = await res.json();
    if (!data.ok) {
      errEl.textContent = data.message || "Failed to send OTP";
      return;
    }

    document.getElementById("otpDisplay").textContent = data.otp;
    document.getElementById("otpArea").classList.remove("hidden");
  });

  // 2b. Verify OTP
  document.getElementById("btnVerifyOtp").addEventListener("click", async () => {
    const code = document.getElementById("countryCode").value;
    const raw = document.getElementById("phoneInput").value.trim();
    const otp = document.getElementById("otpInput").value.trim();
    const errEl = document.getElementById("step2Error");
    errEl.textContent = "";

    const phone = `${code}${raw}`;
    const res = await fetch("/api/verify-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, otp })
    });
    const data = await res.json();

    if (!data.ok) {
      errEl.textContent = data.message || "Invalid OTP";
      return;
    }

    verifiedPhone = phone;
    existingUser = data.user;
    setupStep3();
    showStep(3);
  });

  // 3. Enter New Data vs Change Data
  document.getElementById("btnNewData").addEventListener("click", () => {
    document.getElementById("userForm").reset();
    document.getElementById("formError").textContent = "";
    document.getElementById("formSuccess").textContent = "";
    updateDistricts();
    showStep(4);
  });

  document.getElementById("btnChangeData").addEventListener("click", () => {
    if (!existingUser) return;
    fillForm(existingUser);
    showStep(4);
  });

  // 4. Submit Form -> Backend saves to koolp/
  document.getElementById("userForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("formError");
    const okEl = document.getElementById("formSuccess");
    errEl.textContent = "";
    okEl.textContent = "";

    const emergencyContacts = Array.from(document.querySelectorAll(".em-contact")).map(i => i.value.trim());

    const payload = {
      phone: verifiedPhone,
      language: currentLang,
      name: document.getElementById("fullName").value.trim(),
      location: {
        province: document.getElementById("province").value,
        district: document.getElementById("district").value,
        municipality: document.getElementById("municipality").value.trim(),
        ward: document.getElementById("ward").value.trim(),
        tole: document.getElementById("tole").value.trim()
      },
      dob: document.getElementById("dob").value,
      healthProblem: document.getElementById("healthProblem").value.trim(),
      healthDescription: document.getElementById("healthDescription").value.trim(),
      emergencyContacts,
      bloodGroup: document.getElementById("bloodGroup").value,
      organDonor: document.getElementById("organDonor").value
    };

    const res = await fetch("/api/save-user", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!data.ok) {
      errEl.textContent = data.message || "Error saving data";
      return;
    }

    existingUser = data.user;
    okEl.textContent = "✓ Data saved successfully into koolp folder!";
  });
});

function showStep(n) {
  document.querySelectorAll(".card").forEach(c => c.classList.remove("active"));
  document.getElementById(`step-${n}`).classList.add("active");
}

function applyLang() {
  const dict = I18N[currentLang] || I18N.en;
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.dataset.i18n;
    if (dict[key]) el.textContent = dict[key];
  });
  document.querySelectorAll("[data-i18n-ph]").forEach(el => {
    const key = el.dataset.i18nPh;
    if (dict[key]) el.placeholder = dict[key];
  });
}

function setupStep3() {
  document.getElementById("verifiedPhoneTag").textContent = `✓ ${verifiedPhone}`;
  const btnChange = document.getElementById("btnChangeData");
  const note = document.getElementById("modeNote");

  if (existingUser) {
    btnChange.disabled = false;
    note.textContent = `Existing record found for ${existingUser.name}. Select "Change Data" to update or "Enter New Data" to overwrite.`;
  } else {
    btnChange.disabled = true;
    note.textContent = "No previous record found for this phone number. Please select 'Enter New Data'.";
  }
}

function initNepalLocations() {
  const provSelect = document.getElementById("province");
  provSelect.innerHTML = `<option value="">-- Province --</option>`;
  Object.keys(NEPAL_LOCATIONS).forEach(prov => {
    const opt = document.createElement("option");
    opt.value = prov;
    opt.textContent = prov;
    provSelect.appendChild(opt);
  });
  provSelect.addEventListener("change", updateDistricts);
  updateDistricts();
}

function updateDistricts() {
  const prov = document.getElementById("province").value;
  const distSelect = document.getElementById("district");
  distSelect.innerHTML = `<option value="">-- District --</option>`;
  (NEPAL_LOCATIONS[prov] || []).forEach(dist => {
    const opt = document.createElement("option");
    opt.value = dist;
    opt.textContent = dist;
    distSelect.appendChild(opt);
  });
}

function fillForm(user) {
  document.getElementById("formError").textContent = "";
  document.getElementById("formSuccess").textContent = "";
  document.getElementById("fullName").value = user.name || "";
  if (user.location) {
    document.getElementById("province").value = user.location.province || "";
    updateDistricts();
    document.getElementById("district").value = user.location.district || "";
    document.getElementById("municipality").value = user.location.municipality || "";
    document.getElementById("ward").value = user.location.ward || "";
    document.getElementById("tole").value = user.location.tole || "";
  }
  document.getElementById("dob").value = user.dob || "";
  document.getElementById("healthProblem").value = user.healthProblem || "";
  document.getElementById("healthDescription").value = user.healthDescription || "";

  const inputs = document.querySelectorAll(".em-contact");
  (user.emergencyContacts || []).forEach((num, idx) => {
    if (inputs[idx]) inputs[idx].value = num;
  });

  document.getElementById("bloodGroup").value = user.bloodGroup || "";
  document.getElementById("organDonor").value = user.organDonor || "";
}
