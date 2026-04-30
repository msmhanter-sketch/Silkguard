import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'

// Базовые провайдеры
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';

// Стили модалки
import '@solana/wallet-adapter-react-ui/styles.css';

// Импорты старых адаптеров удалены.
// Современный Wallet Standard автоматически подхватывает Phantom, Solflare, Backpack и др.
const wallets = [];

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {/* Подключаемся к Devnet */}
    <ConnectionProvider endpoint="https://api.devnet.solana.com">
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          <App />
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  </React.StrictMode>,
)