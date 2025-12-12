# Use a stable Node.js base image
FROM node:18-alpine

# Set working directory inside the container
WORKDIR /app

# Copy package files first to leverage Docker's build cache
# This layer only changes when dependencies are modified, speeding up subsequent builds.
COPY package.json package-lock.json ./

# Install dependencies
RUN npm install

# Copy the rest of the application source code (contracts, tests, config)
COPY . .

# Compile contracts
# This step validates the Solidity code and generates artifacts
RUN npx hardhat compile

# Set the default command to run the test suite
# The container will automatically execute 'hardhat test' when started
CMD ["npx", "hardhat", "test"]

# Note: The .dockerignore file created earlier ensures unnecessary files 
# (like node_modules and local artifacts) are not copied, improving build performance.