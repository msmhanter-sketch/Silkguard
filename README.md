<div align="center">
  <img src="frontend/web3-app/public/logo.png" alt="SilkGuard Logo" width="120" />
  <h1>SilkGuard</h1>
  <p><strong>The institutional standard for AI-powered crypto compliance.</strong></p>
  <p><i>Built for the Colosseum Frontier Hackathon (Superteam KZ & S1lkPay Tracks)</i></p>
  <p>🔗 <strong><a href="YOUR_COLOSSEUM_SUBMISSION_LINK_HERE">Official Colosseum Submission</a></strong></p>
</div>

---

## 🛡️ Overview

SilkGuard is a **B2B payment oracle and compliance layer** built on Solana. It acts as a secure, intelligent bridge between Web3 wallets and traditional fiat endpoints (like **S1lkPay** virtual cards). 

Before any on-chain funds are settled into a fiat gateway, SilkGuard uses a **Proprietary LLM (Neural Engine)** to deeply analyze the sender's wallet history, checking for AML (Anti-Money Laundering) risks, OFAC sanctions, mixer interactions, and wash trading patterns.

### Why SilkGuard?
- **For S1lkPay & Merchants:** Accept crypto safely without the risk of handling "dirty" funds.
- **For Regulators:** Immutable compliance proofs minted as **Compressed NFTs (cNFTs)** on Solana.
- **For Users:** Instant settlement (thanks to Solana's L1 speed) directly to their virtual cards.

---

## ⛓️ Protocol Architecture

SilkGuard is built with a 4-layer security stack, heavily utilizing the speed and programmability of the Solana blockchain.

```mermaid
sequenceDiagram
    participant User as Web3 User (Phantom)
    participant Contract as Solana Vault (Escrow)
    participant Oracle as Python Neural Oracle
    participant LLM as AI Engine (AML)
    participant Bank as S1lkPay API

    User->>Contract: 1. Send Funds (SOL) + S1lkPay Card Data
    Contract-->>Oracle: 2. Escrow Locked (Webhook/Hash)
    
    rect rgb(20, 20, 30)
        Note over Oracle,LLM: Compliance Pipeline
        Oracle->>Oracle: 3. Verify Tx On-Chain (Helius)
        Oracle->>Oracle: 4. Check OFAC Sanctions List
        Oracle->>LLM: 5. Fetch Wallet Graph & Send to AI
        LLM-->>Oracle: 6. Verdict (APPROVED / REJECTED)
    end

    alt Status: APPROVED
        Oracle->>Contract: 7a. Settle Funds to S1lkPay Reserve
        Oracle->>Contract: 8. Mint cNFT Receipt to User
        Oracle->>Bank: 9. Execute Fiat Payout to Card
        Bank-->>User: 💳 Fiat Deposited
    else Status: REJECTED (High Risk)
        Oracle->>Contract: 7b. Trigger Refund (Revert to User)
        Contract-->>User: 🔙 Funds Returned
    end
```

---

## 🚀 Hackathon Tracks Fit

### 1. S1lkPay Side Track
**Focus: Payments infrastructure, stablecoin checkout, virtual card flows.**
SilkGuard solves the biggest bottleneck for B2B crypto payments: compliance. By automating the AML process on-chain and seamlessly triggering S1lkPay APIs upon approval, we offer a ready-to-use middleware for any merchant wanting to accept crypto.

### 2. Superteam KZ Track
**Focus: Founder potential, real-world utility, Solana relevance.**
We use Solana because it's the *only* network that allows this pipeline to execute in under a second with negligible fees. Our architecture requires fast RPC queries, cheap transaction signing for refunds, and state compression (cNFTs) for millions of compliance receipts.

---

## 🛠️ Tech Stack

### Frontend (User & Developer Terminal)
- **React.js** + **Tailwind CSS**
- **Solana Wallet Adapter** (`@solana/wallet-adapter-react`)
- **Web3.js** (`@solana/web3.js`)

### Backend (Neural Oracle)
- **FastAPI** (Python 3.10+)
- **Google Generative AI** (Gemini-2.5-flash for complex wallet heuristics)
- **Helius RPC** (for fast on-chain data indexing and cNFT minting)

---

## 💻 Running Locally

### 1. Clone the repository
```bash
git clone https://github.com/YOUR_GITHUB_USERNAME/silkguard.git
cd silkguard
```

### 2. Start the Backend Oracle
```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt

# Create .env and add your GEMINI_API_KEY and HELIUS_API_KEY
uvicorn main:app --reload
```

### 3. Start the Frontend Terminal
```bash
cd frontend/web3-app
npm install
npm run dev
```

---

## 🎬 Demo Features
For pitching, the frontend includes a **Live Node / Dirty Mode (Demo)** toggle.
- **Live Node:** Simulates a standard successful transaction. Neural Engine approves, funds settle, and a cNFT receipt is minted.
- **Dirty Mode:** Simulates a transaction from a flagged/sanctioned wallet. The AI immediately rejects the transaction and the Oracle initiates a **Refund** back to the sender.

---
*SilkGuard — Trustless compliance for a trustless world.*
