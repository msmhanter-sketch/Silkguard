import httpx
from solana.rpc.async_api import AsyncClient
from solders.keypair import Keypair
from solders.pubkey import Pubkey
from solders.signature import Signature
from solders.system_program import TransferParams, transfer
from solders.message import MessageV0
from solders.transaction import VersionedTransaction
from config import settings

class SolanaService:
    def __init__(self):
        self.api_key = settings.HELIUS_API_KEY
        self.rpc_url = f"https://devnet.helius-rpc.com/?api-key={self.api_key}"
        self.base_url = "https://api.helius.xyz/v0"
        self.payer = Keypair.from_bytes(settings.SECRET_KEY_BYTES)

    async def verify_transaction(self, signature_str: str) -> bool:
        """ОРАКУЛ: Проверяет, реально ли транзакция прошла в блокчейне"""
        async with AsyncClient(self.rpc_url) as client:
            try:
                print(f"🔍 [RPC] Верификация транзакции: {signature_str[:15]}...")
                sig = Signature.from_string(signature_str)
                response = await client.get_signature_statuses([sig])
                
                status = response.value[0]
                if status is not None and status.err is None:
                    print("✅ [RPC] Транзакция подтверждена в сети Solana!")
                    return True
                else:
                    print("⚠️ [RPC] Ошибка в транзакции или она еще не подтверждена.")
                    return False
            except Exception as e:
                print(f"❌ [RPC] Ошибка проверки: {e}")
                return False

    async def get_wallet_history(self, wallet_address: str):
        """Сбор графа транзакций для ИИ"""
        url = f"{self.base_url}/addresses/{wallet_address}/transactions?api-key={self.api_key}&cluster=devnet"
        async with httpx.AsyncClient() as client:
            try:
                response = await client.get(url)
                transactions = response.json()
                if not transactions: return "Новый кошелек. Истории нет."
                history = "Последние действия:\n"
                for tx in transactions[:5]:
                    history += f"- {tx.get('type')} | {tx.get('description')}\n"
                return history
            except: 
                return "Ошибка получения истории."

    async def send_transfer(self, to_address: str, amount_sol: float) -> str:
        """Перевод SOL."""
        async with AsyncClient(self.rpc_url) as client:
            try:
                print(f"💸 [SOLANA] Инициируем перевод {amount_sol} SOL на {to_address[:8]}...")
                
                # Получаем последний blockhash
                recent_blockhash_resp = await client.get_latest_blockhash()
                recent_blockhash = recent_blockhash_resp.value.blockhash
                
                receiver_pubkey = Pubkey.from_string(to_address)
                
                # Переводим SOL (умножаем на lamports: 1 SOL = 1_000_000_000 lamports)
                lamports = int(amount_sol * 1_000_000_000)
                
                ix = transfer(
                    TransferParams(
                        from_pubkey=self.payer.pubkey(),
                        to_pubkey=receiver_pubkey,
                        lamports=lamports
                    )
                )
                
                msg = MessageV0.try_compile(
                    self.payer.pubkey(),
                    [ix],
                    [],
                    recent_blockhash
                )
                
                tx = VersionedTransaction(msg, [self.payer])
                
                # Отправка транзакции
                signature = await client.send_transaction(tx)
                print(f"✅ [SOLANA] Перевод успешен! Хэш: {signature.value}")
                return str(signature.value)
                
            except Exception as e:
                print(f"❌ [SOLANA] Ошибка при переводе: {e}")
                return None

    async def mint_cnft_receipt(self, user_wallet: str, amount: float) -> str:
        """Минт сжатого NFT (cNFT) через Helius Mint API как чека об успешной транзакции"""
        url = f"https://devnet.helius-rpc.com/?api-key={self.api_key}"
        
        payload = {
            "jsonrpc": "2.0",
            "id": "silkguard-receipt",
            "method": "mintCompressedNft",
            "params": {
                "name": "SilkGuard Receipt",
                "symbol": "SGR",
                "owner": user_wallet,
                "description": f"Verified AML Escrow. Settled {amount} USDC via S1lkPay.",
                "attributes": [
                    { "trait_type": "Status", "value": "CLEARED" },
                    { "trait_type": "Amount", "value": str(amount) }
                ],
                "imageUrl": "https://shdw-drive.genesysgo.net/7rA81aUj5ZqW2N8eZz9C8D6aR7SjG8Z7J3/silkguard.png"
            }
        }
        
        async with httpx.AsyncClient() as client:
            try:
                print(f"🖼️ [cNFT] Инициируем минт чека для {user_wallet[:8]}...")
                response = await client.post(url, json=payload)
                data = response.json()
                
                if "result" in data and "assetId" in data["result"]:
                    asset_id = data["result"]["assetId"]
                    print(f"✅ [cNFT] Успешно сминчен! Asset ID: {asset_id}")
                    return asset_id
                else:
                    print(f"⚠️ [cNFT] Ошибка API Helius: {data}")
                    return None
            except Exception as e:
                print(f"❌ [cNFT] Сетевая ошибка при минте: {e}")
                return None

solana_service = SolanaService()