class PriceCalculator {
  /// Calculate dynamic price based on rules (Night Surge, etc.)
  static double calculatePrice({
    required double basePrice,
    required bool enableNightSurge,
    int conversionFactor = 1,
  }) {
    final now = DateTime.now();
    final hour = now.hour;
    
    // NIGHT SURGE RULE: 12 AM (0) to 5 AM (5)
    // +2 Rs per Piece
    bool isNightTime = hour >= 0 && hour < 5;
    
    double surgePerPiece = 0.0;
    if (enableNightSurge && isNightTime) {
      surgePerPiece = 2.0;
    }

    // Formula: (BasePiecePrice + Surge) * PackSize
    // If it's a Pack (e.g., 20pcs) -> (Price/Piece + 2) * 20
    // If it's a Piece (1) -> (Price + 2) * 1
    
    // NOTE: 'basePrice' stored in DB for a Pack likely includes the total pack price.
    // However, the rule says "increase price of ONE piece by 2 rs".
    // So for a Pack, we add (2 * PackSize).
    
    double totalSurge = surgePerPiece * conversionFactor;
    return basePrice + totalSurge;
  }
}
