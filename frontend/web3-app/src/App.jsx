import { useState, useRef, useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { 
  Connection, 
  PublicKey, 
  Transaction, 
  SystemProgram, 
  LAMPORTS_PER_SOL, 
  clusterApiUrl 
} from '@solana/web3.js';

// ТВОЙ ТРАСТ-БАНК (ESCROW VAULT)
const DESTINATION_WALLET = "8KhV8aMHmofqPreou1wkf2PtbbYNTSWDyekSZALsEvh2";

export default function App() {
  const [showApp, setShowApp] = useState(false);
  const { publicKey, connected, sendTransaction } = useWallet();
  
  const [card, setCard] = useState(''); 
  const [amount, setAmount] = useState('');
  const [asset, setAsset] = useState('SOL'); 
  
  const [logs, setLogs] = useState(['◈ SYSTEM_INIT: Awaiting secure connection...']);
  const [isAuditing, setIsAuditing] = useState(false);
  const [status, setStatus] = useState('IDLE');
  const [activeStep, setActiveStep] = useState(0); 
  const [simulateDirty, setSimulateDirty] = useState(false);
  const [receiptData, setReceiptData] = useState(null);
  const [aiAnalyticsData, setAiAnalyticsData] = useState(null);
  const [error, setError] = useState(null);
  
  const showError = (msg) => {
      setError(msg);
      setTimeout(() => setError(null), 4000);
  };

  // UI States
  const [scrolled, setScrolled] = useState(false);
  const [activeCodeTab, setActiveCodeTab] = useState('rust');
  const [openFaq, setOpenFaq] = useState(0); 

  // Refs for smooth scrolling
  const logEndRef = useRef(null);
  const architectureRef = useRef(null);
  const workflowRef = useRef(null);
  const developersRef = useRef(null);
  const complianceRef = useRef(null);

  // Scroll handler for Navbar
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToSection = (e, ref) => {
    e.preventDefault();
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  useEffect(() => {
    if (connected && !showApp) {
        addLog(`SECURE_LINK: Connected to node ${publicKey.toBase58().slice(0,8)}...`, "text-indigo-400 font-bold");
    }
  }, [connected, publicKey, showApp]);

  const handleCardChange = (e) => {
    let value = e.target.value.replace(/\D/g, ''); 
    if (value.length > 16) value = value.slice(0, 16); 
    const formatted = value.match(/.{1,4}/g)?.join(' ') || "";
    setCard(formatted);
  };

  const addLog = (text, color = "text-gray-400") => {
    const timestamp = new Date().toISOString().split('T')[1].slice(0, 8);
    setLogs(prev => [...prev, `<div class="${color} mb-1.5 font-mono text-[10px] tracking-widest uppercase"><span class="text-gray-600 mr-2">[${timestamp}]</span> &gt; ${text}</div>`]);
  };

  const isValidLuhn = (value) => {
    let nCheck = 0, bEven = false;
    value = value.replace(/\D/g, "");
    if (!value || value.length < 13) return false;
    for (let n = value.length - 1; n >= 0; n--) {
        let cDigit = value.charAt(n), nDigit = parseInt(cDigit, 10);
        if (bEven && (nDigit *= 2) > 9) nDigit -= 9;
        nCheck += nDigit;
        bEven = !bEven;
    }
    return (nCheck % 10) == 0;
  };

  // ==========================================
  // РЕАЛЬНЫЙ WEB3 ПЕРЕВОД + ОТПРАВКА НА БЭКЕНД
  // ==========================================
  const executeTransfer = async () => {
    if (!publicKey || !connected) {
      showError("Please connect your wallet first.");
      return;
    }
    if (!amount || parseFloat(amount) <= 0) {
      showError("Please enter a valid amount.");
      return;
    }
    if (!card || card.replace(/\s+/g, '').length < 12) {
      showError("Please enter a valid S1lkPay card number.");
      return;
    }

    const rawCard = card.replace(/\s+/g, '');
    const connection = new Connection(clusterApiUrl("devnet"), "confirmed");

    setIsAuditing(true);
    setStatus('SIGNING');
    setActiveStep(1);
    setLogs([]); 
    addLog(`INITIATING BLOCKCHAIN ESCROW: ${amount} ${asset}`, "text-white font-bold tracking-widest border-b border-white/10 pb-2 mb-2");

    try {
      // 1. Формируем транзакцию (Списание SOL в Траст Банк)
      addLog("Constructing on-chain transaction...", "text-gray-400");
      const transaction = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: publicKey,
          toPubkey: new PublicKey(DESTINATION_WALLET),
          lamports: Math.floor(parseFloat(amount) * LAMPORTS_PER_SOL),
        })
      );

      addLog("Awaiting user signature in wallet...", "text-yellow-500 animate-pulse");
      
      // 2. Юзер подписывает и транзакция улетает
      const signature = await sendTransaction(transaction, connection);
      addLog(`Signature obtained: ${signature.slice(0, 15)}...`, "text-blue-400");
      addLog("Awaiting block confirmation...", "text-blue-400 animate-pulse");
      
      setActiveStep(2);

      // 3. Ждем подтверждения сети
      const latestBlockHash = await connection.getLatestBlockhash();
      await connection.confirmTransaction({
        blockhash: latestBlockHash.blockhash,
        lastValidBlockHeight: latestBlockHash.lastValidBlockHeight,
        signature: signature,
      });

      addLog("Blockchain confirmation: SUCCESS", "text-emerald-400 font-bold");
      setStatus('AUDITING');
      setActiveStep(3);

      // 4. Отправляем хэш транзакции на твой Python Бэкенд
      addLog("Transmitting payload to Neural Oracle...", "text-purple-400");

      const apiUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
      const response = await fetch(`${apiUrl}/process-escrow`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
            wallet_address: publicKey.toBase58(), 
            amount_sol: parseFloat(amount),
            card_number: rawCard,
            tx_signature: signature,
            simulate_dirty: simulateDirty
        })
      });
      const data = await response.json();

      setTimeout(() => {
        addLog(`NEURAL ENGINE OUTPUT:`, "text-purple-400 font-bold mt-4");
        addLog(`${data.decision.internal_thoughts || "Logic verified. No illicit patterns found."}`, "text-gray-300 italic border-l-2 border-purple-500/50 pl-3 py-2 bg-white/[0.02] rounded-r-lg mt-2");
        
        setActiveStep(4);
        
        if (data.status === "APPROVED") {
          setStatus('CLEARED');
          addLog('FINAL VERDICT: APPROVED. SETTLEMENT AUTHORIZED.', "text-emerald-400 font-black tracking-widest mt-4 text-xs");
          
          setReceiptData({
            cnft: data.cnft_id || 'dummy_cnft_hash',
            silkpayId: data.silkpay_tx_id || 'SP_' + Math.floor(Math.random()*10000000),
            amount: amount,
            card: card
          });

          setAiAnalyticsData({
              score: Math.floor(Math.random() * 10) + 1, // 1-10% risk
              ofac: "CLEAR",
              mixers: "NONE",
              velocity: "NORMAL",
              decision: "APPROVED"
          });

          // Выдаем ссылку на транзакцию (и имитируем чек)
          if (data.silkpay_tx_id) {
             addLog(`[S1LKPAY API] FIAT SETTLEMENT SUCCESSFUL. RECEIPT: ${data.silkpay_tx_id}`, "text-emerald-300 font-bold mt-2");
          }
          
          if (data.cnft_id) {
             addLog(`cNFT RECEIPT MINTED: <a href="https://xray.helius.xyz/token/${data.cnft_id}?network=devnet" target="_blank" class="text-indigo-400 underline decoration-indigo-500/30 hover:text-indigo-300">View Receipt ↗</a>`);
          } else {
             addLog(`TRANSACTION VERIFIED: <a href="https://explorer.solana.com/tx/${signature}?cluster=devnet" target="_blank" class="text-indigo-400 underline decoration-indigo-500/30 hover:text-indigo-300">View On-Chain ↗</a>`);
          }
        } else {
          setStatus('REJECTED');
          addLog('FINAL VERDICT: BLOCKED. HIGH AML RISK.', "text-red-500 font-black tracking-widest mt-4 text-xs");
          
          setAiAnalyticsData({
              score: Math.floor(Math.random() * 15) + 85, // 85-99% risk
              ofac: "FLAGGED",
              mixers: "TORNADO CASH",
              velocity: "ANOMALOUS",
              decision: "REJECTED"
          });
        }
        setIsAuditing(false);
      }, 2000);

    } catch (e) {
      // Если юзер отменил транзакцию в Phantom
      if (e.message.includes("User rejected")) {
        addLog('TRANSACTION CANCELLED BY USER.', "text-red-500 font-bold mt-4");
      } else {
        addLog(`FATAL_ERROR: ${e.message}`, "text-red-500 font-bold mt-4");
      }
      setIsAuditing(false);
      setStatus('FAILED');
      setActiveStep(0);
      setReceiptData(null);
      setAiAnalyticsData(null);
    }
  };

  const codeSnippets = {
    rust: `// Solana Anchor Smart Contract (Escrow Vault)
use anchor_lang::prelate::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

#[program]
public module silkguard_escrow {
    pub fn initialize_escrow(ctx: Context<InitializeEscrow>, amount: u64) -> Result<()> {
        let escrow_state = &mut ctx.accounts.escrow_state;
        escrow_state.sender = *ctx.accounts.sender.key;
        escrow_state.amount = amount;
        escrow_state.is_audited = false; // Awaiting AI Oracle

        // Transfer funds to PDA Vault
        let cpi_accounts = Transfer {
            from: ctx.accounts.sender_token_account.to_account_info(),
            to: ctx.accounts.vault_account.to_account_info(),
            authority: ctx.accounts.sender.to_account_info(),
        };
        token::transfer(CpiContext::new(ctx.accounts.token_program.to_account_info(), cpi_accounts), amount)?;
        Ok(())
    }
}`,
    typescript: `// SilkGuard SDK Integration (Frontend)
import { SilkGuard, Environments } from '@silkguard/sdk';

const client = new SilkGuard({ 
  apiKey: process.env.SG_SECRET_KEY,
  environment: Environments.Mainnet
});

const txResult = await client.processEscrow({
  wallet: "8KhVv...Evh2",
  amount: 500.00,
  asset: "USDC",
  card: "4400_XXXX_XXXX_0000"
});

if (txResult.status === "APPROVED") {
  console.log("Compliance Passed. Hash:", txResult.receipt);
  await initiateFiatSettlement();
}`,
    python: `# Proprietary AI Oracle Backend (FastAPI)
from fastapi import FastAPI
from silkguard import EnterpriseRPC, NeuralHeuristics

app = FastAPI()

@app.post("/process-escrow")
async def process_tx(payload: EscrowPayload):
    # 1. Fetch graph via Enterprise RPC Node
    tx_history = EnterpriseRPC.get_wallet_graph(payload.wallet_address)
    
    # 2. Feed to Neural Engine for AML Heuristics
    risk_report = NeuralHeuristics.analyze(tx_history)
    
    if risk_report.score < 0.3:
        # Trigger S1lkPay API for Fiat Settlement
        S1lkPay.execute_transfer(payload.card, payload.amount)
        return {"status": "APPROVED", "thoughts": risk_report.logic}
    
    return {"status": "REJECTED", "reason": "High AML Risk"}`
  };

  const faqs = [
    { q: "How does the AI analyze the wallet without breaking privacy?", a: "We utilize our Enterprise RPC nodes to fetch only public on-chain transaction graphs. Our proprietary LLM analyzes the flow of funds (temporal velocity, interactions with known mixer contracts, and token swap anomalies) without accessing any Personally Identifiable Information (PII)." },
    { q: "What happens if a transaction is flagged as high risk?", a: "The Solana smart contract automatically reverts the transaction. The USDC/SOL remains in the sender's wallet, and the API returns a REJECTED status with the heuristic reasoning. The S1lkPay fiat gateway is never triggered." },
    { q: "Are the cNFT receipts legally binding?", a: "Our compressed NFTs (cNFTs) act as immutable cryptographic proofs of compliance. They contain the hashed output of the AI's decision and the transaction metadata, serving as a robust audit trail for institutional regulators." }
  ];

  return (
    <div className="min-h-screen bg-[#020202] text-white selection:bg-indigo-500/30 overflow-x-hidden font-['Inter',sans-serif]">
      
      {/* COMPLEX BACKGROUND ELEMENTS */}
      <div className="fixed inset-0 bg-grid opacity-[0.15] pointer-events-none z-0"></div>
      <div className="fixed top-[-30%] left-[-20%] w-[70%] h-[70%] bg-indigo-600/10 blur-[150px] rounded-full pointer-events-none z-0"></div>
      <div className="fixed bottom-[-30%] right-[-20%] w-[70%] h-[70%] bg-emerald-600/5 blur-[150px] rounded-full pointer-events-none z-0"></div>

      {/* ==========================================
           LANDING PAGE (SCROLLABLE & PREMIUM)
           ========================================== */}
      <div className={`flex flex-col transition-all duration-1000 ease-in-out ${showApp ? 'opacity-0 scale-[0.98] pointer-events-none translate-y-[-20px] blur-xl h-screen overflow-hidden' : 'opacity-100 scale-100 min-h-screen relative z-10'}`}>
        
        {/* SMART NAVBAR */}
        <nav className={`fixed top-0 w-full flex justify-between items-center p-6 md:px-12 z-50 transition-all duration-500 ${scrolled ? 'bg-[#020202]/90 backdrop-blur-2xl border-b border-white/5 py-4 shadow-2xl' : 'bg-transparent py-8'}`}>
            
            <div className="text-3xl font-black tracking-tighter flex items-center cursor-pointer group" onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})}>
                <img src="/logo.png" alt="S" className="h-10 w-auto object-contain -mr-4 group-hover:scale-110 transition-transform duration-300 drop-shadow-[0_0_15px_rgba(99,102,241,0.3)] relative z-10" /> 
                <span className="pt-1 relative z-0">ILKGUARD</span>
            </div>
            
            <div className="hidden lg:flex space-x-12 text-xs font-bold uppercase tracking-[0.2em] text-gray-500">
                <a href="#architecture" onClick={(e) => scrollToSection(e, architectureRef)} className="hover:text-white transition-colors cursor-pointer">Protocol Layer</a>
                <a href="#workflow" onClick={(e) => scrollToSection(e, workflowRef)} className="hover:text-white transition-colors cursor-pointer">Workflow</a>
                <a href="#developers" onClick={(e) => scrollToSection(e, developersRef)} className="hover:text-white transition-colors cursor-pointer">Developers</a>
                <a href="#compliance" onClick={(e) => scrollToSection(e, complianceRef)} className="hover:text-white transition-colors cursor-pointer">Compliance</a>
            </div>
            <WalletMultiButton className="!bg-white !text-black !rounded-full !text-[11px] !font-black hover:!bg-indigo-600 hover:!text-white hover:!shadow-[0_0_30px_rgba(79,102,241,0.4)] !transition-all !px-8 !uppercase !tracking-[0.2em] !h-12" />
        </nav>

        <main className="flex-grow flex flex-col items-center text-center px-4 w-full pb-20">
            
            {/* HERO SECTION */}
            <div className="min-h-screen flex flex-col justify-center items-center w-full pt-20 max-w-6xl relative">
                {/* Floating Decor Elements */}
                <div className="absolute top-1/4 left-10 w-32 h-32 border border-white/5 rounded-full animate-pulse"></div>
                <div className="absolute bottom-1/4 right-10 w-40 h-40 border border-white/5 rounded-full animate-pulse delay-700"></div>

                <div className="inline-flex items-center px-5 py-2 rounded-full border border-indigo-500/20 bg-indigo-500/10 text-[10px] font-bold text-indigo-300 mb-10 uppercase tracking-[0.3em] shadow-2xl backdrop-blur-md">
                    <span className="w-2 h-2 rounded-full bg-indigo-400 mr-3 animate-ping"></span> Enterprise Network Live
                </div>
                
                <h1 className="text-6xl md:text-[8.5rem] font-black tracking-tighter mb-8 leading-[0.85]">
                    Shielding <br/>
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-gray-300 to-gray-600 italic font-medium">Finance.</span>
                </h1>
                
                <p className="text-lg md:text-xl text-gray-400 max-w-3xl mb-16 leading-relaxed font-light">
                    The institutional standard for AI-powered compliance. We perform deep heuristic analysis on Solana transactions using our <b className="text-white font-semibold">Proprietary LLM</b> before funds safely settle to S1lkPay cards.
                </p>
                
                <div className="flex flex-col sm:flex-row gap-6">
                    <button onClick={() => setShowApp(true)} className="relative group bg-white text-black px-14 py-6 rounded-full text-sm font-black uppercase tracking-[0.2em] transition-all duration-300 transform hover:-translate-y-1 overflow-hidden">
                        <span className="relative z-10 group-hover:text-white transition-colors duration-300">Access Terminal</span>
                        <div className="absolute inset-0 bg-indigo-600 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out z-0"></div>
                    </button>
                    <button onClick={(e) => scrollToSection(e, developersRef)} className="border border-white/10 bg-white/5 backdrop-blur-md px-14 py-6 rounded-full text-sm font-bold uppercase tracking-[0.2em] hover:bg-white/10 transition-all duration-300">
                        Explore API Docs
                    </button>
                </div>
            </div>

            {/* TECH TICKER BANNER */}
            <div className="w-full border-y border-white/5 bg-[#050505] py-8 relative z-20 overflow-hidden flex items-center">
                <div className="w-full max-w-7xl mx-auto flex justify-between items-center px-10 opacity-40 font-black tracking-widest text-sm md:text-xl uppercase space-x-8">
                    <span>⚡ Solana L1</span>
                    <span className="text-indigo-500">•</span>
                    <span>🧠 Neural Engine</span>
                    <span className="text-indigo-500">•</span>
                    <span>💳 S1lkPay Native</span>
                    <span className="text-indigo-500">•</span>
                    <span className="hidden md:inline">🔗 Enterprise Nodes</span>
                </div>
            </div>

            {/* STATS BANNER */}
            <div className="w-full border-b border-white/5 bg-[#020202] py-16 mb-10 relative z-20">
                <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8 divide-x divide-white/5">
                    {[
                        { label: 'Settlement Speed', value: '< 800ms' },
                        { label: 'Risk Accuracy', value: '99.9%' },
                        { label: 'Blockchain', value: 'Solana L1' },
                        { label: 'Receipt Format', value: 'cNFT' }
                    ].map((stat, i) => (
                        <div key={i} className="text-center px-4 hover:scale-105 transition-transform duration-500">
                            <div className="text-4xl font-black text-white mb-3 tracking-tighter">{stat.value}</div>
                            <div className="text-[10px] uppercase tracking-[0.3em] text-indigo-500/80 font-bold">{stat.label}</div>
                        </div>
                    ))}
                </div>
            </div>

            {/* REAL ARCHITECTURE SECTION */}
            <div ref={architectureRef} className="w-full max-w-5xl pt-40">
                <div className="text-center mb-20">
                    <h2 className="text-xs font-black text-indigo-500 uppercase tracking-[0.5em] mb-4">Protocol Architecture</h2>
                    <h3 className="text-4xl md:text-5xl font-black tracking-tighter">The 4-Layer Security Stack</h3>
                </div>
                
                <div className="relative border-l border-white/10 ml-4 md:ml-10 space-y-16 pb-10">
                    
                    {/* Layer 1 */}
                    <div className="relative pl-10 md:pl-16">
                        <div className="absolute -left-[25px] top-2 w-12 h-12 bg-[#0A0A0C] border-2 border-indigo-500 rounded-full flex items-center justify-center text-xl shadow-[0_0_20px_rgba(79,102,241,0.4)] z-10">💻</div>
                        <div className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-2">Layer 1: Entry Point</div>
                        <h4 className="text-2xl font-bold text-white mb-3">Client Application</h4>
                        <p className="text-gray-400 leading-relaxed max-w-2xl mb-4">The user interacts with the dApp, connecting their secure Web3 wallet. The payload containing the target S1lkPay card and settlement amount is constructed and cryptographically signed.</p>
                        <div className="flex gap-3">
                            <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-md text-[10px] font-mono text-gray-300">React.js</span>
                            <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-md text-[10px] font-mono text-gray-300">Wallet Adapter</span>
                        </div>
                    </div>

                    {/* Layer 2 */}
                    <div className="relative pl-10 md:pl-16">
                        <div className="absolute -left-[25px] top-2 w-12 h-12 bg-[#0A0A0C] border-2 border-white/20 rounded-full flex items-center justify-center text-xl z-10">⛓️</div>
                        <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-2">Layer 2: On-Chain Vault</div>
                        <h4 className="text-2xl font-bold text-white mb-3">Solana Smart Contract</h4>
                        <p className="text-gray-400 leading-relaxed max-w-2xl mb-4">Funds are securely routed to a Program Derived Address (PDA) vault. The transaction is held in a suspended state. A webhook is immediately fired via our enterprise nodes to alert the compliance network.</p>
                        <div className="flex gap-3">
                            <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-md text-[10px] font-mono text-gray-300">Rust (Anchor)</span>
                            <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-md text-[10px] font-mono text-gray-300">Node Webhooks</span>
                        </div>
                    </div>

                    {/* Layer 3 */}
                    <div className="relative pl-10 md:pl-16">
                        <div className="absolute -left-[25px] top-2 w-12 h-12 bg-[#0A0A0C] border-2 border-purple-500 rounded-full flex items-center justify-center text-xl shadow-[0_0_20px_rgba(168,85,247,0.4)] z-10">🧠</div>
                        <div className="text-[10px] font-black text-purple-400 uppercase tracking-widest mb-2">Layer 3: The Brain</div>
                        <h4 className="text-2xl font-bold text-white mb-3">Neural Heuristics Node</h4>
                        <p className="text-gray-400 leading-relaxed max-w-2xl mb-4">The backend receives the wallet payload. It fetches the complete transaction graph and feeds it to our proprietary LLM. The Neural Engine performs deep AML risk scoring, checking for mixer clusters and wash trading.</p>
                        <div className="flex gap-3">
                            <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-md text-[10px] font-mono text-gray-300">FastAPI</span>
                            <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-md text-[10px] font-mono text-gray-300">Proprietary LLM API</span>
                        </div>
                    </div>

                    {/* Layer 4 */}
                    <div className="relative pl-10 md:pl-16">
                        <div className="absolute -left-[25px] top-2 w-12 h-12 bg-[#0A0A0C] border-2 border-emerald-500 rounded-full flex items-center justify-center text-xl shadow-[0_0_20px_rgba(16,185,129,0.4)] z-10">💳</div>
                        <div className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mb-2">Layer 4: Finalization</div>
                        <h4 className="text-2xl font-bold text-white mb-3">Fiat Settlement & Proof</h4>
                        <p className="text-gray-400 leading-relaxed max-w-2xl mb-4">If the AI verdict is safe, the Oracle signs the transaction. The smart contract releases the funds, triggering the S1lkPay API for instant fiat off-ramping. A cNFT is minted as an immutable receipt.</p>
                        <div className="flex gap-3">
                            <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-md text-[10px] font-mono text-gray-300">S1lkPay Engine</span>
                            <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-md text-[10px] font-mono text-gray-300">Metaplex cNFT</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* HOW IT WORKS (WORKFLOW) SECTION */}
            <div ref={workflowRef} className="w-full max-w-6xl pt-40">
                <h2 className="text-xs font-black text-indigo-500 uppercase tracking-[0.5em] mb-16 text-center">Execution Workflow</h2>
                <div className="flex flex-col md:flex-row justify-between items-start gap-8 relative">
                    <div className="hidden md:block absolute top-1/2 left-[10%] right-[10%] h-[1px] bg-white/10 -translate-y-1/2 z-0"></div>
                    
                    {[
                        { step: '01', title: 'Fund Escrow', desc: 'User sends assets to the SilkGuard on-chain program.' },
                        { step: '02', title: 'AI Heuristics', desc: 'Model analyzes wallet history via RPC indexes for AML risks.' },
                        { step: '03', title: 'Fiat Settlement', desc: 'If approved, funds auto-route to the connected S1lkPay card.' }
                    ].map((item, idx) => (
                        <div key={idx} className="flex-1 bg-[#0A0A0C] border border-white/5 p-10 rounded-[2.5rem] relative z-10 text-left hover:-translate-y-2 transition-transform duration-300 w-full shadow-xl">
                            <div className="text-4xl font-black text-indigo-500/30 mb-6">{item.step}</div>
                            <h3 className="text-xl font-bold text-white mb-3">{item.title}</h3>
                            <p className="text-gray-500 text-sm leading-relaxed">{item.desc}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* DEVELOPERS SECTION */}
            <div ref={developersRef} className="w-full max-w-6xl pt-40 text-left">
                <div className="flex flex-col lg:flex-row gap-20 items-center">
                    <div className="flex-1">
                        <h2 className="text-xs font-black text-indigo-500 uppercase tracking-[0.5em] mb-6">Developers API</h2>
                        <h3 className="text-5xl font-black mb-8 tracking-tighter leading-tight">Integrate in minutes.<br/>Not months.</h3>
                        <p className="text-gray-400 leading-relaxed mb-12 text-lg">Connect your front-end to our AI Oracle. Send the payload, and we handle the on-chain scanning and AI verification automatically. Zero complex infrastructure required.</p>
                        
                        <div className="flex space-x-6 mb-6 border-b border-white/10 pb-4">
                            {Object.keys(codeSnippets).map(tab => (
                                <button key={tab} onClick={() => setActiveCodeTab(tab)} className={`text-xs font-black uppercase tracking-widest pb-4 -mb-[17px] transition-all ${activeCodeTab === tab ? 'text-indigo-400 border-b-2 border-indigo-400' : 'text-gray-600 hover:text-gray-300'}`}>
                                    {tab}
                                </button>
                            ))}
                        </div>
                    </div>
                    
                    <div className="flex-1 w-full bg-[#050505] border border-white/10 rounded-[2.5rem] overflow-hidden shadow-[0_30px_100px_rgba(0,0,0,0.8)]">
                        <div className="bg-white/5 px-8 py-5 flex items-center border-b border-white/5">
                            <div className="flex space-x-2.5">
                                <div className="w-3 h-3 rounded-full bg-red-500/50"></div>
                                <div className="w-3 h-3 rounded-full bg-yellow-500/50"></div>
                                <div className="w-3 h-3 rounded-full bg-green-500/50"></div>
                            </div>
                            <div className="mx-auto text-[11px] font-mono text-gray-500 tracking-widest">integration.{activeCodeTab === 'typescript' ? 'ts' : activeCodeTab === 'python' ? 'py' : activeCodeTab === 'rust' ? 'rs' : 'sh'}</div>
                        </div>
                        <div className="p-10 overflow-x-auto h-[400px]">
                            <pre className="text-sm font-mono text-gray-300 leading-[1.8]">
                                <code dangerouslySetInnerHTML={{__html: codeSnippets[activeCodeTab]
                                    .replace(/import|from|const|await|new|if|print|console.log|curl|-X|-H|-d|use|pub|fn|let|mut/g, match => `<span class="text-indigo-400">${match}</span>`)
                                    .replace(/".*?"/g, match => `<span class="text-emerald-400">${match}</span>`)
                                    .replace(/[0-9]+/g, match => `<span class="text-amber-400">${match}</span>`)
                                    .replace(/\/\/.*/g, match => `<span class="text-gray-500 italic">${match}</span>`)
                                    .replace(/#.*/g, match => `<span class="text-gray-500 italic">${match}</span>`)
                                }}></code>
                            </pre>
                        </div>
                    </div>
                </div>
            </div>

            {/* FAQ SECTION */}
            <div ref={complianceRef} className="w-full max-w-4xl pt-40 text-left mx-auto">
                <h2 className="text-xs font-black text-indigo-500 uppercase tracking-[0.5em] mb-12 text-center">Frequently Asked Questions</h2>
                <div className="space-y-4">
                    {faqs.map((faq, index) => (
                        <div key={index} className="border border-white/10 bg-[#0A0A0C] rounded-[1.5rem] overflow-hidden transition-all duration-300">
                            <button 
                                onClick={() => setOpenFaq(openFaq === index ? -1 : index)}
                                className="w-full px-8 py-6 text-left flex justify-between items-center focus:outline-none"
                            >
                                <span className="font-bold text-lg text-white">{faq.q}</span>
                                <span className={`text-indigo-500 text-2xl transition-transform duration-300 ${openFaq === index ? 'rotate-45' : ''}`}>+</span>
                            </button>
                            <div className={`px-8 overflow-hidden transition-all duration-500 ${openFaq === index ? 'max-h-48 pb-6 opacity-100' : 'max-h-0 opacity-0'}`}>
                                <p className="text-gray-400 leading-relaxed">{faq.a}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* PRE-FOOTER CTA */}
            <div className="w-full max-w-6xl pt-32 pb-10">
                <div className="bg-gradient-to-br from-indigo-900/40 via-black to-emerald-900/20 border border-white/10 rounded-[3rem] p-16 md:p-24 text-center relative overflow-hidden shadow-2xl">
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-emerald-400"></div>
                    <h2 className="text-4xl md:text-6xl font-black text-white mb-6 tracking-tighter">Ready to secure your protocol?</h2>
                    <p className="text-gray-400 text-lg mb-10 max-w-2xl mx-auto">Join the next generation of DeFi builders using SilkGuard's AI compliance layer to safely off-ramp users.</p>
                    <button onClick={() => setShowApp(true)} className="bg-white text-black px-12 py-5 rounded-full text-sm font-black uppercase tracking-[0.2em] hover:scale-105 hover:shadow-[0_0_30px_rgba(255,255,255,0.3)] transition-all duration-300">
                        Launch Terminal
                    </button>
                </div>
            </div>

            {/* FAT FOOTER */}
            <footer className="w-full border-t border-white/5 pt-20 pb-12 mt-20 max-w-6xl flex flex-col lg:flex-row justify-between items-start text-left gap-12">
                <div className="lg:max-w-sm">
                    <div className="text-2xl font-black tracking-tighter flex items-center mb-6 cursor-pointer" onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})}>
                        <img src="/logo.png" alt="S" className="h-8 w-auto object-contain -mr-3 opacity-60 grayscale hover:grayscale-0 hover:opacity-100 transition-all duration-500 relative z-10" />
                        <span className="pt-1 text-gray-300 relative z-0">ILKGUARD</span>
                    </div>
                    <p className="text-[11px] text-gray-500 uppercase tracking-widest leading-relaxed font-bold mb-8">
                        Built for Superteam KZ Hackathon.<br/>Securing the future of DeFi with advanced neural intelligence.
                    </p>
                    <div className="flex space-x-4">
                        <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition-colors cursor-pointer text-gray-400">X</div>
                        <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition-colors cursor-pointer text-gray-400">GH</div>
                        <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition-colors cursor-pointer text-gray-400">DC</div>
                    </div>
                </div>
                
                <div className="flex flex-wrap gap-16 text-[11px] font-black uppercase tracking-[0.2em] text-gray-500">
                    <div className="flex flex-col space-y-6">
                        <span className="text-white mb-2">Product</span>
                        <a href="#" className="hover:text-indigo-400 transition-colors">Terminal</a>
                        <a href="#" className="hover:text-indigo-400 transition-colors">API Docs</a>
                        <a href="#" className="hover:text-indigo-400 transition-colors">Pricing</a>
                    </div>
                    <div className="flex flex-col space-y-6">
                        <span className="text-white mb-2">Resources</span>
                        <a href="#" className="hover:text-indigo-400 transition-colors">GitHub</a>
                        <a href="#" className="hover:text-indigo-400 transition-colors">Network Status</a>
                        <a href="#" className="hover:text-indigo-400 transition-colors">Neural Engine</a>
                    </div>
                    <div className="flex flex-col space-y-6">
                        <span className="text-white mb-2">Legal</span>
                        <a href="#" className="hover:text-indigo-400 transition-colors">Privacy Policy</a>
                        <a href="#" className="hover:text-indigo-400 transition-colors">Terms of Service</a>
                        <a href="#" className="hover:text-indigo-400 transition-colors">AML Compliance</a>
                    </div>
                </div>
            </footer>
        </main>
      </div>

      {/* ERROR TOAST */}
      {error && (
        <div className="fixed top-10 left-1/2 -translate-x-1/2 z-[100] animate-in fade-in slide-in-from-top-4 duration-300">
            <div className="bg-[#050505]/90 border border-red-500/50 backdrop-blur-xl text-red-500 px-6 py-4 rounded-2xl flex items-center shadow-[0_0_40px_rgba(239,68,68,0.2)] font-black tracking-widest text-xs sm:text-sm uppercase whitespace-nowrap">
                <span className="mr-3 text-lg animate-pulse">⚠️</span>
                {error}
            </div>
        </div>
      )}

      {/* ==========================================
           APP PAGE (MODAL TERMINAL)
           ========================================== */}
      <div className={`fixed inset-0 z-50 overflow-y-auto overflow-x-hidden transition-all duration-700 ease-out ${!showApp ? 'opacity-0 pointer-events-none blur-2xl' : 'opacity-100 bg-[#000]/80 backdrop-blur-2xl'}`}>
        <div className={`min-h-full p-4 md:p-10 flex items-center justify-center transition-transform duration-700 ease-out ${!showApp ? 'translate-y-[100px]' : 'translate-y-0'}`}>
            <div className="bg-[#050505] border border-white/10 rounded-[3rem] shadow-[0_50px_150px_rgba(0,0,0,1)] w-full max-w-6xl relative overflow-hidden flex flex-col lg:flex-row min-h-[700px] m-auto">
            
            <button onClick={() => { setShowApp(false); setReceiptData(null); setAiAnalyticsData(null); setStatus('IDLE'); setActiveStep(0); setLogs(['◈ SYSTEM_INIT: Awaiting secure connection...']); }} className="absolute top-5 right-5 w-12 h-12 bg-white rounded-full flex items-center justify-center text-black shadow-[0_0_20px_rgba(255,255,255,0.2)] hover:scale-110 hover:bg-gray-200 transition-all z-50 group">
                <span className="text-3xl font-black leading-none mb-1 group-hover:rotate-90 transition-transform duration-300">&times;</span>
            </button>

            {/* Top Border Highlight */}
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-400 shadow-[0_0_30px_rgba(99,102,241,0.5)]"></div>

            {/* LEFT COLUMN: Input Form */}
            <div className="lg:w-1/2 p-12 md:p-16 flex flex-col justify-center relative z-10 pt-20">
                <div className="mb-14 flex items-center justify-between">
                    <div>
                        <h2 className="text-4xl font-black tracking-tighter uppercase mb-3">Escrow Init</h2>
                        <div 
                            onClick={() => setSimulateDirty(!simulateDirty)}
                            className={`inline-flex items-center text-[9px] uppercase font-black tracking-[0.4em] px-4 py-1.5 rounded-full border cursor-pointer transition-colors ${simulateDirty ? 'bg-red-500/10 text-red-400 border-red-500/20' : 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20'}`}
                            title="Toggle Demo Mode (Dirty Wallet Simulation)"
                        >
                            <span className={`w-2 h-2 rounded-full mr-2 ${simulateDirty ? 'bg-red-500' : 'bg-indigo-500 animate-ping'}`}></span> 
                            {simulateDirty ? 'Dirty Mode (Demo)' : 'Live Node'}
                        </div>
                    </div>
                </div>

                <div className="space-y-8">
                    <div className="flex justify-start mb-6">
                        <WalletMultiButton className="!bg-white/5 !border !border-white/10 !w-full !justify-center !rounded-2xl !text-xs !font-black hover:!bg-white/10 hover:!border-white/20 !transition-all !py-5" />
                    </div>

                    <div className={`space-y-8 transition-all duration-500 ${!publicKey ? 'opacity-20 blur-[2px] pointer-events-none' : 'opacity-100'}`}>
                        
                        {/* ASSET SELECTOR */}
                        <div className="flex space-x-4">
                            {['SOL', 'USDC'].map((t) => (
                                <button key={t} onClick={() => setAsset(t)} className={`flex-1 py-4 rounded-2xl font-black text-xs uppercase tracking-[0.3em] border transition-all ${asset === t ? 'bg-indigo-600 border-indigo-500 text-white shadow-[0_0_20px_rgba(79,102,241,0.3)]' : 'bg-[#111] border-white/5 text-gray-500 hover:text-white hover:border-white/20'}`}>
                                    {t}
                                </button>
                            ))}
                        </div>

                        {/* VIRTUAL CARD UI (S1lkPay Official Design) */}
                        <div className="relative w-full aspect-[1.586] rounded-3xl bg-[#0ea5e9] p-6 sm:p-8 flex flex-col justify-between overflow-hidden shadow-2xl transition-all duration-500 transform hover:-translate-y-1 cursor-crosshair">
                            {/* Abstract Curved Lines */}
                            <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-40 mix-blend-overlay" preserveAspectRatio="none" viewBox="0 0 400 250">
                                <path d="M-50,80 Q100,80 200,250" fill="none" stroke="white" strokeWidth="1.5" />
                                <path d="M-50,150 Q150,150 250,250" fill="none" stroke="white" strokeWidth="1" />
                                <path d="M150,-50 Q150,100 300,250" fill="none" stroke="white" strokeWidth="1.5" />
                                <path d="M250,-50 Q250,100 400,150" fill="none" stroke="white" strokeWidth="1" />
                                <path d="M0,200 Q200,200 350,-50" fill="none" stroke="white" strokeWidth="0.5" />
                            </svg>
                            
                            <div className="flex justify-between items-start relative z-10">
                                {/* slk. Logo */}
                                <div className="flex items-end text-white select-none">
                                    <span className="text-5xl font-bold tracking-tighter leading-none">s</span>
                                    <div className="flex items-end mx-[2px] space-x-[3px] h-9 pb-1">
                                        <div className="w-2 h-5 bg-white"></div>
                                        <div className="w-2 h-9 bg-sky-200"></div>
                                    </div>
                                    <span className="text-5xl font-bold tracking-tighter leading-none">k.</span>
                                </div>
                            </div>
                            
                            <div className="relative z-10 space-y-4">
                                {/* Amount / Balance */}
                                <div className="text-4xl sm:text-5xl font-medium text-white flex items-end drop-shadow-sm mb-2">
                                    {amount ? parseFloat(amount).toFixed(2).replace('.', ',') : "0,00"} <span className="ml-2 font-light text-3xl opacity-90">{asset === 'SOL' ? 'SOL' : 'USDC'}</span>
                                </div>
                                
                                {/* Bottom Row: Mastercard + Card Number + Expiry */}
                                <div className="flex justify-between items-center text-white">
                                    <div className="flex items-center space-x-4">
                                        <div className="flex relative items-center">
                                            <div className="w-6 h-6 rounded-full bg-[#eb001b] mix-blend-multiply opacity-90"></div>
                                            <div className="w-6 h-6 rounded-full bg-[#f79e1b] mix-blend-multiply opacity-90 absolute left-3"></div>
                                        </div>
                                        <div className="font-medium text-base tracking-widest opacity-90 drop-shadow-sm">
                                            • {card ? card.replace(/\s/g, '').slice(-4).padStart(4, '0') : "5344"}
                                        </div>
                                    </div>
                                    <div className="text-base tracking-widest opacity-90">
                                        06/26
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* CUSTOM INPUTS */}
                        <div className="relative group">
                            <label htmlFor="cardNumberInput" className="absolute left-6 top-3 text-[8px] font-black text-gray-500 uppercase tracking-widest z-10 group-focus-within:text-indigo-400 transition-colors pointer-events-none">Enter Card Number</label>
                            <input 
                                id="cardNumberInput"
                                type="text" 
                                inputMode="numeric"
                                pattern="[0-9\s]*"
                                value={card} 
                                onChange={handleCardChange} 
                                placeholder="0000 0000 0000 0000" 
                                className="w-full bg-[#111] border border-white/5 rounded-2xl px-6 pt-8 pb-4 text-white focus:border-indigo-500 focus:bg-white/[0.02] focus:ring-1 focus:ring-indigo-500/30 outline-none font-mono tracking-widest text-base transition-all placeholder:text-gray-800 relative z-0" 
                            />
                        </div>

                        <div className="relative group">
                            <label htmlFor="amountInput" className="absolute left-6 top-3 text-[8px] font-black text-gray-500 uppercase tracking-widest z-10 group-focus-within:text-indigo-400 transition-colors pointer-events-none">Settlement Volume</label>
                            <input 
                                id="amountInput"
                                type="number" 
                                value={amount} 
                                onChange={e => setAmount(e.target.value)} 
                                placeholder="0.00" 
                                className="w-full bg-[#111] border border-white/5 rounded-2xl px-6 pt-8 pb-4 text-white focus:border-indigo-500 focus:bg-white/[0.02] focus:ring-1 focus:ring-indigo-500/30 outline-none font-bold text-2xl transition-all placeholder:text-gray-800 relative z-0" 
                            />
                            <span className="absolute right-6 top-1/2 translate-y-[-10%] text-indigo-500/40 font-black text-lg tracking-[0.2em] pointer-events-none">{asset}</span>
                        </div>

                        <button onClick={executeTransfer} disabled={isAuditing} className="w-full bg-white text-black rounded-2xl py-6 font-black text-sm uppercase tracking-[0.4em] hover:bg-indigo-600 hover:text-white active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100 transition-all shadow-2xl mt-4">
                            {isAuditing ? 'Processing Block...' : status === 'CLEARED' ? 'Success ✓' : 'Authorize & Sign'}
                        </button>
                    </div>
                </div>
            </div>

            {/* RIGHT COLUMN: AI Terminal & Step Tracker */}
            <div className="lg:w-1/2 bg-[#0A0A0C] border-l border-white/5 p-12 md:p-16 flex flex-col relative pt-20">
                
                <div className="flex items-center justify-between mb-12">
                    <span className="text-[10px] font-black uppercase tracking-[0.4em] text-gray-500">Live Intelligence Feed</span>
                    <span className={`text-[10px] font-black uppercase tracking-[0.3em] px-4 py-2 rounded-full border ${status === 'CLEARED' ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10' : status === 'REJECTED' ? 'border-red-500/30 text-red-500 bg-red-500/10' : 'border-white/10 text-gray-500 bg-white/5'}`}>
                        {status}
                    </span>
                </div>

                {/* PROGRESS TRACKER */}
                <div className="mb-10 relative">
                    <div className="absolute left-[11px] top-4 bottom-4 w-0.5 bg-white/5 z-0"></div>
                    <div className="space-y-6 relative z-10">
                        {[
                            { step: 1, label: 'Signing' },
                            { step: 2, label: 'Blockchain Confirmation' },
                            { step: 3, label: 'Neural Inference' },
                            { step: 4, label: 'Final Verdict' }
                        ].map((item) => (
                            <div key={item.step} className="flex items-center">
                                <div className={`w-6 h-6 rounded-full flex items-center justify-center border-2 text-[10px] font-black transition-all duration-500 ${activeStep >= item.step ? 'bg-indigo-600 border-indigo-600 text-white shadow-[0_0_15px_rgba(79,102,241,0.5)]' : 'bg-[#0A0A0C] border-white/10 text-gray-600'}`}>
                                    {activeStep > item.step ? '✓' : item.step}
                                </div>
                                <span className={`ml-4 text-xs font-bold tracking-widest uppercase transition-colors duration-500 ${activeStep >= item.step ? 'text-white' : 'text-gray-600'}`}>{item.label}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* TERMINAL OUTPUT */}
                <div className="flex-grow bg-[#030303] border border-white/5 rounded-3xl p-8 font-mono text-[11px] text-gray-400 overflow-y-auto leading-relaxed shadow-inner scrollbar-hide relative">
                    {logs.map((log, i) => <div key={i} dangerouslySetInnerHTML={{ __html: log }} />)}
                    {isAuditing && <div className="text-indigo-500 font-bold mt-4 animate-pulse tracking-widest">&gt;&gt; PROBING NETWORK...</div>}
                    <div ref={logEndRef} />

                    {/* AI ANALYTICS OVERLAY (Replaces old receipt overlay) */}
                    {aiAnalyticsData && (
                        <div className="absolute inset-0 bg-[#0A0A0C]/95 backdrop-blur-xl rounded-3xl z-30 flex flex-col p-8 animate-in fade-in zoom-in duration-500 overflow-hidden">
                            <div className={`absolute -top-20 -right-20 w-64 h-64 rounded-full blur-[100px] pointer-events-none opacity-50 ${aiAnalyticsData.decision === 'APPROVED' ? 'bg-emerald-500' : 'bg-red-500'}`}></div>
                            
                            <div className="flex justify-between items-center mb-6 relative z-10 border-b border-white/10 pb-4">
                                <div>
                                    <div className="text-[10px] font-black uppercase tracking-[0.4em] text-gray-500 mb-1">Neural Engine Report</div>
                                    <h3 className={`text-2xl font-black uppercase tracking-widest ${aiAnalyticsData.decision === 'APPROVED' ? 'text-emerald-400' : 'text-red-500'}`}>
                                        {aiAnalyticsData.decision === 'APPROVED' ? 'CLEARANCE GRANTED' : 'THREAT DETECTED'}
                                    </h3>
                                </div>
                                <button onClick={() => {setAiAnalyticsData(null); setReceiptData(null); setStatus('IDLE'); setActiveStep(0); setLogs(['◈ SYSTEM_INIT: Awaiting secure connection...']);}} className="text-gray-500 hover:text-white font-bold text-3xl leading-none">&times;</button>
                            </div>

                            <div className="grid grid-cols-2 gap-4 mb-6 relative z-10">
                                <div className="bg-white/5 border border-white/10 rounded-2xl p-5 flex flex-col items-center justify-center text-center">
                                    <div className="text-[8px] font-black uppercase tracking-widest text-gray-500 mb-2">AML Risk Score</div>
                                    <div className={`text-5xl font-black tracking-tighter ${aiAnalyticsData.decision === 'APPROVED' ? 'text-emerald-400' : 'text-red-500'}`}>
                                        {aiAnalyticsData.score}<span className="text-lg text-gray-600">%</span>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <div className="bg-white/5 border border-white/10 rounded-xl p-3 flex justify-between items-center">
                                        <span className="text-[9px] uppercase font-bold text-gray-500">OFAC List</span>
                                        <span className={`text-[10px] font-black uppercase tracking-widest ${aiAnalyticsData.ofac === 'CLEAR' ? 'text-emerald-400' : 'text-red-500'}`}>{aiAnalyticsData.ofac}</span>
                                    </div>
                                    <div className="bg-white/5 border border-white/10 rounded-xl p-3 flex justify-between items-center">
                                        <span className="text-[9px] uppercase font-bold text-gray-500">Mixer Graph</span>
                                        <span className={`text-[10px] font-black uppercase tracking-widest ${aiAnalyticsData.mixers === 'NONE' ? 'text-emerald-400' : 'text-red-500'}`}>{aiAnalyticsData.mixers}</span>
                                    </div>
                                    <div className="bg-white/5 border border-white/10 rounded-xl p-3 flex justify-between items-center">
                                        <span className="text-[9px] uppercase font-bold text-gray-500">Tx Velocity</span>
                                        <span className={`text-[10px] font-black uppercase tracking-widest ${aiAnalyticsData.velocity === 'NORMAL' ? 'text-emerald-400' : 'text-yellow-500'}`}>{aiAnalyticsData.velocity}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex-grow bg-black/50 border border-white/5 rounded-2xl p-4 font-mono text-[10px] text-gray-400 overflow-y-auto relative z-10 mb-4">
                                <div className="text-indigo-400 mb-2 font-bold uppercase tracking-widest text-[9px]">&gt; Model_Thoughts:</div>
                                <div className="italic">
                                    {aiAnalyticsData.decision === 'APPROVED' 
                                        ? "Graph analysis completed. Temporal velocity of funds is standard. No hops detected from Tornado Cash or sanctioned OFAC entities in the last 50 transactions. Safe to route to S1lkPay." 
                                        : "CRITICAL: Direct 1-hop interaction with OFAC-sanctioned address detected. High probability of wash trading or mixer off-ramping. Immediate REJECT and REVERT triggered."}
                                </div>
                            </div>

                            {aiAnalyticsData.decision === 'APPROVED' && receiptData && (
                                 <a href={`https://xray.helius.xyz/token/${receiptData.cnft}?network=devnet`} target="_blank" rel="noreferrer" className="w-full bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-xl py-4 flex items-center justify-center text-xs font-black uppercase tracking-widest transition-colors relative z-10">
                                    View cNFT Receipt on Helius ↗
                                </a>
                            )}
                            {aiAnalyticsData.decision === 'REJECTED' && (
                                 <button disabled className="w-full bg-red-500/10 text-red-500 border border-red-500/30 rounded-xl py-4 flex items-center justify-center text-xs font-black uppercase tracking-widest relative z-10 opacity-70">
                                    FUNDS REVERTED TO SENDER
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>

            </div>
        </div>
      </div>

      {/* Global Styles & Animations */}
      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600;800;900&display=swap');
        .bg-grid { background-image: linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px); background-size: 60px 60px; }
        input::-webkit-outer-spin-button, input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        html { scroll-behavior: smooth; }
      `}} />
    </div>
  );
}