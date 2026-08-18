/**
 * app.js
 * Small shared helpers for the header: marking the active nav link and
 * rendering the wallet chip. Page-specific scripts (university.js,
 * student.js, verify.js) call App.setWalletChip() once they know the
 * connection state; they own the actual connect/disconnect logic via
 * ChainAPI in blockchain.js.
 */
const API_BASE_URL = "http://localhost:5000/api";

const App = (() => {
  function markActiveNav() {
    const current = window.location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll(".nav-links a").forEach((link) => {
      const href = link.getAttribute("href");
      if (href === current) link.classList.add("active");
    });
  }

  /**
   * @param {string|null} address - connected wallet address, or null if disconnected
   */
  function setWalletChip(address) {
    const chip = document.getElementById("wallet-chip");
    if (!chip) return;
    if (address) {
      chip.classList.add("connected");
      chip.innerHTML = `<span class="dot"></span><span class="mono">${ChainAPI.shortenAddress(address)}</span>`;
    } else {
      chip.classList.remove("connected");
      chip.innerHTML = `<span class="dot"></span><span>Not connected</span>`;
    }
  }

  function showAlert(containerId, message, type = "error") {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = `<div class="alert alert-${type}">${message}</div>`;
    el.classList.remove("hidden");
  }

  function clearAlert(containerId) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = "";
    el.classList.add("hidden");
  }

  async function apiRequest(endpoint, options = {}) {
    const url = `${API_BASE_URL}${endpoint}`;
    const response = await fetch(url, {
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      ...options,
    });

    let payload = null;
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      payload = await response.json();
    }

    if (!response.ok) {
      const message = payload?.message || `Request failed with status ${response.status}`;
      const errors = payload?.errors ? ` ${payload.errors.join("; ")}` : "";
      throw new Error(`${message}${errors}`);
    }

    return payload;
  }

  function formatNetworkName(chainId) {
    const id = Number(chainId);
    if (id === 1) return "Ethereum Mainnet";
    if (id === 11155111) return "Sepolia";
    if (id === 1337) return "Ganache";
    if (id === 5777) return "Ganache";
    return `Chain ${id}`;
  }

  /** Human-readable message for common MetaMask / contract failure cases. */
  function describeError(err) {
    const raw = (err && err.message) || String(err);
    const msg = raw.toLowerCase();

    if (msg.includes("invalid_contract_address")) {
      return "The StudentRecords contract address is missing or invalid. The contract address in js/blockchain.js is set to the deployed Sepolia address.";
    }
    if (msg.includes("fetch failed") || msg.includes("failed to fetch") || msg.includes("networkerror")) {
      return "The backend is not available. Start the Node.js API server and make sure MongoDB is running.";
    }
    if (msg.includes("metamask_not_installed")) {
      return "MetaMask is not installed. Install the MetaMask browser extension, then reload this page.";
    }
    if (msg.includes("wallet_not_connected")) {
      return "Connect your wallet first, then try again.";
    }
    if (msg.includes("user rejected") || msg.includes("action_rejected") || err?.code === 4001) {
      return "Transaction was rejected in MetaMask.";
    }
    if (msg.includes("certificate id already exists")) {
      return "That Certificate ID has already been issued. Use a different Certificate ID.";
    }
    if (msg.includes("not an authorized issuer")) {
      return "This wallet is not authorized to issue records. Connect the university wallet, or ask the admin to authorize this address.";
    }
    if (msg.includes("insufficient funds")) {
      return "This account has no Sepolia ETH to pay gas fees. Get testnet ETH from the Sepolia faucet (https://sepoliafaucet.com or https://www.alchemy.com/faucets/ethereum).";
    }
    if (msg.includes("could not reach") || msg.includes("networkerror")) {
      return "Could not reach the Sepolia network. Make sure MetaMask is connected to Sepolia and the RPC is available.";
    }
    if (msg.includes("duplicate student id") || msg.includes("duplicate certificate id")) {
      return "A record with the same student or certificate ID already exists in the database.";
    }
    return raw.length > 180 ? "Something went wrong processing that transaction. Check the browser console for details." : raw;
  }

  document.addEventListener("DOMContentLoaded", markActiveNav);

  return { setWalletChip, showAlert, clearAlert, apiRequest, formatNetworkName, describeError };
})();
