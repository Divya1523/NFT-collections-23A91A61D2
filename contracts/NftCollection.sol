// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/Strings.sol";

/**
 * @title NftCollection
 * @dev An ERC-721 compatible NFT contract with custom features:
 * - Maximum supply limit.
 * - Restricted minting (only by the owner).
 * - Pausability for administrative control.
 * - Base URI for metadata handling.
 */
contract NftCollection is ERC721, ERC721Enumerable, Ownable, Pausable {
    using Strings for uint256;

    // --- State Variables ---

    // The max number of tokens that can ever be minted.
    uint256 private immutable _maxSupply; 
    
    // The base URI for token metadata. Token URI is base URI + tokenId.
    string private _baseTokenURI;

    // The starting token ID (e.g., 1 for 1-based indexing).
    uint256 private immutable _startTokenId;

    // --- Errors for Revert Messages ---
    error MintingPaused();
    error ExceedsMaxSupply();
    error InvalidTokenId();
    error CannotMintToZeroAddress();

    // --- Constructor ---

    /**
     * @dev Initializes the contract with the name, symbol, max supply, and starting ID.
     */
    constructor(
        string memory name_,
        string memory symbol_,
        uint256 maxSupply_,
        uint256 startTokenId_,
        address owner_
    )
        ERC721(name_, symbol_)
        Ownable(owner_)
    {
        require(maxSupply_ > 0, "Max supply must be greater than zero");
        _maxSupply = maxSupply_;
        _startTokenId = startTokenId_;
    }

    // --- Core ERC-721 Function Overrides ---

    /**
     * @dev Returns the current number of tokens in existence.
     * Only needs to explicitly override ERC721Enumerable in OZ v5.
     */
    function totalSupply() public view override(ERC721Enumerable) returns (uint256) {
        return super.totalSupply();
    }

    /**
     * @dev Returns the URI for a given token ID. Reverts if the token does not exist.
     */
    function tokenURI(uint256 tokenId)
        public
        view
        override(ERC721)
        returns (string memory)
    {
        super.tokenURI(tokenId); 

        // Concatenate base URI with token ID
        return string(abi.encodePacked(_baseTokenURI, tokenId.toString()));
    }

    // --- Access Control & Administrative Functions ---

    function setBaseURI(string memory baseURI_) public onlyOwner {
        _baseTokenURI = baseURI_;
    }

    function pause() public onlyOwner {
        _pause();
    }

    function unpause() public onlyOwner {
        _unpause();
    }

    // --- Minting Functions (Only Owner) ---

    function safeMint(address to, uint256 tokenId) public onlyOwner {
        // Business Rule Checks
        if (paused()) {
            revert MintingPaused();
        }
        if (totalSupply() >= _maxSupply) {
            revert ExceedsMaxSupply();
        }
        if (tokenId < _startTokenId) {
            revert InvalidTokenId();
        }
        if (to == address(0)) {
            revert CannotMintToZeroAddress();
        }
        
        // Mint the token
        _safeMint(to, tokenId); 
    }

    // --- View Functions ---

    function maxSupply() public view returns (uint256) {
        return _maxSupply;
    }

    function startTokenId() public view returns (uint256) {
        return _startTokenId;
    }

    // --- OpenZeppelin Overrides for Compatibility (v5) ---
    
    /**
     * @dev Hook that increases the amount of tokens owned by `account`.
     * This function is required to be overridden due to the diamond problem 
     * between ERC721 and ERC721Enumerable in OZ v5.
     */
    function _increaseBalance(address account, uint128 value)
        internal
        virtual
        override(ERC721, ERC721Enumerable)
    {
        ERC721Enumerable._increaseBalance(account, value);
    }

    /**
     * @dev Overridden to include Pausable logic in transfers.
     */
    function _update(address to, uint256 tokenId, address auth)
        internal
        override(ERC721, ERC721Enumerable)
        returns (address)
    {
        // Enforce pause state on all state-changing operations (transfers and mints)
        if (paused()) {
            revert MintingPaused(); 
        }
        return super._update(to, tokenId, auth);
    }

    /**
     * @dev See {IERC165-supportsInterface}.
     */
    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721Enumerable)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}