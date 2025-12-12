HEAD
# NFT-collections-23A91A61D2

# 🚀 ERC-721 NFT Collection Contract

This project implements an ERC-721 compatible NFT smart contract following the specified requirements for a small collection. It includes features for safe minting, transfers, access control (pausability, restricted minting), and metadata handling.

## 🛠️ Prerequisites

* Docker (for containerized testing)
* Node.js and npm (if testing locally outside of Docker)

## 📦 Project Structure

* `contracts/NftCollection.sol`: The main smart contract implementation.
* `test/NftCollection.test.js`: The comprehensive automated test suite.
* `hardhat.config.js`: Hardhat configuration, including Solidity version and optimizer settings.
* `package.json`: Project dependencies.
* `Dockerfile`: Instructions to build the reproducible test environment.

## 🏃 Running the Tests (Docker)

The provided `Dockerfile` creates a complete environment for compilation and testing.

1.  **Build the Docker image:**
    ```bash
    docker build -t nft-contract .
    ```

2.  **Run the tests:**
    ```bash
    docker run nft-contract
    ```

The container's default command is configured to execute `hardhat test` and print the results.

## 🏃 Running the Tests (Local)

1.  **Install dependencies:**
    ```bash
    npm install
    ```
2.  **Run the tests:**
    ```bash
    npx hardhat test
    ```
 bb19c97 (feat: Initial implementation of ERC-721 NftCollection contract)
