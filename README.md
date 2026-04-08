# Memochain

## Project Description

Memochain is a Stellar testnet dApp for sending XLM with a short message and storing that message on-chain through a Soroban contract. The flow is simple: connect wallet, enter recipient and amount, add a memo-style message, then confirm transactions in Freighter.

## Project Vision

The project aims to make payment-linked messaging easy to use and transparent. Instead of keeping notes off-chain, Memochain keeps a verifiable message history tied to transaction activity, which can be useful for shared expenses, reminders, and lightweight payment references.

## Key Features

- Freighter wallet connect and transaction signing
- Send XLM payment to any Stellar testnet address
- Save message records via Soroban contract call
- On-page success/failure feedback for user actions
- Message history panel pulled from contract data

## Deployed Smartcontract Details

- Network: Stellar Testnet
- Contract ID: CBZIEKALK5RSCBXRSTP4Q53LMCCIVM6HLUA77LXXXECPJ2YPO3BIYYMQ
- Block Explorer Screenshot:

![Memochain Contract Deployment](docs/Screenshot%20From%202026-04-07%2015-14-23.png)

## UI Screenshots

![Memochain Home](docs/Screenshot%20From%202026-04-07%2016-38-11.png)
![Freighter Confirm - Payment](docs/Screenshot%20From%202026-04-07%2016-38-43.png)
![Freighter Confirm - Contract](docs/Screenshot%20From%202026-04-07%2016-38-56.png)
![Memochain Success State](docs/Screenshot%20From%202026-04-07%2016-39-07.png)


## Project Setup Guide

### Prerequisites

- Node.js 18+
- Rust toolchain
- Stellar CLI
- Freighter wallet extension

### 1. Build and test contract

```bash
cd contracts/hello-world
cargo test
stellar contract build
```

### 2. Run frontend locally

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

### 3. Configure contract id

Update `CONTRACT_ID` in `frontend/main.js` if you deploy a new contract.

## Future Scope

- Add sender address and timestamp fields to each history record
- Add pagination/filtering for large message histories
- Add support for encrypted payloads instead of plain memo text
- Add profile-level views for sent and received message threads
- Add production deployment guide and CI checks
