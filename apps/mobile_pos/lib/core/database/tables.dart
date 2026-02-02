// GENERATED CODE - Drift Database Schema
// This file defines the SQLite tables for offline-first POS

import 'package:drift/drift.dart';

// ============================================
// TABLE DEFINITIONS
// ============================================

/// Orders table for offline storage.
class Orders extends Table {
  IntColumn get id => integer().autoIncrement()();
  TextColumn get orderId => text().withLength(min: 1, max: 50)();
  TextColumn get tableId => text().nullable()();
  TextColumn get restaurantTableName => text().nullable()(); // Renamed from tableName to avoid conflict
  TextColumn get customerId => text().nullable()();
  RealColumn get subtotal => real()();
  RealColumn get taxAmount => real()();
  RealColumn get discountAmount => real().withDefault(const Constant(0))();
  RealColumn get totalAmount => real()();
  TextColumn get paymentMethod => text().withDefault(const Constant('cash'))();
  TextColumn get status => text().withDefault(const Constant('pending'))();
  DateTimeColumn get createdAt => dateTime().withDefault(currentDateAndTime)();
  DateTimeColumn get updatedAt => dateTime().nullable()();
  TextColumn get syncStatus => text().withDefault(const Constant('pending'))();
  TextColumn get outletId => text()();
  TextColumn get staffId => text()();
}

/// Order items (line items in an order).
class OrderItems extends Table {
  IntColumn get id => integer().autoIncrement()();
  TextColumn get orderId => text()();
  TextColumn get productId => text()();
  TextColumn get productName => text()();
  IntColumn get quantity => integer()();
  RealColumn get unitPrice => real()();
  RealColumn get totalPrice => real()();
  TextColumn get modifiers => text().nullable()(); // JSON array
  TextColumn get notes => text().nullable()();
  TextColumn get kitchenStation => text().withDefault(const Constant('hot'))();
  BoolColumn get isBumped => boolean().withDefault(const Constant(false))();
}

/// Products/Menu items.
class Products extends Table {
  IntColumn get id => integer().autoIncrement()();
  TextColumn get productId => text().unique()();
  TextColumn get name => text()();
  TextColumn get categoryId => text()();
  RealColumn get price => real()();
  BoolColumn get isAvailable => boolean().withDefault(const Constant(true))();
  BoolColumn get isVeg => boolean().withDefault(const Constant(false))();
  TextColumn get kitchenStation => text().withDefault(const Constant('hot'))();
  TextColumn get imageUrl => text().nullable()();
  IntColumn get sortOrder => integer().withDefault(const Constant(0))();
  
  // Inventory & Surge Logic
  BoolColumn get isCompoundItem => boolean().withDefault(const Constant(false))();
  TextColumn get parentProductId => text().nullable()();
  IntColumn get conversionFactor => integer().withDefault(const Constant(1))();
  BoolColumn get enableNightSurge => boolean().withDefault(const Constant(false))();
  RealColumn get basePrice => real().withDefault(const Constant(0))();
}

/// Categories.
class Categories extends Table {
  IntColumn get id => integer().autoIncrement()();
  TextColumn get categoryId => text().unique()();
  TextColumn get name => text()();
  IntColumn get sortOrder => integer().withDefault(const Constant(0))();
  BoolColumn get isActive => boolean().withDefault(const Constant(true))();
}

/// Customers for CRM.
class Customers extends Table {
  IntColumn get id => integer().autoIncrement()();
  TextColumn get customerId => text().unique()();
  TextColumn get name => text()();
  TextColumn get phone => text().unique()();
  TextColumn get email => text().nullable()();
  IntColumn get loyaltyPoints => integer().withDefault(const Constant(0))();
  TextColumn get tier => text().withDefault(const Constant('bronze'))();
  IntColumn get totalVisits => integer().withDefault(const Constant(0))();
  RealColumn get totalSpent => real().withDefault(const Constant(0))();
  DateTimeColumn get lastVisit => dateTime().nullable()();
  DateTimeColumn get createdAt => dateTime().withDefault(currentDateAndTime)();
}

/// Ingredients for inventory.
class Ingredients extends Table {
  IntColumn get id => integer().autoIncrement()();
  TextColumn get ingredientId => text().unique()();
  TextColumn get name => text()();
  TextColumn get category => text()();
  RealColumn get currentStock => real()();
  RealColumn get minStock => real()();
  TextColumn get unit => text()();
  RealColumn get costPerUnit => real().withDefault(const Constant(0))();
  TextColumn get syncStatus => text().withDefault(const Constant('synced'))();
}

/// Recipes (product -> ingredient mapping).
class Recipes extends Table {
  IntColumn get id => integer().autoIncrement()();
  TextColumn get productId => text()();
  TextColumn get ingredientId => text()();
  RealColumn get quantity => real()();
}

/// Staff members.
class Staff extends Table {
  IntColumn get id => integer().autoIncrement()();
  TextColumn get staffId => text().unique()();
  TextColumn get name => text()();
  TextColumn get phone => text()();
  TextColumn get role => text()();
  TextColumn get pin => text()();
  BoolColumn get isActive => boolean().withDefault(const Constant(true))();
  TextColumn get outletId => text()();
}

/// Sync queue for offline operations.
class SyncQueue extends Table {
  IntColumn get id => integer().autoIncrement()();
  TextColumn get entityType => text()(); // order, customer, ingredient
  TextColumn get entityId => text()();
  TextColumn get operation => text()(); // create, update, delete
  TextColumn get payload => text()(); // JSON data
  DateTimeColumn get createdAt => dateTime().withDefault(currentDateAndTime)();
  IntColumn get retryCount => integer().withDefault(const Constant(0))();
  TextColumn get status => text().withDefault(const Constant('pending'))();
  TextColumn get errorMessage => text().nullable()();
}

/// Audit log for tracking all actions.
class AuditLogs extends Table {
  IntColumn get id => integer().autoIncrement()();
  TextColumn get action => text()();
  TextColumn get entityType => text()();
  TextColumn get entityId => text()();
  TextColumn get staffId => text()();
  TextColumn get details => text().nullable()(); // JSON
  DateTimeColumn get createdAt => dateTime().withDefault(currentDateAndTime)();
}

/// Shifts for clock in/out.
class Shifts extends Table {
  IntColumn get id => integer().autoIncrement()();
  TextColumn get shiftId => text().unique()();
  TextColumn get staffId => text()();
  DateTimeColumn get clockIn => dateTime()();
  DateTimeColumn get clockOut => dateTime().nullable()();
  TextColumn get outletId => text()();
  RealColumn get cashBalance => real().nullable()();
  TextColumn get status => text().withDefault(const Constant('active'))();
}
