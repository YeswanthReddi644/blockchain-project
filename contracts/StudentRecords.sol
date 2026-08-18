// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title StudentRecords
 * @notice Stores tamper-evident academic record metadata (not the documents
 *         themselves) on-chain, and lets anyone verify a certificate hash
 *         against what was originally issued.
 *
 * Design notes:
 * - Only an "authorized issuer" (a university wallet) can add records.
 *   For this student-project prototype, the contract deployer is
 *   automatically an authorized issuer, and the deployer (admin) can
 *   authorize additional university wallets.
 * - Certificate IDs must be unique (duplicate issuance is rejected).
 * - Reading records / verifying hashes is public and free (view functions
 *   cost no gas when called off-chain via a provider).
 */
contract StudentRecords {
    // ---------------------------------------------------------------
    // Data structures
    // ---------------------------------------------------------------

    struct AcademicRecord {
        string studentId;        // e.g. "KL2026CSE001"
        string studentName;      // e.g. "Rahul Kumar"
        string university;       // e.g. "KL University"
        string degree;           // e.g. "B.Tech Computer Science and Engineering"
        string courseName;       // e.g. "Computer Science and Engineering"
        uint16 graduationYear;   // e.g. 2026
        uint16 cgpaTimesTen;     // CGPA stored as integer *10 (Solidity has no floats). 8.7 -> 87
        string certificateId;    // e.g. "CERT-001"
        bytes32 certificateHash; // SHA-256 hash of the certificate file, computed in the browser
        address issuer;          // wallet address of the university that issued it
        uint256 timestamp;       // block timestamp at issuance
        bool exists;             // used to check existence / prevent duplicates
    }

    // ---------------------------------------------------------------
    // State
    // ---------------------------------------------------------------

    address public admin;

    // certificateId => record
    mapping(string => AcademicRecord) private records;

    // list of all certificate IDs ever issued (lets a UI enumerate records)
    string[] private allCertificateIds;

    // university wallet => allowed to issue records
    mapping(address => bool) public isAuthorizedIssuer;

    // ---------------------------------------------------------------
    // Events (the frontend listens to / reads these for tx confirmation
    // and for building "records issued" lists without re-querying everything)
    // ---------------------------------------------------------------

    event RecordAdded(
        string indexed certificateId,
        string studentId,
        address indexed issuer,
        uint256 timestamp
    );

    event IssuerAuthorized(address indexed issuer);
    event IssuerRevoked(address indexed issuer);

    // ---------------------------------------------------------------
    // Modifiers
    // ---------------------------------------------------------------

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can perform this action");
        _;
    }

    modifier onlyAuthorizedIssuer() {
        require(isAuthorizedIssuer[msg.sender], "Wallet is not an authorized issuer (university)");
        _;
    }

    // ---------------------------------------------------------------
    // Constructor
    // ---------------------------------------------------------------

    constructor() {
        admin = msg.sender;
        isAuthorizedIssuer[msg.sender] = true; // deployer is authorized by default
        emit IssuerAuthorized(msg.sender);
    }

    // ---------------------------------------------------------------
    // Admin functions
    // ---------------------------------------------------------------

    /// @notice Admin can authorize another wallet (e.g. a second university) to issue records.
    function authorizeIssuer(address issuerAddress) external onlyAdmin {
        require(issuerAddress != address(0), "Invalid address");
        isAuthorizedIssuer[issuerAddress] = true;
        emit IssuerAuthorized(issuerAddress);
    }

    /// @notice Admin can revoke a university's ability to issue new records.
    /// Existing records they already issued remain valid and untouched.
    function revokeIssuer(address issuerAddress) external onlyAdmin {
        isAuthorizedIssuer[issuerAddress] = false;
        emit IssuerRevoked(issuerAddress);
    }

    // ---------------------------------------------------------------
    // Core write function
    // ---------------------------------------------------------------

    /**
     * @notice Add a new academic record to the blockchain. Only callable by
     *         an authorized university wallet. Fails if the certificateId
     *         has already been used, to prevent duplicate/overwritten records.
     * @param certificateHash SHA-256 hash of the certificate file, computed
     *        client-side via crypto.subtle.digest and passed in as bytes32.
     */
    function addRecord(
        string memory studentId,
        string memory studentName,
        string memory university,
        string memory degree,
        string memory courseName,
        uint16 graduationYear,
        uint16 cgpaTimesTen,
        string memory certificateId,
        bytes32 certificateHash
    ) external onlyAuthorizedIssuer {
        require(bytes(certificateId).length > 0, "Certificate ID cannot be empty");
        require(!records[certificateId].exists, "Certificate ID already exists");
        require(certificateHash != bytes32(0), "Certificate hash cannot be empty");

        records[certificateId] = AcademicRecord({
            studentId: studentId,
            studentName: studentName,
            university: university,
            degree: degree,
            courseName: courseName,
            graduationYear: graduationYear,
            cgpaTimesTen: cgpaTimesTen,
            certificateId: certificateId,
            certificateHash: certificateHash,
            issuer: msg.sender,
            timestamp: block.timestamp,
            exists: true
        });

        allCertificateIds.push(certificateId);

        emit RecordAdded(certificateId, studentId, msg.sender, block.timestamp);
    }

    // ---------------------------------------------------------------
    // Read functions
    // ---------------------------------------------------------------

    /// @notice Fetch a full academic record by certificate ID.
    function getRecord(string memory certificateId)
        external
        view
        returns (
            string memory studentId,
            string memory studentName,
            string memory university,
            string memory degree,
            string memory courseName,
            uint16 graduationYear,
            uint16 cgpaTimesTen,
            bytes32 certificateHash,
            address issuer,
            uint256 timestamp,
            bool exists
        )
    {
        AcademicRecord memory r = records[certificateId];
        return (
            r.studentId,
            r.studentName,
            r.university,
            r.degree,
            r.courseName,
            r.graduationYear,
            r.cgpaTimesTen,
            r.certificateHash,
            r.issuer,
            r.timestamp,
            r.exists
        );
    }

    /**
     * @notice Compare a freshly-computed hash (from an uploaded file) against
     *         the hash stored on-chain for a given certificate ID.
     * @return valid True if the hashes match AND the record exists.
     */
    function verifyCertificate(string memory certificateId, bytes32 submittedHash)
        external
        view
        returns (bool valid)
    {
        AcademicRecord memory r = records[certificateId];
        if (!r.exists) {
            return false;
        }
        return r.certificateHash == submittedHash;
    }

    /// @notice Returns every certificate ID ever issued (useful for a university's "my records" table).
    function getAllCertificateIds() external view returns (string[] memory) {
        return allCertificateIds;
    }

    /// @notice Total number of records issued across the whole contract.
    function totalRecords() external view returns (uint256) {
        return allCertificateIds.length;
    }
}
