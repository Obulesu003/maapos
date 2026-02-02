/// Discount model for applying promotions and coupons.
class Discount {
  final String id;
  final String name;
  final DiscountType type;
  final double value; // Percentage (e.g., 10) or fixed amount (e.g., 50)
  final double? minOrderAmount;
  final DateTime? validUntil;
  final bool isActive;

  Discount({
    required this.id,
    required this.name,
    required this.type,
    required this.value,
    this.minOrderAmount,
    this.validUntil,
    this.isActive = true,
  });

  /// Calculate discount amount for a given cart total.
  double calculateDiscount(double cartTotal) {
    if (!isActive) return 0;
    if (minOrderAmount != null && cartTotal < minOrderAmount!) return 0;
    if (validUntil != null && DateTime.now().isAfter(validUntil!)) return 0;

    switch (type) {
      case DiscountType.percentage:
        return cartTotal * (value / 100);
      case DiscountType.fixed:
        return value > cartTotal ? cartTotal : value;
    }
  }

  factory Discount.fromJson(Map<String, dynamic> json) {
    return Discount(
      id: json['id'] as String,
      name: json['name'] as String,
      type: (json['type'] as String?) == 'percentage' 
          ? DiscountType.percentage 
          : DiscountType.fixed,
      value: (json['value'] as num).toDouble(),
      minOrderAmount: (json['minOrderAmount'] as num?)?.toDouble(),
      validUntil: json['validUntil'] != null 
          ? DateTime.tryParse(json['validUntil'] as String) 
          : null,
      isActive: json['isActive'] as bool? ?? true,
    );
  }
}

enum DiscountType {
  percentage, // e.g., 10% off
  fixed, // e.g., ₹50 off
}
