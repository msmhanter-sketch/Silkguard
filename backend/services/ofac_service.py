class OFACService:
    def __init__(self):
        # На хакатоне хардкодим пару адресов хакеров для демо.
        # В проде сюда парсится ежедневный JSON от Минфина США (US Treasury).
        self.sanctioned_addresses = {
            "TornadoCash11111111111111111111111111111111", # Имитация миксера
            "NorthKoreaHacker9999999999999999999999999"    # Имитация хакера
        }

    def is_sanctioned(self, wallet_address: str) -> bool:
        """Проверяет, есть ли адрес в черном списке"""
        return wallet_address in self.sanctioned_addresses

ofac_service = OFACService()