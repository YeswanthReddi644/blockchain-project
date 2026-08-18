const fs = require("fs");
const path = require("path");
const solc = require("solc");

const contractPath = path.join(__dirname, "contracts", "StudentRecords.sol");
const source = fs.readFileSync(contractPath, "utf8");

const input = {
  language: "Solidity",
  sources: {
    "StudentRecords.sol": { content: source },
  },
  settings: {
    outputSelection: {
      "*": {
        "*": ["abi", "evm.bytecode.object"],
      },
    },
  },
};

const output = JSON.parse(solc.compile(JSON.stringify(input)));

if (output.errors) {
  let hasError = false;
  output.errors.forEach((err) => {
    console.log(err.formattedMessage);
    if (err.severity === "error") hasError = true;
  });
  if (hasError) process.exit(1);
}

const contract = output.contracts["StudentRecords.sol"]["StudentRecords"];
fs.mkdirSync(path.join(__dirname, "abi"), { recursive: true });
fs.mkdirSync(path.join(__dirname, "build"), { recursive: true });
fs.writeFileSync(
  path.join(__dirname, "abi", "StudentRecords.json"),
  JSON.stringify(contract.abi, null, 2)
);
fs.writeFileSync(
  path.join(__dirname, "build", "bytecode.txt"),
  "0x" + contract.evm.bytecode.object
);

console.log("Compiled successfully. ABI written to abi/StudentRecords.json");
