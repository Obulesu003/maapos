import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/theme/app_theme.dart';
import '../../core/models/customer_model.dart';
import '../../core/widgets/maa_button.dart';
import 'add_customer_dialog.dart';

// Provider for search (to be implemented fully later)
final customerSearchProvider = FutureProvider.family<List<CustomerModel>, String>((ref, query) async {
  if (query.length < 3) return [];
  // TODO: Connect to CustomersDao
  // return ref.read(databaseProvider).customersDao.searchCustomers(query);
  
  // Mock Data
  await Future.delayed(const Duration(milliseconds: 500));
  return [
    CustomerModel(id: '1', name: 'Rohit Sharma', phone: '9876543210', points: 150),
    CustomerModel(id: '2', name: 'Priya Singh', phone: '9988776655', points: 50),
  ].where((c) => c.name.toLowerCase().contains(query.toLowerCase()) || c.phone.contains(query)).toList();
});

class CustomerSearchDialog extends ConsumerStatefulWidget {
  const CustomerSearchDialog({super.key});

  @override
  ConsumerState<CustomerSearchDialog> createState() => _CustomerSearchDialogState();
}

class _CustomerSearchDialogState extends ConsumerState<CustomerSearchDialog> {
  final TextEditingController _searchCtrl = TextEditingController();
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final searchResults = ref.watch(customerSearchProvider(_query));

    return Dialog(
      backgroundColor: AppTheme.kSurface,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: Container(
        width: 500,
        height: 600,
        padding: const EdgeInsets.all(24),
        child: Column(
          children: [
            // Header
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Select Customer',
                  style: GoogleFonts.outfit(
                    color: Colors.white,
                    fontSize: 24,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.close, color: Colors.white54),
                  onPressed: () => Navigator.of(context).pop(),
                ),
              ],
            ),
            const SizedBox(height: 24),

            // Search Bar
            TextField(
              controller: _searchCtrl,
              style: const TextStyle(color: Colors.white),
              decoration: InputDecoration(
                filled: true,
                fillColor: AppTheme.kSurfaceHighlight,
                prefixIcon: const Icon(Icons.search, color: Colors.white54),
                hintText: 'Search by Name or Phone...',
                hintStyle: const TextStyle(color: Colors.white38),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
                suffixIcon: _query.isNotEmpty
                    ? IconButton(
                        icon: const Icon(Icons.clear, color: Colors.white54),
                        onPressed: () {
                          _searchCtrl.clear();
                          setState(() => _query = '');
                        },
                      )
                    : null,
              ),
              onChanged: (val) {
                setState(() => _query = val);
              },
            ),
            const SizedBox(height: 16),

            // Results
            Expanded(
              child: _query.length < 3
                  ? _buildEmptyState()
                  : searchResults.when(
                      data: (customers) => customers.isEmpty
                          ? _buildNoResultsState()
                          : ListView.builder(
                              itemCount: customers.length,
                              itemBuilder: (context, index) {
                                final customer = customers[index];
                                return _CustomerListTile(
                                  customer: customer,
                                  onTap: () => Navigator.of(context).pop(customer),
                                );
                              },
                            ),
                      loading: () => const Center(child: CircularProgressIndicator()),
                      error: (err, stack) => Center(child: Text('Error: $err', style: TextStyle(color: AppTheme.kError))),
                    ),
            ),

            const SizedBox(height: 16),
            const SizedBox(height: 16),

// ... (inside _CustomerSearchDialogState build method)

  MaaButton(
    text: 'Add New Customer',
    icon: Icons.person_add,
    onPressed: () async {
      final newCustomer = await showDialog<CustomerModel>(
        context: context,
        builder: (_) => const AddCustomerDialog(),
      );
      if (newCustomer != null && mounted) {
        Navigator.pop(context, newCustomer); // Return directly to Billing Screen
      }
    },
  ),
          ],
        ),
      ),
    );
  }

  Widget _buildEmptyState() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.person_search, size: 64, color: Colors.white10),
          SizedBox(height: 16),
          Text(
            'Type at least 3 characters',
            style: TextStyle(color: Colors.white38),
          ),
        ],
      ),
    );
  }

  Widget _buildNoResultsState() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.person_off, size: 64, color: Colors.white10),
          SizedBox(height: 16),
          Text(
            'No customers found',
            style: TextStyle(color: Colors.white38),
          ),
        ],
      ),
    );
  }
}

class _CustomerListTile extends StatelessWidget {
  final CustomerModel customer;
  final VoidCallback onTap;

  const _CustomerListTile({required this.customer, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      decoration: BoxDecoration(
        color: AppTheme.kSurfaceHighlight,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Colors.white10),
      ),
      child: ListTile(
        onTap: onTap,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
        leading: CircleAvatar(
          backgroundColor: AppTheme.kPrimary.withOpacity(0.2),
          child: Text(
            customer.name.substring(0, 1).toUpperCase(),
            style: TextStyle(color: AppTheme.kPrimary, fontWeight: FontWeight.bold),
          ),
        ),
        title: Text(customer.name, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
        subtitle: Text(customer.phone, style: const TextStyle(color: Colors.white54)),
        trailing: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          decoration: BoxDecoration(
            color: Colors.amber.withOpacity(0.1),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: Colors.amber.withOpacity(0.3)),
          ),
          child: Text(
            '${customer.points} Pts',
            style: const TextStyle(color: Colors.amber, fontWeight: FontWeight.bold, fontSize: 12),
          ),
        ),
      ),
    );
  }
}
