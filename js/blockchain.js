/**
 * blockchain.js
 * ---------------------------------------------------------
 * Shared blockchain + MetaMask layer for the Student Records
 * application.
 * ---------------------------------------------------------
 */

// ===========================================================
// SEPOLIA CONFIGURATION
// ===========================================================

// Deployed StudentRecords contract address on Sepolia
const CONTRACT_ADDRESS = "0x7Ae88F58a656cf9C9Bde00b62900F5DECe72f742";

// Sepolia RPC
const SEPOLIA_RPC_URL = "https://ethereum-sepolia-rpc.publicnode.com";

// Sepolia chain ID
const EXPECTED_CHAIN_ID = 11155111;

// Sepolia chain ID in hexadecimal
const SEPOLIA_CHAIN_ID_HEX = "0xaa36a7";


// ===========================================================
// CONTRACT ADDRESS VALIDATION
// ===========================================================

function isValidContractAddress(address) {
  return (
    /^0x[a-fA-F0-9]{40}$/.test(address) &&
    address !== "0x0000000000000000000000000000000000000000"
  );
}

function ensureContractAddress() {
  if (!isValidContractAddress(CONTRACT_ADDRESS)) {
    throw new Error(
      "INVALID_CONTRACT_ADDRESS"
    );
  }
}


// ===========================================================
// CHAIN API
// ===========================================================

