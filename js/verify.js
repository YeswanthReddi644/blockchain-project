/**
 * verify.js — Verifier page behavior.
 * Read-only + local hashing: fetch the on-chain record for a Certificate ID,
 * hash the uploaded file in-browser, and compare the two hashes.
 */
(() => {
  const form = document.getElementById("verify-form");
  const verifyBtn = document.getElementById("verify-btn");
  const fileInput = document.getElementById("certFile");
  const hashPreview = document.getElementById("hash-preview");
  let pendingHash = null;

  async function initHeader() {
    const existing = await ChainAPI.getConnectedAddressSilently();
    App.setWalletChip(existing);
  }

  function prefillFromQuery() {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    if (id) document.getElementById("certId").value = id;
  }

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];
    if (!file) { pendingHash = null; hashPreview.textContent = ""; return; }
    hashPreview.textContent = "Computing SHA-256...";
    try {
      pendingHash = await ChainAPI.hashFile(file);
      hashPreview.innerHTML = `SHA-256: <span class="mono">${pendingHash.slice(0, 18)}…</span>`;
    } catch {
      hashPreview.textContent = "Could not hash file.";
      pendingHash = null;
    }
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    App.clearAlert("form-alert");

    const certificateId = document.getElementById("certId").value.trim();
    if (!certificateId) return;

    if (!fileInput.files[0]) {
      App.showAlert("form-alert", "Upload the certificate file you were given.");
      return;
    }
    if (!pendingHash) {
      App.showAlert("form-alert", "Still hashing the file — try again in a moment.");
      return;
    }

    verifyBtn.disabled = true;
    verifyBtn.innerHTML = `<span class="spinner"></span> Checking against blockchain...`;

    try {
      const contract = await ChainAPI.getReadContract();
      const record = await contract.getRecord(certificateId);

      if (!record.exists) {
        renderNotFound(certificateId);
        return;
      }

      const dbRecord = await fetchDatabaseRecord(certificateId).catch(() => null);
      const isValid = await contract.verifyCertificate(certificateId, pendingHash);
      renderResult(isValid, certificateId, record, dbRecord);
    } catch (err) {
      App.showAlert("form-alert", App.describeError(err));
    } finally {
      verifyBtn.disabled = false;
      verifyBtn.textContent = "Verify certificate";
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
    const match = Object.keys(blockchain).every((key) => String(blockchain[key]).toLowerCase() === String(db[key]).toLowerCase());
    return { match, status: match ? "Matched" : "Mismatch" };
  }

  function renderNotFound(certificateId) {
    document.getElementById("placeholder-card").classList.add("hidden");
    const wrap = document.getElementById("result-wrap");
    wrap.classList.remove("hidden");
    wrap.innerHTML = `
      <div class="result-panel is-invalid">
        <div class="seal seal-invalid">No<br/>Record</div>
        <div>
          <h3>Certificate not found</h3>
          <p style="margin:0;">No record exists on-chain for Certificate ID "${certificateId}". Double-check the ID with the issuing university.</p>
        </div>
      </div>`;
  }

  function renderResult(isValid, certificateId, r, dbRecord) {
    document.getElementById("placeholder-card").classList.add("hidden");
    const wrap = document.getElementById("result-wrap");
    wrap.classList.remove("hidden");
    const compare = compareFields(r, dbRecord, certificateId);
    const dbStatus = dbRecord ? "Found" : "Not found";

    if (isValid) {
      wrap.innerHTML = `
        <div class="result-panel is-valid">
          <div class="seal seal-verified">Verified<br/>✓</div>
          <div>
            <h3>✓ Certificate verified</h3>
            <p style="margin:0 0 10px;">The uploaded file's fingerprint matches what was sealed on-chain by the issuing university.</p>
            <div class="result-details">
              <dl>
                <dt>Certificate ID</dt><dd>${certificateId}</dd>
                <dt>Student</dt><dd>${r.studentName}</dd>
                <dt>Degree</dt><dd>${r.degree}</dd>
                <dt>University</dt><dd>${r.university}</dd>
                <dt>Graduation year</dt><dd>${r.graduationYear}</dd>
                <dt>Blockchain status</dt><dd>Verified</dd>
                <dt>Database status</dt><dd>${dbStatus}</dd>
                <dt>Record match</dt><dd>${compare.match ? "Yes" : "No"}</dd>
                <dt>Issuer</dt><dd>${r.issuer}</dd>
                <dt>Transaction hash</dt><dd>${dbRecord?.transactionHash || "Not stored in MongoDB"}</dd>
              </dl>
            </div>
          </div>
        </div>`;
    } else {
      wrap.innerHTML = `
        <div class="result-panel is-invalid">
          <div class="seal seal-invalid">Invalid<br/>✕</div>
          <div>
            <h3>✕ Certificate invalid</h3>
            <p style="margin:0;">The uploaded certificate's hash does not match the hash stored on the blockchain for Certificate ID "${certificateId}". The file may have been altered, or does not match this certificate.</p>
            <div class="result-details">
              <dl>
                <dt>Database status</dt><dd>${dbStatus}</dd>
                <dt>Record match</dt><dd>${compare.match ? "Yes" : "No"}</dd>
              </dl>
            </div>
          </div>
        </div>`;
    }
  }

  initHeader().then(prefillFromQuery);
})();
