import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Settings for the user/outlet session.
class AppSettings {
  final int sessionTimeoutMinutes;
  final bool requirePinForVoid;
  final bool requirePinForDiscount;
  final bool autoAcceptAggregatorOrders;
  final bool printKOTAutomatically;
  final bool emailDailyReport;
  final String? ownerEmail;
  final String defaultPaymentMethod;
  final double loyaltyPointsPerRupee;
  final bool enableSounds;

  AppSettings({
    this.sessionTimeoutMinutes = 30,
    this.requirePinForVoid = true,
    this.requirePinForDiscount = true,
    this.autoAcceptAggregatorOrders = false,
    this.printKOTAutomatically = true,
    this.emailDailyReport = true,
    this.ownerEmail,
    this.defaultPaymentMethod = 'cash',
    this.loyaltyPointsPerRupee = 0.01, // 1 point per ₹100
    this.enableSounds = true,
  });

  AppSettings copyWith({
    int? sessionTimeoutMinutes,
    bool? requirePinForVoid,
    bool? requirePinForDiscount,
    bool? autoAcceptAggregatorOrders,
    bool? printKOTAutomatically,
    bool? emailDailyReport,
    String? ownerEmail,
    String? defaultPaymentMethod,
    double? loyaltyPointsPerRupee,
    bool? enableSounds,
  }) {
    return AppSettings(
      sessionTimeoutMinutes: sessionTimeoutMinutes ?? this.sessionTimeoutMinutes,
      requirePinForVoid: requirePinForVoid ?? this.requirePinForVoid,
      requirePinForDiscount: requirePinForDiscount ?? this.requirePinForDiscount,
      autoAcceptAggregatorOrders: autoAcceptAggregatorOrders ?? this.autoAcceptAggregatorOrders,
      printKOTAutomatically: printKOTAutomatically ?? this.printKOTAutomatically,
      emailDailyReport: emailDailyReport ?? this.emailDailyReport,
      ownerEmail: ownerEmail ?? this.ownerEmail,
      defaultPaymentMethod: defaultPaymentMethod ?? this.defaultPaymentMethod,
      loyaltyPointsPerRupee: loyaltyPointsPerRupee ?? this.loyaltyPointsPerRupee,
      enableSounds: enableSounds ?? this.enableSounds,
    );
  }
}

/// Provider for app settings.
final settingsProvider = StateNotifierProvider<SettingsNotifier, AppSettings>((ref) {
  return SettingsNotifier();
});

class SettingsNotifier extends StateNotifier<AppSettings> {
  SettingsNotifier() : super(AppSettings());

  void updateSetting<T>(T Function(AppSettings) update) {
    // Generic update method
  }

  void setSessionTimeout(int minutes) {
    state = state.copyWith(sessionTimeoutMinutes: minutes);
  }

  void setRequirePinForVoid(bool require) {
    state = state.copyWith(requirePinForVoid: require);
  }

  void setAutoAcceptAggregatorOrders(bool accept) {
    state = state.copyWith(autoAcceptAggregatorOrders: accept);
  }

  void setOwnerEmail(String email) {
    state = state.copyWith(ownerEmail: email);
  }

  void toggleSounds() {
    state = state.copyWith(enableSounds: !state.enableSounds);
  }
}
