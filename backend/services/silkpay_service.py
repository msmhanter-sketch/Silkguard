import asyncio
import uuid

class SilkPayService:
    async def execute_fiat_settlement(self, card_number: str, amount_sol: float) -> str:
        """
        Имитирует вызов к банковскому API SilkPay для пополнения карты.
        В реальной жизни здесь был бы POST запрос к их шлюзу.
        """
        print(f"🏦 [S1LKPAY API] Инициирован перевод фиата...")
        print(f"🏦 [S1LKPAY API] Карта: **** **** **** {card_number[-4:] if len(card_number) >= 4 else card_number} | Сумма: {amount_sol} SOL")
        
        # Имитация сетевой задержки банковского шлюза
        await asyncio.sleep(1.5)
        
        # Генерируем фейковый номер чека SilkPay
        receipt_id = f"SPAY-{str(uuid.uuid4()).split('-')[0].upper()}-{str(uuid.uuid4()).split('-')[1].upper()}"
        print(f"✅ [S1LKPAY API] УСПЕХ! Фиат зачислен. ID квитанции: {receipt_id}")
        
        return receipt_id

silkpay_service = SilkPayService()
