import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Settings for the user/outlet session.
class AppSettings {
  final int sessionTimeoutMinutes;
  final bool requirePinForVoid;
  final bool requirePinForDiscount;
  final bool autoAcceptAggregatorOrders;
  final bool printKOTAutomatically;
  final bool emailDailyReport;
  final String? businessName;
  final String? address;
  final String? gstNumber;
  final String? cin;
  final String? tagline;
  final String? logoPath;

  AppSettings({
    this.sessionTimeoutMinutes = 30,
    this.requirePinForVoid = true,
    this.requirePinForDiscount = true,
    this.autoAcceptAggregatorOrders = false,
    this.printKOTAutomatically = true,
    this.emailDailyReport = true,
    this.ownerEmail,
    this.defaultPaymentMethod = 'cash',
    this.loyaltyPointsPerRupee = 0.01,
    this.enableSounds = true,
    this.businessName,
    this.address,
    this.gstNumber,
    this.cin,
    this.tagline,
    this.logoPath,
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
    String? businessName,
    String? address,
    String? gstNumber,
    String? cin,
    String? tagline,
    String? logoPath,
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
      businessName: businessName ?? this.businessName,
      address: address ?? this.address,
      gstNumber: gstNumber ?? this.gstNumber,
      cin: cin ?? this.cin,
      tagline: tagline ?? this.tagline,
      logoPath: logoPath ?? this.logoPath,
    );
  }
}

import 'package:drift/drift.dart' as drift;
import '../database/database.dart';
import '../providers/database_providers.dart';

/// Provider for app settings.
final settingsProvider = StateNotifierProvider<SettingsNotifier, AppSettings>((ref) {
  final db = ref.watch(databaseProvider);
  return SettingsNotifier(db);
});

class SettingsNotifier extends StateNotifier<AppSettings> {
  final AppDatabase db;

  SettingsNotifier(this.db) : super(AppSettings()) {
    _loadSettings();
  }

  Future<void> _loadSettings() async {
    try {
      final settings = await db.getOutletSettings();
      if (settings != null) {
        state = state.copyWith(
          businessName: settings.businessName,
          address: settings.address,
          gstNumber: settings.gstNumber,
          cin: settings.cin,
          tagline: settings.tagline,
          logoPath: settings.logoUrl, // Using logoUrl as logoPath
        );
      }
    } catch (e) {
      print('Failed to load settings: $e');
    }
  }

  // ... existing simple setters ...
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

  Future<void> updateBranding({
    String? businessName,
    String? address,
    String? gstNumber,
    String? cin,
    String? tagline,
    String? logoPath,
  }) async {
    // 1. Update Local State
    state = state.copyWith(
      businessName: businessName,
      address: address,
      gstNumber: gstNumber,
      cin: cin,
      tagline: tagline,
      logoPath: logoPath,
    );

    // 2. Persist to Local DB
    try {
      // Assuming single outlet setting row, using a fixed ID or similar
      const fixedId = 'outlet-settings-1'; 
      // In real scenario, we should get outletId from user session. 
      // For now, we'll store it with a fixed local ID or just use the first row logic in saveOutletSettings.
      
      await db.saveOutletSettings(OutletSettingsCompanion(
        id: drift.Value(fixedId),
        outletId: drift.Value('current-outlet'), // Placeholder until we link auth
        businessName: drift.Value(state.businessName),
        address: drift.Value(state.address),
        gstNumber: drift.Value(state.gstNumber),
        cin: drift.Value(state.cin),
        tagline: drift.Value(state.tagline),
        logoUrl: drift.Value(state.logoPath),
        updatedAt: drift.Value(DateTime.now()),
      ));
      
      // 3. Sync to Backend (Triggered via database hook or SyncService polling)
      // Since we modified the DB, the SyncService (if watching DB) should pick it up.
      // However, our SyncService usually looks for 'pending' items in SyncQueue? 
      // Or we should verify if we need to add to SyncQueue explicitly.
      
      // For this implementation, let's explicitely add to SyncQueue if we want it pushed immediately.
      // But `saveOutletSettings` is just a DB write. 
      // Let's add a sync queue entry here for reliability.
      
      await db.addToSyncQueue(
        entityType: 'outlet_settings',
        entityId: fixedId,
         operation: 'update',
        payload: '{"id": "$fixedId"}', // Payload might actually need the data? 
        // usually sync service reads the data from table based on ID.
      );

    } catch (e) {
      print('Failed to save settings: $e');
    }
  }
}