const ChainAPI = (() => {

  let provider = null;
  let signer = null;
  let abi = null;


  // =========================================================
  // LOAD ABI
  // =========================================================

  async function loadAbi() {

    if (abi) {
      return abi;
    }

    const res = await fetch("abi/StudentRecords.json");

    if (!res.ok) {
      throw new Error(
        "Could not load contract ABI from abi/StudentRecords.json"
      );
    }

    abi = await res.json();

    return abi;
  }


  // =========================================================
  // METAMASK CHECK
  // =========================================================

  function isMetaMaskInstalled() {
    return typeof window.ethereum !== "undefined";
  }


  // =========================================================
  // SWITCH METAMASK TO SEPOLIA
  // =========================================================

  async function switchToSepolia() {

    if (!isMetaMaskInstalled()) {
      throw new Error("METAMASK_NOT_INSTALLED");
    }

    try {

      const currentChainId =
        await window.ethereum.request({
          method: "eth_chainId"
        });

      console.log("Current MetaMask chain:", currentChainId);

      if (
        currentChainId.toLowerCase() ===
        SEPOLIA_CHAIN_ID_HEX.toLowerCase()
      ) {
        console.log("Already connected to Sepolia");
        return;
      }

      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [
          {
            chainId: SEPOLIA_CHAIN_ID_HEX
          }
        ]
      });

      console.log("Switched to Sepolia");

    } catch (error) {

      console.error("Network switch error:", error);

      if (error.code === 4902) {

        try {

          await window.ethereum.request({
            method: "wallet_addEthereumChain",
            params: [
              {
                chainId: SEPOLIA_CHAIN_ID_HEX,
                chainName: "Sepolia",

                nativeCurrency: {
                  name: "Sepolia Ether",
                  symbol: "ETH",
                  decimals: 18
                },

                rpcUrls: [
                  SEPOLIA_RPC_URL
                ],

                blockExplorerUrls: []
              }
            ]
          });

          console.log("Sepolia network added");

        } catch (addError) {

          console.error(
            "Could not add Sepolia:",
            addError
          );

          throw addError;
        }

      } else {

        throw error;
      }
    }
  }


  // =========================================================
  // CONNECT WALLET
  // =========================================================

  async function connectWallet() {

    if (!isMetaMaskInstalled()) {
      throw new Error("METAMASK_NOT_INSTALLED");
    }

    // -------------------------------------------------------
    // STEP 1: Switch MetaMask to Sepolia
    // -------------------------------------------------------

    await switchToSepolia();


    // -------------------------------------------------------
    // STEP 2: Request wallet account
    // -------------------------------------------------------

    const accounts =
      await window.ethereum.request({
        method: "eth_requestAccounts"
      });

    if (!accounts || accounts.length === 0) {
      throw new Error("NO_ACCOUNT_SELECTED");
    }


    // -------------------------------------------------------
    // STEP 3: Create ethers provider
    // -------------------------------------------------------

    provider =
      new ethers.BrowserProvider(
        window.ethereum
      );


    // -------------------------------------------------------
    // STEP 4: Get signer
    // -------------------------------------------------------

    signer =
      await provider.getSigner();


    // -------------------------------------------------------
    // STEP 5: Listen for MetaMask changes
    // -------------------------------------------------------

    window.ethereum.removeAllListeners?.(
      "accountsChanged"
    );

    window.ethereum.removeAllListeners?.(
      "chainChanged"
    );


    window.ethereum.on?.(
      "accountsChanged",
      () => {
        window.location.reload();
      }
    );


    window.ethereum.on?.(
      "chainChanged",
      () => {
        window.location.reload();
      }
    );


    console.log(
      "Wallet connected:",
      accounts[0]
    );


    return accounts[0];
  }


  // =========================================================
  // GET CONNECTED ACCOUNT WITHOUT POPUP
  // =========================================================

  async function getConnectedAddressSilently() {

    if (!isMetaMaskInstalled()) {
      return null;
    }

    const accounts =
      await window.ethereum.request({
        method: "eth_accounts"
      });

    if (
      accounts &&
      accounts.length > 0
    ) {

      provider =
        new ethers.BrowserProvider(
          window.ethereum
        );

      signer =
        await provider.getSigner();

      return accounts[0];
    }

    return null;
  }


  // =========================================================
  // CHECK NETWORK
  // =========================================================

  async function checkNetwork() {

    if (!isMetaMaskInstalled()) {
      return {
        ok: false,
        chainId: null
      };
    }

    if (!provider) {

      provider =
        new ethers.BrowserProvider(
          window.ethereum
        );
    }

    const network =
      await provider.getNetwork();

    const chainId =
      Number(network.chainId);

    return {
      ok: chainId === EXPECTED_CHAIN_ID,
      chainId: chainId
    };
  }


  // =========================================================
  // READ CONTRACT
  // =========================================================

  async function getReadContract() {

    ensureContractAddress();

    const contractAbi =
      await loadAbi();

    const readProvider =
      provider ||
      new ethers.JsonRpcProvider(
        SEPOLIA_RPC_URL
      );

    return new ethers.Contract(
      CONTRACT_ADDRESS,
      contractAbi,
      readProvider
    );
  }


  // =========================================================
  // WRITE CONTRACT
  // =========================================================

  async function getWriteContract() {

    if (!signer) {
      throw new Error(
        "WALLET_NOT_CONNECTED"
      );
    }

    // Make sure MetaMask is on Sepolia
    const network =
      await provider.getNetwork();

    const chainId =
      Number(network.chainId);

    if (chainId !== EXPECTED_CHAIN_ID) {

      throw new Error(
        "WRONG_NETWORK"
      );
    }

    ensureContractAddress();

    const contractAbi =
      await loadAbi();

    return new ethers.Contract(
      CONTRACT_ADDRESS,
      contractAbi,
      signer
    );
  }


  // =========================================================
  // GET SIGNER ADDRESS
  // =========================================================

  async function getSignerAddress() {

    if (!signer) {
      return null;
    }

    return await signer.getAddress();
  }


  // =========================================================
  // SHORTEN ADDRESS
  // =========================================================

  function shortenAddress(address) {

    if (!address) {
      return "";
    }

    return (
      address.slice(0, 6) +
      "..." +
      address.slice(-4)
    );
  }


  // =========================================================
  // FILE HASHING
  // =========================================================

  async function hashFile(file) {

    const buffer =
      await file.arrayBuffer();

    const digest =
      await crypto.subtle.digest(
        "SHA-256",
        buffer
      );

    return bufferToHex(digest);
  }


  function bufferToHex(buffer) {

    const bytes =
      new Uint8Array(buffer);

    let hex = "0x";

    for (
      let i = 0;
      i < bytes.length;
      i++
    ) {

      hex +=
        bytes[i]
          .toString(16)
          .padStart(2, "0");
    }

    return hex;
  }


  // =========================================================
  // CGPA HELPERS
  // =========================================================

  function cgpaToContractValue(cgpaFloat) {

    // Example:
    // 8.7 -> 87

    return Math.round(
      parseFloat(cgpaFloat) * 10
    );
  }


  function cgpaFromContractValue(
    cgpaTimesTen
  ) {

    return (
      Number(cgpaTimesTen) / 10
    ).toFixed(1);
  }


  // =========================================================
  // TIMESTAMP
  // =========================================================

  function formatTimestamp(unixSeconds) {

    const n =
      Number(unixSeconds);

    if (!n) {
      return "—";
    }

    return new Date(
      n * 1000
    ).toLocaleString();
  }


  // =========================================================
  // RETURN PUBLIC API
  // =========================================================

  return {

    isMetaMaskInstalled,

    connectWallet,

    switchToSepolia,

    getConnectedAddressSilently,

    checkNetwork,

    getReadContract,

    getWriteContract,

    getSignerAddress,

    shortenAddress,

    hashFile,

    cgpaToContractValue,

    cgpaFromContractValue,

    formatTimestamp,

    CONTRACT_ADDRESS,

    EXPECTED_CHAIN_ID

  };

})();


// ===========================================================
// GLOBAL API
// ===========================================================

window.ChainAPI = ChainAPI;