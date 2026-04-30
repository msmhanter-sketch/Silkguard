import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from models import EscrowRequest, AuditResponse
from config import settings
from services.solana_service import solana_service
from services.ai_service import ai_service
from services.ofac_service import ofac_service
from services.silkpay_service import silkpay_service

app = FastAPI(title="SilkGuard Enterprise Oracle")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
async def health_check():
    return {
        "status": "online", 
        "engine": "Proprietary Node", 
        "aml_model": "NeuralEngine-v2.5",
        "network": "Solana Devnet"
    }

@app.post("/process-escrow", response_model=AuditResponse)
async def process_transaction(request: EscrowRequest):
    """
    ЭНТЕРПРАЙЗ КОНВЕЙЕР ОРАКУЛА: 
    1. Получает хэш -> 2. Верифицирует блокчейн -> 3. OFAC -> 4. Neural Engine -> 5. РЕАЛЬНЫЙ ПЕРЕВОД
    """
    print(f"\n" + "="*50)
    print(f"🚀 [ESCROW VAULT] Средства получены в Сейф от {request.wallet_address[:8]}...")
    print(f"💸 Сумма: {request.amount_sol} SOL | Карта: {request.card_number[:4]}...{request.card_number[-4:]}")
    print(f"⛓️ On-Chain Hash: {request.tx_signature}")
    print("="*50)

    # ШАГ 1: Верификация блокчейна (что юзер реально перевел нам деньги)
    if request.tx_signature:
        is_tx_valid = await solana_service.verify_transaction(request.tx_signature)
        if not is_tx_valid:
            raise HTTPException(status_code=400, detail="Transaction not found on-chain")
    else:
        print("⚠️ [ORACLE] Внимание: Хэш транзакции не передан. Демо-режим.")

    # ШАГ 2: OFAC-контроль
    if ofac_service.is_sanctioned(request.wallet_address):
        print("🛑 [COMPLIANCE] ТРЕВОГА: Кошелек в санкционном списке OFAC!")
        return AuditResponse(
            status="REJECTED",
            decision={
                "internal_thoughts": "Address found in the US Treasury OFAC Specially Designated Nationals list.",
                "status": "REJECTED",
                "reason": "Адрес находится в правительственном черном списке (OFAC Sanctions)."
            },
            tx_hash=request.tx_signature
        )

    # ШАГ 3: Тянем историю
    print("🕸️ [ENTERPRISE RPC] Индексация графа транзакций...")
    wallet_history = await solana_service.get_wallet_history(request.wallet_address)
    
    # ШАГ 4: Собственный Neural Engine
    print("🧠 [NEURAL ENGINE] Запуск глубокого AML-анализа...")
    if request.simulate_dirty:
        print("⚠️ [DEMO MODE] Активирован 'Грязный' режим. Принудительное отклонение.")
        ai_decision = {
            "internal_thoughts": "Demo mode trigger: simulated interaction with sanctioned entities or darknet mixers detected in off-chain heuristics.",
            "status": "REJECTED",
            "reason": "Обнаружена связь с подозрительными источниками (Simulated Dirty Mode)."
        }
    else:
        ai_decision = await ai_service.analyze_transaction(
            wallet_address=request.wallet_address,
            amount=request.amount_sol,
            wallet_history=wallet_history
        )

    status = ai_decision.get("status", "FAILED")
    final_tx_hash = request.tx_signature # По умолчанию оставляем хэш входящей транзакции
    cnft_id = None
    
    # ШАГ 5: РЕАЛЬНОЕ ДВИЖЕНИЕ СРЕДСТВ ИЗ ПИТОН-СЕЙФА
    if status == "APPROVED":
        print(f"✅ [SETTLEMENT] ОДОБРЕНО: Отправляем реальные SOL на счет S1lkPay...")
        # ПИТОН САМ ДЕЛАЕТ ПЕРЕВОД (убедись, что в config.py есть S1LKPAY_WALLET)
        payout_tx = await solana_service.send_transfer(
            to_address=settings.S1LKPAY_WALLET, 
            amount_sol=request.amount_sol
        )
        if payout_tx:
            final_tx_hash = payout_tx
            print(f"💳 УСПЕХ! Деньги ушли в резерв. Хэш: {payout_tx}")
            
            # Имитируем реальный API вызов в банк
            silkpay_tx_id = await silkpay_service.execute_fiat_settlement(request.card_number, request.amount_sol)
            
            # Минтим NFT чек пользователю
            cnft_id = await solana_service.mint_cnft_receipt(request.wallet_address, request.amount_sol)
        else:
            print("⚠️ Ошибка перевода в банк.")
            status = "FAILED"
    
    elif status == "REJECTED":
        print(f"❌ [SETTLEMENT] ОТКЛОНЕНО: Инициируем Refund (возврат) отправителю...")
        # ПИТОН ВОЗВРАЩАЕТ ДЕНЬГИ ОБРАТНО ЮЗЕРУ
        refund_tx = await solana_service.send_transfer(
            to_address=request.wallet_address, 
            amount_sol=request.amount_sol
        )
        if refund_tx:
            final_tx_hash = refund_tx
            print(f"🔙 УСПЕХ! Средства возвращены на кошелек юзера. Хэш: {refund_tx}")
        else:
            print("⚠️ Ошибка возврата средств.")
            status = "FAILED"
    
    # Возвращаем на фронт финальный хэш (чека об успешном переводе или возврате)
    return AuditResponse(
        status=status,
        decision=ai_decision,
        tx_hash=final_tx_hash,
        cnft_id=cnft_id,
        silkpay_tx_id=locals().get('silkpay_tx_id', None)
    )

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)