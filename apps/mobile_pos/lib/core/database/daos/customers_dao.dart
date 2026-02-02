import 'package:drift/drift.dart';
import '../database.dart';
import '../tables.dart';

part 'customers_dao.g.dart';

@DriftAccessor(tables: [Customers])
class CustomersDao extends DatabaseAccessor<AppDatabase> with _$CustomersDaoMixin {
  CustomersDao(super.db);

  // SEARCH
  Future<List<Customer>> searchCustomers(String query) {
    return (select(customers)
      ..where((c) => c.name.contains(query) | c.phone.contains(query))
      ..limit(20))
      .get();
  }
  
  // FIND BY PHONE
  Future<Customer?> findByPhone(String phone) {
    return (select(customers)..where((c) => c.phone.equals(phone))).getSingleOrNull();
  }

  // CREATE / UPDATE
  Future<void> saveCustomer(CustomersCompanion customer) async {
    await into(customers).insertOnConflictUpdate(customer);
  }

  // SYNC HELPER: Get dirty records
  // (Assuming sync logic handles lastUpdated comparison upstream)
}
