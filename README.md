# Student Records Blockchain

This project combines a blockchain-first academic record system with a MongoDB-backed application layer. The smart contract remains the source of truth for tamper-evident records stored on Ethereum, while the MongoDB database stores off-chain application data such as student metadata, sync status, and transaction references.

## Architecture

Frontend (HTML/CSS/vanilla JS)
  ↓
JavaScript API calls
  ↓
Node.js + Express backend
  ↓
MongoDB

Separately:

Frontend
  ↓
MetaMask
  ↓
Ethereum / Ganache (current project config)
  ↓
StudentRecords.sol

The blockchain layer is kept active and unchanged. The database is used only for application/off-chain metadata and record synchronization.

## Technologies used
- HTML5 / CSS3 / JavaScript
- Node.js
- Express.js
- MongoDB
- Mongoose
- dotenv
- cors
- Solidity 0.8.19
- ethers.js v6 via CDN
- MetaMask
- Ganache (current project network)

## Current blockchain configuration
The project is currently configured for Ganache, not Sepolia.

This is visible in the current `js/blockchain.js` file:
- `GANACHE_RPC_URL = "http://127.0.0.1:7545"`
- `EXPECTED_CHAIN_ID = 1337`

No network change was made during the backend integration. If you later deploy to Sepolia, the existing wallet integration can be pointed at that network without changing the Solidity logic.

## Folder structure
```
student-records-blockchain/
├── backend/
│   ├── .env
│   ├── .env.example
│   ├── package.json
│   ├── server.js
│   ├── config/
│   │   └── db.js
│   ├── models/
│   │   └── Student.js
│   └── routes/
│       └── studentRoutes.js
├── abi/
│   └── StudentRecords.json
├── build/
│   └── bytecode.txt
├── contracts/
│   └── StudentRecords.sol
├── css/
│   └── style.css
├── js/
│   ├── app.js
│   ├── blockchain.js
│   ├── student.js
│   ├── university.js
│   └── verify.js
├── compile.js
├── index.html
├── student.html
├── university.html
├── verify.html
├── package.json
├── README.md
└── .gitignore (if present)
```

## Smart contract
The smart contract file is located at `contracts/StudentRecords.sol`. It was inspected and preserved.

Important contract functions already present in this project:
- `addRecord(...)`
- `getRecord(...)`
- `verifyCertificate(...)`
- `getAllCertificateIds()`
- `totalRecords()`

No rewrite of the Solidity file was needed. The existing contract logic and structure were kept intact. The deployed contract address is still configured in `js/blockchain.js` as a runtime value and is not hard-coded to a new address during this update.

## MongoDB setup
The backend expects MongoDB to be running locally or accessible via MongoDB Atlas.

### Local MongoDB install
1. Download MongoDB Community Server.
2. Start `mongod`.
3. Keep the default local database URI:

```bash
mongodb://localhost:27017/student_records
```

### MongoDB Atlas setup
1. Create a free Atlas cluster.
2. Create a database user and password.
3. Get the connection string.
4. Update `backend/.env`:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/student_records
```

## Environment variables
Create a backend `.env` file based on `.env.example`:

```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/student_records
FRONTEND_ORIGIN=http://localhost:8080
```

Do not commit real credentials or wallet private keys. Keep MetaMask signing in the browser only.

## Backend installation
From the project root:

```bash
cd backend
npm install
```

## Frontend installation
From the project root:

```bash
npm install
```

## How to run the project

Start MongoDB first.

Then run the backend:

```bash
npm run server
```

Then run the frontend in another terminal:

```bash
npm run dev
```

Open:

```text
http://localhost:8080
```

## Connect MetaMask
1. Install MetaMask in the browser.
2. Add the Ganache network if not already present:
   - RPC URL: http://127.0.0.1:7545
   - Chain ID: 1337
3. Import a Ganache-funded account.
4. Connect the wallet from the University page.
5. Issue a record from the University dashboard.

## Blockchain network used
Current project network:
- Ganache
- RPC: http://127.0.0.1:7545
- Chain ID: 1337

This project is not currently configured to use Sepolia; no forced switch was applied.

## Smart contract deployment instructions
The existing deployment method remains valid:
1. Open Remix IDE.
2. Paste the contract from `contracts/StudentRecords.sol`.
3. Compile with Solidity 0.8.19.
4. Set environment to `Injected Provider - MetaMask`.
5. Connect MetaMask to Ganache.
6. Deploy the contract.
7. Copy the deployed contract address.
8. Paste it into `js/blockchain.js` in `CONTRACT_ADDRESS`.

Compile the ABI if the contract changes:

```bash
node compile.js
```

## API endpoints
### POST /api/students
Create a MongoDB record after a successful blockchain transaction.

### GET /api/students
List all stored application records.

### GET /api/students/:studentId
Fetch one record by student ID.

### GET /api/students/certificate/:certificateId
Fetch one record by certificate ID.

### PUT /api/students/:studentId
Update a record.

### DELETE /api/students/:studentId
Delete a record.

### GET /health
Health check endpoint.

## Database schema
The MongoDB model stores the application/off-chain data with the following fields:

- `studentId` (String, unique)
- `name` (String)
- `university` (String)
- `degree` (String)
- `course` (String)
- `graduationYear` (Number)
- `cgpa` (Number)
- `certificateId` (String, unique)
- `blockchainAddress` (String)
- `transactionHash` (String)
- `createdAt` (Date)

## Validation rules
The backend validates:
- student ID
- student name
- university
- degree
- course
- graduation year
- CGPA
- certificate ID
- blockchain address
- transaction hash

Duplicate `studentId` or `certificateId` values are rejected.

## Testing steps

### Add Student
1. Start MongoDB.
2. Start the backend.
3. Start the frontend.
4. Connect MetaMask.
5. Open the University page.
6. Fill in the student form and upload a certificate file.
7. Click the issue button.
8. Confirm the MetaMask transaction.
9. Verify that:
   - the blockchain transaction succeeds
   - the transaction hash is shown
   - MongoDB saves the record
   - the success modal displays the database status

### View Student
1. Open the Student page.
2. Enter a valid Certificate ID.
3. Confirm the blockchain record and MongoDB record are both displayed.

### Verify Student
1. Open the Verify page.
2. Enter a Certificate ID.
3. Upload the same certificate file.
4. Confirm the hash matches the stored blockchain hash.

### Invalid / duplicate / failure checks
- invalid student ID: UI should reject it
- duplicate student ID: API returns 409
- duplicate certificate ID: contract rejects it
- MetaMask rejection: transaction rejected message shown
- wrong network: warning shown in UI
- backend/database failure: clear warning presented without hiding blockchain success

## Common errors and solutions

### MetaMask not installed
Install MetaMask and reload the page.

### Wrong network
Switch MetaMask to Ganache (chain ID 1337) or use the correct configured network.

### Backend is unavailable
Check that MongoDB is running and that the backend server is started.

### MongoDB connection fails
Check the URI in `backend/.env` and confirm the database service is reachable.

### Contract address is invalid
Update `CONTRACT_ADDRESS` in `js/blockchain.js` after deployment.

### The app cannot load ABI
Run:

```bash
node compile.js
```

### Duplicate record error
Use a unique `studentId` and `certificateId`.

## Important notes for this project
- The blockchain remains the authoritative record for tamper-evident academic verification.
- MongoDB stores application/off-chain metadata and synchronizes with the blockchain.
- Private keys are never requested by the frontend or backend.
- MetaMask is still responsible for transaction signing in the browser.
- The existing project structure and contract flow were preserved.
