import os
import json
from dotenv import load_dotenv

load_dotenv()

class Settings:
    def __init__(self):
        self.GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
        self.HELIUS_API_KEY = os.getenv("HELIUS_API_KEY")
        self.S1LKPAY_WALLET = os.getenv("S1LKPAY_WALLET")
        
        raw_secret = os.getenv("SECRET_KEY_BYTES")
        self.SECRET_KEY_BYTES = json.loads(raw_secret) if raw_secret else []

        if not all([self.GEMINI_API_KEY, self.HELIUS_API_KEY, self.S1LKPAY_WALLET, self.SECRET_KEY_BYTES]):
            raise ValueError("❌ Ошибка: Проверь .env, не все переменные заполнены!")

settings = Settings()