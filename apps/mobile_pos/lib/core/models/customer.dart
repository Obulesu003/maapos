class Customer {
  final String id;
  final String phone;
  final String name;
  final double totalSpend;
  final int loyaltyPoints;
  final DateTime? lastVisit;

  Customer({
    required this.id,
    required this.phone,
    required this.name,
    this.totalSpend = 0,
    this.loyaltyPoints = 0,
    this.lastVisit,
  });

  factory Customer.fromJson(Map<String, dynamic> json) {
    return Customer(
      id: json['id'] as String,
      phone: json['phone'] as String,
      name: json['name'] as String? ?? 'Guest',
      totalSpend: double.tryParse(json['totalSpend'].toString()) ?? 0.0,
      loyaltyPoints: json['loyaltyPoints'] as int? ?? 0,
      lastVisit: json['lastVisit'] != null 
          ? DateTime.tryParse(json['lastVisit'] as String) 
          : null,
    );
  }

  Customer copyWith({
    String? name,
    double? totalSpend,
    int? loyaltyPoints,
    DateTime? lastVisit,
  }) {
    return Customer(
      id: id,
      phone: phone,
      name: name ?? this.name,
      totalSpend: totalSpend ?? this.totalSpend,
      loyaltyPoints: loyaltyPoints ?? this.loyaltyPoints,
      lastVisit: lastVisit ?? this.lastVisit,
    );
  }
  String get tier {
    if (totalSpend >= 10000) return 'Gold';
    if (totalSpend >= 5000) return 'Silver';
    return 'Bronze';
  }
}
