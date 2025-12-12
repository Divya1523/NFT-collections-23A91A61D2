const { expect } = require("chai");
const { ethers } = require("hardhat");

// Define constants for the collection
const NAME = "MyTestCollection";
const SYMBOL = "MTC";
const MAX_SUPPLY = 10;
const START_TOKEN_ID = 1;
const BASE_URI = "https://test.com/metadata/";

describe("NftCollection", function () {
    let NftCollection;
    let nftContract;
    let owner;
    let addr1; // Minter and receiver
    let addr2; // Transfer target
    let operator; // Approved operator
    let addrs;

    // Deploy contract before each test group to ensure a clean state
    beforeEach(async function () {
        NftCollection = await ethers.getContractFactory("NftCollection");
        [owner, addr1, addr2, operator, ...addrs] = await ethers.getSigners();

        nftContract = await NftCollection.deploy(
            NAME, 
            SYMBOL, 
            MAX_SUPPLY, 
            START_TOKEN_ID,
            owner.address // Set the initial owner to the deployer
        );
        await nftContract.waitForDeployment();
        
        // Set the base URI for metadata tests
        await nftContract.setBaseURI(BASE_URI);
    });

    // --- 1. INITIALIZATION & CONFIGURATION TESTS ---
    describe("Deployment and Configuration", function () {
        it("Should set the correct name, symbol, maxSupply, and startTokenId", async function () {
            expect(await nftContract.name()).to.equal(NAME);
            expect(await nftContract.symbol()).to.equal(SYMBOL);
            expect(await nftContract.maxSupply()).to.equal(MAX_SUPPLY);
            expect(await nftContract.startTokenId()).to.equal(START_TOKEN_ID);
        });

        it("Should set the deployer as the initial owner", async function () {
            expect(await nftContract.owner()).to.equal(owner.address);
        });

        it("Should have zero total supply initially", async function () {
            expect(await nftContract.totalSupply()).to.equal(0);
        });
    });

    // --- 2. MINTING TESTS ---
    describe("Minting", function () {
        const tokenId1 = START_TOKEN_ID;
        const tokenId2 = START_TOKEN_ID + 1;

        it("Should allow the owner to mint a new token", async function () {
            // Mint first token to addr1
            await expect(nftContract.safeMint(addr1.address, tokenId1))
                .to.emit(nftContract, "Transfer")
                .withArgs(ethers.ZeroAddress, addr1.address, tokenId1);

            // Verify state changes
            expect(await nftContract.totalSupply()).to.equal(1);
            expect(await nftContract.balanceOf(addr1.address)).to.equal(1);
            expect(await nftContract.ownerOf(tokenId1)).to.equal(addr1.address);
        });

        it("Should revert if attempting to mint the same tokenId twice", async function () {
            // Mint first token
            await nftContract.safeMint(addr1.address, tokenId1);
            
            // Try to mint tokenId1 again
            await expect(nftContract.safeMint(addr1.address, tokenId1))
                .to.be.revertedWithCustomError(nftContract, "ERC721InvalidSender"); // OpenZeppelin's internal error for token already owned
        });
        
        it("Should revert if non-owner attempts to mint", async function () {
            await expect(nftContract.connect(addr1).safeMint(addr1.address, tokenId2))
                .to.be.revertedWithCustomError(nftContract, "OwnableUnauthorizedAccount")
                .withArgs(addr1.address);
        });

        it("Should revert if minting to the zero address", async function () {
            await expect(nftContract.safeMint(ethers.ZeroAddress, tokenId2))
                .to.be.revertedWithCustomError(nftContract, "CannotMintToZeroAddress");
        });
        
        it("Should mint a token with the correct tokenURI", async function () {
            await nftContract.safeMint(addr1.address, tokenId2); // Mint tokenId 2
            const expectedUri = `${BASE_URI}${tokenId2}`;
            expect(await nftContract.tokenURI(tokenId2)).to.equal(expectedUri);
        });

        it("Should revert tokenURI call for non-existent token", async function () {
            const nonExistentTokenId = 999;
            await expect(nftContract.tokenURI(nonExistentTokenId))
                .to.be.revertedWithCustomError(nftContract, "ERC721NonexistentToken")
                .withArgs(nonExistentTokenId);
        });
        
        it("Should revert if minting beyond max supply", async function () {
            // Mint all tokens up to max supply
            for (let i = 1; i <= MAX_SUPPLY; i++) {
                // Using different receivers to keep the state clean (addr1 owns only 1)
                await nftContract.safeMint(owner.address, i); 
            }
            
            // Total supply is now 10 (MAX_SUPPLY)
            expect(await nftContract.totalSupply()).to.equal(MAX_SUPPLY);

            // Attempt to mint one more token
            const tokenIdExceed = MAX_SUPPLY + 1;
            await expect(nftContract.safeMint(owner.address, tokenIdExceed))
                .to.be.revertedWithCustomError(nftContract, "ExceedsMaxSupply");
        });
    });

    // --- 3. TRANSFER TESTS ---
    describe("Transfers", function () {
        const tokenIdToTransfer = START_TOKEN_ID;
        const nonExistentToken = 50;

        // Mint token before this block's tests run
        beforeEach(async function () {
            // Mint Token 1 to addr1 for transfer tests
            await nftContract.safeMint(addr1.address, tokenIdToTransfer); 
        });

        it("Should allow the owner of the token to transfer it (safeTransferFrom)", async function () {
            const currentOwner = addr1.address;
            const newOwner = addr2.address;
            
            // addr1 transfers token 1 to addr2
            await expect(nftContract.connect(addr1).safeTransferFrom(currentOwner, newOwner, tokenIdToTransfer))
                .to.emit(nftContract, "Transfer")
                .withArgs(currentOwner, newOwner, tokenIdToTransfer);

            // Verify state changes
            expect(await nftContract.ownerOf(tokenIdToTransfer)).to.equal(newOwner);
            expect(await nftContract.balanceOf(currentOwner)).to.equal(0); // FIX: Should be 0 now
            expect(await nftContract.balanceOf(newOwner)).to.equal(1);
        });
        
        it("Should revert if transfer is attempted by non-owner/non-approved address", async function () {
            // owner tries to transfer the token owned by addr1
            await expect(nftContract.connect(owner).safeTransferFrom(addr1.address, addr2.address, tokenIdToTransfer))
                .to.be.revertedWithCustomError(nftContract, "ERC721InsufficientApproval");
        });

        it("Should revert if transferring a non-existent token", async function () {
            await expect(nftContract.connect(addr1).safeTransferFrom(addr1.address, owner.address, nonExistentToken))
                .to.be.revertedWithCustomError(nftContract, "ERC721NonexistentToken")
                .withArgs(nonExistentToken);
        });
        
        it("Should revert if transferring to the zero address", async function () {
            await expect(nftContract.connect(addr1).safeTransferFrom(addr1.address, ethers.ZeroAddress, tokenIdToTransfer))
                .to.be.revertedWithCustomError(nftContract, "ERC721InvalidReceiver")
                .withArgs(ethers.ZeroAddress);
        });
    });

    // --- 4. APPROVAL TESTS (Single Token) ---
    describe("Approvals (Single Token)", function () {
        const tokenId = 2; 

        beforeEach(async function () {
            // Mint Token 2 to addr1 for approval tests
            await nftContract.safeMint(addr1.address, tokenId); 
            // Mint another token to addr2 to test operator transfers later
            await nftContract.safeMint(addr2.address, tokenId + 1);
        });

        it("Should allow owner to approve another address to transfer their token", async function () {
            // addr1 approves operator for token 2
            await expect(nftContract.connect(addr1).approve(operator.address, tokenId))
                .to.emit(nftContract, "Approval")
                .withArgs(addr1.address, operator.address, tokenId);
            
            // Verify approval state
            expect(await nftContract.getApproved(tokenId)).to.equal(operator.address);
        });

        it("Should allow the approved address to transfer the token", async function () {
            const currentOwner = addr1.address;
            const newOwner = owner.address; 

            // addr1 approves operator
            await nftContract.connect(addr1).approve(operator.address, tokenId);
            
            // operator transfers token 2 on behalf of addr1
            await expect(nftContract.connect(operator).transferFrom(currentOwner, newOwner, tokenId))
                .to.emit(nftContract, "Transfer")
                .withArgs(currentOwner, newOwner, tokenId);

            // Verify state changes
            expect(await nftContract.ownerOf(tokenId)).to.equal(newOwner);
            expect(await nftContract.balanceOf(currentOwner)).to.equal(0);
            expect(await nftContract.balanceOf(newOwner)).to.equal(1);
            
            // Approval must be cleared after transfer
            expect(await nftContract.getApproved(tokenId)).to.equal(ethers.ZeroAddress);
        });

        it("Should revert if a non-owner/non-approved address attempts to approve", async function () {
            // owner tries to approve operator for token 2, but addr1 owns it
            await expect(nftContract.connect(owner).approve(operator.address, tokenId))
                .to.be.revertedWithCustomError(nftContract, "ERC721InvalidApprover");
        });
        
        it("Should allow revoking an approval by setting it to zero address or a new address", async function () {
            // addr1 approves operator again
            await nftContract.connect(addr1).approve(operator.address, tokenId);
            expect(await nftContract.getApproved(tokenId)).to.equal(operator.address);

            // addr1 revokes the approval (sets it to zero address)
            await expect(nftContract.connect(addr1).approve(ethers.ZeroAddress, tokenId))
                .to.emit(nftContract, "Approval")
                .withArgs(addr1.address, ethers.ZeroAddress, tokenId);
            expect(await nftContract.getApproved(tokenId)).to.equal(ethers.ZeroAddress);
        });
    });
    
    // --- 5. OPERATOR APPROVAL (All Tokens) ---
    describe("Operator Approvals (ApprovalForAll)", function () {
        const tokenId = 3; // Token ID 3, owned by owner
        const tokenId4 = 4; // Token ID 4, owned by owner

        beforeEach(async function () {
             // Mint tokens for owner to transfer
            await nftContract.safeMint(owner.address, tokenId);
            await nftContract.safeMint(owner.address, tokenId4);
        });
        
        it("Should allow owner to set and revoke operator for all tokens", async function () {
            // Owner sets operator as approved for all
            await expect(nftContract.connect(owner).setApprovalForAll(operator.address, true))
                .to.emit(nftContract, "ApprovalForAll")
                .withArgs(owner.address, operator.address, true);

            expect(await nftContract.isApprovedForAll(owner.address, operator.address)).to.be.true;
            
            // Operator transfers token 3 on owner's behalf
            await expect(nftContract.connect(operator).transferFrom(owner.address, addr1.address, tokenId))
                .to.emit(nftContract, "Transfer")
                .withArgs(owner.address, addr1.address, tokenId);
            
            // Owner revokes operator
            await expect(nftContract.connect(owner).setApprovalForAll(operator.address, false))
                .to.emit(nftContract, "ApprovalForAll")
                .withArgs(owner.address, operator.address, false);

            expect(await nftContract.isApprovedForAll(owner.address, operator.address)).to.be.false;

            // Operator should no longer be able to transfer
            await expect(nftContract.connect(operator).transferFrom(owner.address, addr1.address, tokenId4))
                .to.be.revertedWithCustomError(nftContract, "ERC721InsufficientApproval"); // Corrected OZ error
        });
    });

    // --- 6. PAUSABILITY TESTS ---
    describe("Pausability", function () {
        const tokenIdToMint = MAX_SUPPLY + 1; // Token ID 11
        const tokenIdToTransfer = MAX_SUPPLY; // Token ID 10

        beforeEach(async function () {
            // Ensure token 10 exists and is owned by owner
            await nftContract.safeMint(owner.address, tokenIdToTransfer);
        });

        it("Should revert if non-owner attempts to pause/unpause", async function () {
            await expect(nftContract.connect(addr1).pause())
                .to.be.revertedWithCustomError(nftContract, "OwnableUnauthorizedAccount");
            await expect(nftContract.connect(addr1).unpause())
                .to.be.revertedWithCustomError(nftContract, "OwnableUnauthorizedAccount");
        });

        it("Should prevent minting when paused", async function () {
            await nftContract.pause();
            expect(await nftContract.paused()).to.be.true;

            await expect(nftContract.safeMint(owner.address, tokenIdToMint))
                .to.be.revertedWithCustomError(nftContract, "MintingPaused");
        });

        it("Should prevent transfers when paused", async function () {
            await nftContract.pause();
            const currentOwner = owner.address;
            const newOwner = addr1.address;
            
            // Check that token is owned by owner
            expect(await nftContract.ownerOf(tokenIdToTransfer)).to.equal(currentOwner);

            await expect(nftContract.transferFrom(currentOwner, newOwner, tokenIdToTransfer))
                .to.be.revertedWithCustomError(nftContract, "MintingPaused");
        });

        it("Should allow minting and transfers again after unpausing", async function () {
            // Pause first
            await nftContract.pause();
            
            // Unpause
            await nftContract.unpause();
            expect(await nftContract.paused()).to.be.false;

            // Minting should now succeed
            await expect(nftContract.safeMint(owner.address, tokenIdToMint))
                .to.not.be.reverted;
            
            // Transfer should now succeed
            await expect(nftContract.transferFrom(owner.address, addr1.address, tokenIdToTransfer))
                .to.not.be.reverted;
        });
    });

    // --- 7. GAS COST APPROXIMATION TEST ---
    describe("Gas Cost Approximation", function () {
        const tokenId = MAX_SUPPLY + 10; // Token ID 20

        it("Should have reasonable gas cost for minting and safe transfer", async function () {
            
            // 1. Minting Gas Check (Fresh contract state)
            const mintTx = await nftContract.safeMint(addr1.address, tokenId);
            const mintReceipt = await mintTx.wait();
            const mintGasUsed = mintReceipt.gasUsed;

            // 2. Safe Transfer Gas Check (From a fresh owner)
            const transferTx = await nftContract.connect(addr1).safeTransferFrom(addr1.address, addr2.address, tokenId);
            const transferReceipt = await transferTx.wait();
            const transferGasUsed = transferReceipt.gasUsed;
            
            // Assert that gas usage is within a reasonable threshold
            const MINT_GAS_MAX = 200000n; // Set a generous, realistic maximum
            const TRANSFER_GAS_MAX = 100000n; 

            console.log(`\n\tGas Used for Minting: ${mintGasUsed}`);
            console.log(`\tGas Used for Safe Transfer: ${transferGasUsed}`);

            expect(mintGasUsed).to.be.lessThan(MINT_GAS_MAX);
            expect(transferGasUsed).to.be.lessThan(TRANSFER_GAS_MAX);
        });
    });
});