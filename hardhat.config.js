require("@nomicfoundation/hardhat-toolbox");
// require("@nomiclabs/hardhat-ethers"); <--- Make sure this line is NOT present

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200 // Optimize for low gas usage on common operations
      }
    }
  },
  networks: {
    hardhat: {
      // Configure an appropriate block gas limit for testing
      blockGasLimit: 30000000 
    }
  }
};