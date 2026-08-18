/**
 * student.js — Student dashboard behavior.
 * Read-only: look up a record by Certificate ID and generate a
 * verification QR code. No wallet connection is required to use this
 * page, but we still show wallet state in the header if one is available.
 */
(() => {
  const form = document.getElementById("lookup-form");
  const lookupBtn = document.getElementById("lookup-btn");

  async function initHeader() {
    const existing = await ChainAPI.getConnectedAddressSilently();
    App.setWalletChip(existing);
  }

  // If the page was opened from a QR code (verify.html?id=...), a student
  // might land here too via a shared link — support the same ?id= param
  // for convenience by pre-filling and auto-looking-up.
  function prefillFromQuery() {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    if (id) {
      document.getElementById("lookupId").value = id;
      form.requestSubmit();
    }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    App.clearAlert("lookup-alert");
    document.getElementById("record-card").classList.add("hidden");
    document.getElementById("qr-card").classList.add("hidden");

    const certificateId = document.getElementById("lookupId").value.trim();
    if (!certificateId) return;

    lookupBtn.disabled = true;
    lookupBtn.innerHTML = `<span class="spinner"></span> Fetching...`;

    try {
      const contract = await ChainAPI.getReadContract();
      const r = await contract.getRecord(certificateId);

      if (!r.exists) {
        App.showAlert("lookup-alert", `No record found for Certificate ID "${certificateId}".`);
        return;
      }

      const dbRecord = await fetchDatabaseRecord(certificateId).catch(() => null);
      renderRecord(certificateId, r, dbRecord);
      renderQr(certificateId);
    } catch (err) {
      App.showAlert("lookup-alert", App.describeError(err));
    } finally {
      lookupBtn.disabled = false;
      lookupBtn.textContent = "Fetch record";
    }
  });

  async function fetchDatabaseRecord(certificateId) {
    const response = await App.apiRequest(`/students/certificate/${encodeURIComponent(certificateId)}`);
    return response?.data || null;
  }

  function compareFields(blockchainRecord, dbRecord, certificateId) {
    if (!dbRecord) return { match: false, status: "Database not found" };
    const blockchain = {
      studentId: String(blockchainRecord.studentId || "").trim(),
      name: String(blockchainRecord.studentName || "").trim(),
      university: String(blockchainRecord.university || "").trim(),
      degree: String(blockchainRecord.degree || "").trim(),
      course: String(blockchainRecord.courseName || "").trim(),
      graduationYear: Number(blockchainRecord.graduationYear),
      cgpa: Number(ChainAPI.cgpaFromContractValue(blockchainRecord.cgpaTimesTen)),
      certificateId: String(certificateId || "").trim(),
    };
    const db = {
      studentId: String(dbRecord.studentId || "").trim(),
      name: String(dbRecord.name || "").trim(),
      university: String(dbRecord.university || "").trim(),
      degree: String(dbRecord.degree || "").trim(),
      course: String(dbRecord.course || "").trim(),
      graduationYear: Number(dbRecord.graduationYear),
      cgpa: Number(dbRecord.cgpa),
      certificateId: String(dbRecord.certificateId || "").trim(),
    };

    const keys = Object.keys(blockchain);
    const match = keys.every((key) => String(blockchain[key]).toLowerCase() === String(db[key]).toLowerCase());
    return { match, status: match ? "Matched" : "Mismatch" };
  }

  function renderRecord(certificateId, r, dbRecord) {
    const card = document.getElementById("record-card");
    const dl = document.getElementById("record-details");
    const compare = compareFields(r, dbRecord, certificateId);
    const dbStatus = dbRecord ? "Found" : "Not found";

    dl.innerHTML = `
      <dt>Certificate ID</dt><dd>${certificateId}</dd>
      <dt>Student</dt><dd>${r.studentName} (${r.studentId})</dd>
      <dt>University</dt><dd>${r.university}</dd>
      <dt>Degree</dt><dd>${r.degree}</dd>
      <dt>Course</dt><dd>${r.courseName}</dd>
      <dt>Graduation year</dt><dd>${r.graduationYear}</dd>
      <dt>CGPA</dt><dd>${ChainAPI.cgpaFromContractValue(r.cgpaTimesTen)}</dd>
      <dt>Issuer wallet</dt><dd>${r.issuer}</dd>
      <dt>Issued on</dt><dd>${ChainAPI.formatTimestamp(r.timestamp)}</dd>
      <dt>Blockchain status</dt><dd>Verified</dd>
      <dt>Database status</dt><dd>${dbStatus}</dd>
      <dt>Record match</dt><dd>${compare.match ? "Yes" : "No"}</dd>
      <dt>Transaction hash</dt><dd>${dbRecord?.transactionHash || "Not stored in MongoDB"}</dd>
      <dt>Certificate hash</dt><dd>${r.certificateHash}</dd>
    `;
    card.classList.remove("hidden");
  }

  function renderQr(certificateId) {
    const wrap = document.getElementById("qr-canvas");
    wrap.innerHTML = ""; // clear any previous QR
    const url = `${window.location.origin}${window.location.pathname.replace("student.html", "verify.html")}?id=${encodeURIComponent(certificateId)}`;

    // eslint-disable-next-line no-undef
    new QRCode(wrap, {
      text: url,
      width: 140,
      height: 140,
      colorDark: "#131c2e",
      colorLight: "#ffffff",
    });

    document.getElementById("qr-link").textContent = url;
    document.getElementById("qr-card").classList.remove("hidden");
  }

  initHeader().then(prefillFromQuery);
})();
