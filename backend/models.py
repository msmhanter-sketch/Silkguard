from pydantic import BaseModel
from typing import Optional

class EscrowRequest(BaseModel):
    wallet_address: str
    amount_sol: float
    card_number: str
    tx_signature: Optional[str] = None  # Сделали опциональным! Больше 422 не будет.
    simulate_dirty: bool = False

class AuditResponse(BaseModel):
    status: str
    decision: dict
    tx_hash: Optional[str] = None
    cnft_id: Optional[str] = None
    silkpay_tx_id: Optional[str] = None