/**
 * university.js — University dashboard behavior.
 * Handles: wallet connect, hashing + issuing a new record (write tx),
 * and listing records issued by the connected wallet (read).
 */
(() => {
  let connectedAddress = null;
  let pendingHash = null; // hash of the currently-selected certificate file

  const connectBtn = document.getElementById("connect-btn");
  const submitBtn = document.getElementById("submit-btn");
  const refreshBtn = document.getElementById("refresh-btn");
  const fileInput = document.getElementById("certificateFile");
  const hashPreview = document.getElementById("hash-preview");
  const form = document.getElementById("issue-form");

  async function init() {
    const existing = await ChainAPI.getConnectedAddressSilently();
    if (existing) {
      connectedAddress = existing;
      App.setWalletChip(existing);
      connectBtn.textContent = "Wallet connected";
      await refreshNetworkStat();
      await loadRecords();
    }
    await loadTotalRecords();
    await loadDbRecordCount();
  }

  connectBtn.addEventListener("click", async () => {
    connectBtn.disabled = true;
    connectBtn.textContent = "Connecting...";
    try {
      connectedAddress = await ChainAPI.connectWallet();
      App.setWalletChip(connectedAddress);
      connectBtn.textContent = "Wallet connected";
      App.clearAlert("global-alert");
      await refreshNetworkStat();
      await loadRecords();
      await loadTotalRecords();
      await loadDbRecordCount();
    } catch (err) {
      connectBtn.textContent = "Connect MetaMask";
      App.showAlert("global-alert", App.describeError(err));
    } finally {
      connectBtn.disabled = false;
    }
  });

  async function refreshNetworkStat() {
    const el = document.getElementById("stat-network");
    try {
      const { ok, chainId } = await ChainAPI.checkNetwork();
      const label = App.formatNetworkName(chainId);
      el.textContent = ok ? `${label} ✓` : `Wrong network (${label})`;
      el.style.color = ok ? "var(--brass-light)" : "var(--invalid)";
      if (!ok) {
        App.showAlert(
          "global-alert",
          `MetaMask is connected to chain ID ${chainId}, but this app expects Sepolia (chain ID ${ChainAPI.EXPECTED_CHAIN_ID}). Switch MetaMask to the Sepolia network.`,
          "error"
        );
      }
    } catch {
      el.textContent = "Unknown";
    }
  }

  async function loadTotalRecords() {
    try {
      const contract = await ChainAPI.getReadContract();
      const total = await contract.totalRecords();
      document.getElementById("stat-total").textContent = total.toString();
    } catch {
      document.getElementById("stat-total").textContent = "—";
    }
  }

  async function loadDbRecordCount() {
    try {
      const response = await App.apiRequest("/students");
      const count = response?.count ?? 0;
      document.getElementById("stat-db").textContent = count.toString();
    } catch (err) {
      console.warn("Database count unavailable:", err);
      document.getElementById("stat-db").textContent = "—";
    }
  }

  // ---- Hash the certificate as soon as a file is selected, so the
  // university can see the fingerprint before submitting the transaction.
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];
    if (!file) { pendingHash = null; hashPreview.textContent = ""; return; }
    hashPreview.textContent = "Computing SHA-256...";
    try {
      pendingHash = await ChainAPI.hashFile(file);
      hashPreview.innerHTML = `SHA-256: <span class="mono">${pendingHash.slice(0, 18)}…</span>`;
    } catch (err) {
      hashPreview.textContent = "Could not hash file.";
      pendingHash = null;
    }
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    App.clearAlert("form-alert");

    if (!connectedAddress) {
      App.showAlert("form-alert", "Connect your MetaMask wallet before issuing a certificate.");
      return;
    }
    if (!pendingHash) {
      App.showAlert("form-alert", "Select a certificate file — the hash hasn't been computed yet.");
      return;
    }

    const certificateId = document.getElementById("certificateId").value.trim();
    if (!certificateId) {
      App.showAlert("form-alert", "Certificate ID cannot be empty.");
      return;
    }

    const payload = {
      studentId: document.getElementById("studentId").value.trim(),
      studentName: document.getElementById("studentName").value.trim(),
      universityName: document.getElementById("universityName").value.trim(),
      degree: document.getElementById("degree").value.trim(),
      courseName: document.getElementById("courseName").value.trim(),
      gradYear: parseInt(document.getElementById("gradYear").value, 10),
      cgpaTimesTen: ChainAPI.cgpaToContractValue(document.getElementById("cgpa").value),
      certificateId,
      certificateHash: pendingHash,
    };

    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="spinner"></span> Waiting for MetaMask confirmation...`;

    try {
      const contract = await ChainAPI.getWriteContract();

      const tx = await contract.addRecord(
        payload.studentId,
        payload.studentName,
        payload.universityName,
        payload.degree,
        payload.courseName,
        payload.gradYear,
        payload.cgpaTimesTen,
        payload.certificateId,
        payload.certificateHash
      );

      submitBtn.innerHTML = `<span class="spinner"></span> Confirming on-chain...`;
      const receipt = await tx.wait();

      let databaseStatus = "Saved successfully";
      try {
        const dbPayload = {
          studentId: payload.studentId,
          name: payload.studentName,
          university: payload.universityName,
          degree: payload.degree,
          course: payload.courseName,
          graduationYear: payload.gradYear,
          cgpa: Number((payload.cgpaTimesTen / 10).toFixed(1)),
          certificateId: payload.certificateId,
          blockchainAddress: connectedAddress,
          transactionHash: receipt.hash,
        };
        await App.apiRequest("/students", {
          method: "POST",
          body: JSON.stringify(dbPayload),
        });
      } catch (error) {
        databaseStatus = `Database sync failed: ${App.describeError(error)}`;
        App.showAlert(
          "global-alert",
          `Blockchain transaction succeeded, but the database record did not save. Transaction hash: ${receipt.hash}. ${App.describeError(error)}`,
          "error"
        );
      }

      showSuccessModal({
        certificateId: payload.certificateId,
        studentName: payload.studentName,
        txHash: receipt.hash,
        databaseStatus,
      });

      form.reset();
      hashPreview.textContent = "";
      pendingHash = null;

      await loadRecords();
      await loadTotalRecords();
      await loadDbRecordCount();
    } catch (err) {
      App.showAlert("form-alert", App.describeError(err));
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Compute hash & issue on-chain";
    }
  });

  function showSuccessModal({ certificateId, studentName, txHash, databaseStatus }) {
    const modal = document.getElementById("success-modal");
    document.getElementById("modal-details").innerHTML = `
      <dl>
        <dt>Certificate ID</dt><dd>${certificateId}</dd>
        <dt>Student</dt><dd>${studentName}</dd>
        <dt>Transaction</dt><dd>${txHash}</dd>
        <dt>Database</dt><dd>${databaseStatus}</dd>
      </dl>`;
    modal.classList.add("open");
  }
  document.getElementById("modal-close").addEventListener("click", () => {
    document.getElementById("success-modal").classList.remove("open");
  });

  async function loadRecords() {
    const tbody = document.getElementById("records-body");
    tbody.innerHTML = `<tr class="empty-row"><td colspan="4">Loading records...</td></tr>`;
    try {
      const contract = await ChainAPI.getReadContract();
      const allIds = await contract.getAllCertificateIds();

      // Filter to records issued by the connected wallet.
      const mine = [];
      for (const id of allIds) {
        const r = await contract.getRecord(id);
        if (r.issuer.toLowerCase() === connectedAddress.toLowerCase()) {
          mine.push({ id, ...r });
        }
      }

      if (mine.length === 0) {
        tbody.innerHTML = `<tr class="empty-row"><td colspan="4">No records issued by this wallet yet.</td></tr>`;
        return;
      }

      tbody.innerHTML = mine.map((r) => `
        <tr>
          <td>${r.certificateId}</td>
          <td>${r.studentName}</td>
          <td>${r.degree}</td>
          <td class="mono">${ChainAPI.shortenAddress(r.certificateHash)}</td>
        </tr>
      `).join("");
    } catch (err) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="4">Could not load records: ${App.describeError(err)}</td></tr>`;
    }
  }

  refreshBtn.addEventListener("click", async () => {
    if (connectedAddress) {
      await loadRecords();
      await loadDbRecordCount();
    }
  });

  init();
})();
