import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import 'customization_dialog.dart';
import 'item_notes_dialog.dart';
import 'split_bill_dialog.dart';
import 'apply_discount_dialog.dart';
import '../auth/manager_override_dialog.dart';
import '../../core/models/product.dart';
import '../../core/providers/menu_provider.dart';
import '../../core/providers/sync_provider.dart';
import '../../core/providers/auth_provider.dart';
import '../../core/models/permission.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/maa_button.dart';
import '../../core/widgets/cart_item_card.dart';

import '../../core/models/customer_model.dart';
import 'customer_search_dialog.dart';

import 'redeem_points_dialog.dart';

import '../../core/utils/price_calculator.dart';

// --- Cart Provider ---
class CartItem {
  final Product product;
  int quantity;
  String? notes;
  
  CartItem(this.product, {this.quantity = 1, this.notes});

  double get unitPrice {
    if (product.enableNightSurge) {
      return PriceCalculator.calculatePrice(
        basePrice: product.basePrice > 0 ? product.basePrice : product.price,
        enableNightSurge: product.enableNightSurge,
        conversionFactor: product.conversionFactor,
      );
    }
    return product.price;
  }
  
  double get total => unitPrice * quantity;
}

final cartProvider = StateProvider<List<CartItem>>((ref) => []);
final customerProvider = StateProvider<CustomerModel?>((ref) => null);
final discountProvider = StateProvider<double>((ref) => 0.0);

class BillingScreen extends ConsumerWidget {
  const BillingScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final syncState = ref.watch(syncProvider);
    
    // Welcome Flow Listener
    ref.listen<CustomerModel?>(customerProvider, (previous, next) {
      if (previous == null && next != null) {
        // Customer just logged in/selected
        // In a real app, we would check 'lastVisit' from the DB model here.
        // For now, we simulate it or use the model data if available.
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Row(
              children: [
                const Icon(Icons.verified_user, color: Colors.white),
                const SizedBox(width: 12),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text('Welcome back, ${next.name}!', style: const TextStyle(fontWeight: FontWeight.bold)),
                    const Text('You have 150 points to redeem.', style: TextStyle(fontSize: 12)),
                  ],
                ),
              ],
            ),
            backgroundColor: Colors.indigo,
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
            margin: const EdgeInsets.all(16),
            duration: const Duration(seconds: 4),
          ),
        );
      }
    });

    return Scaffold(
      backgroundColor: AppTheme.kBackground,
      body: SafeArea(
        child: Column(
          children: [
            // Status Bar
            _buildStatusBar(syncState),

            // Split Layout
            Expanded(
              child: Row(
                children: [
                  // LEFT: Cart (35%)
                  Expanded(flex: 4, child: const CartPanel()),
                  
                  // DIVIDER
                  const VerticalDivider(width: 1, color: Colors.white10),
                  
                  // RIGHT: Menu (65%)
                  Expanded(flex: 7, child: const MenuGrid()),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatusBar(SyncState syncState) {
    // simplified status bar with theme colors
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      color: syncState.isOnline ? AppTheme.kSuccess.withOpacity(0.1) : AppTheme.kWarning.withOpacity(0.1),
      child: Row(
        children: [
          Icon(
            syncState.isOnline ? Icons.cloud_done : Icons.cloud_off,
            color: syncState.isOnline ? AppTheme.kSuccess : AppTheme.kWarning,
            size: 16,
          ),
          const SizedBox(width: 8),
          Text(
            syncState.isOnline ? 'Online' : 'Offline Mode',
            style: GoogleFonts.inter(
              fontSize: 12, 
              fontWeight: FontWeight.w600,
              color: syncState.isOnline ? AppTheme.kSuccess : AppTheme.kWarning,
            ),
          ),
        ],
      ),
    );
  }
}

import '../../core/services/print_service.dart';
import '../../core/models/settings.dart';

class CartPanel extends ConsumerWidget {
  const CartPanel({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final cart = ref.watch(cartProvider);
    final customer = ref.watch(customerProvider);
    final subtotal = cart.fold(0.0, (sum, item) => sum + item.total);
    final loyaltyDiscount = ref.watch(discountProvider);
    final total = subtotal - loyaltyDiscount;
    final settings = ref.watch(settingsProvider);

    // Generate a temporary Order ID for draft
    final orderId = 'ORD-${DateTime.now().millisecondsSinceEpoch.toString().substring(7)}';

    return Container(
      color: AppTheme.kSurface,
      child: Column(
        children: [
          // Header (Customer & Order Info)
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              border: Border(bottom: BorderSide(color: Colors.white10)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Top Row: Order ID & Options
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('Order #$orderId', style: GoogleFonts.outfit(color: Colors.white, fontSize: 20, fontWeight: FontWeight.bold)),
                    Row(
                      children: [
                         IconButton(
                          icon: const Icon(Icons.share, color: Colors.white70),
                          tooltip: 'Share Receipt',
                          onPressed: cart.isEmpty ? null : () {
                            _printOrShare(context, ref, cart, subtotal, loyaltyDiscount, total, orderId, settings, share: true);
                          },
                        ),
                        IconButton(
                            icon: const Icon(Icons.more_vert, color: Colors.white70),
                            onPressed: () {},
                        ),
                      ],
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                
                // Customer Selector
                customer == null 
                  ? MaaButton(
                      text: 'Add Customer',
                      icon: Icons.person_add_alt_1,
                      isSecondary: true,
                      onPressed: () async {
                        final selected = await showDialog<CustomerModel>(
                          context: context,
                          builder: (_) => const CustomerSearchDialog(),
                        );
                        if (selected != null) {
                          ref.read(customerProvider.notifier).state = selected;
                        }
                      },
                    )
                  : Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: AppTheme.kSurfaceHighlight,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AppTheme.kPrimary.withOpacity(0.3)),
                      ),
                      child: Row(
                        children: [
                           CircleAvatar(
                             radius: 18,
                             backgroundColor: AppTheme.kPrimary,
                             child: Text(customer.name[0], style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                           ),
                           const SizedBox(width: 12),
                           Expanded(
                             child: Column(
                               crossAxisAlignment: CrossAxisAlignment.start,
                               children: [
                                 Text(customer.name, style: TextStyle(color: Colors.white, fontWeight: FontWeight.w600)),
                                 Text('${customer.points} Points Available', style: TextStyle(color: AppTheme.kSuccess, fontSize: 12)),
                               ],
                             ),
                           ),
                           IconButton(
                             icon: Icon(Icons.close, color: Colors.white54, size: 18),
                             onPressed: () => ref.read(customerProvider.notifier).state = null,
                           )
                        ],
                      ),
                    ),
              ],
            ),
          ),

          // Cart List
          Expanded(
            child: cart.isEmpty
                ? Center(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.shopping_cart_outlined, size: 48, color: Colors.white10),
                        SizedBox(height: 8),
                        Text('Cart is Empty', style: TextStyle(color: Colors.white38)),
                      ],
                    ),
                  )
                : ListView.builder(
                    padding: const EdgeInsets.all(12),
                    itemCount: cart.length,
                    itemBuilder: (_, i) => CartItemCard(item: cart[i], onTap: () {}),
                  ),
          ),

          // Footer Actions
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppTheme.kSurfaceHighlight.withOpacity(0.3),
              border: const Border(top: BorderSide(color: Colors.white10)),
            ),
            child: Column(
              children: [
                if (loyaltyDiscount > 0) ...[
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Subtotal', style: TextStyle(color: Colors.white54)),
                      Text('₹${subtotal.toStringAsFixed(0)}', style: const TextStyle(color: Colors.white70)),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Loyalty Discount', style: TextStyle(color: Colors.amber)),
                      Text('-₹${loyaltyDiscount.toStringAsFixed(0)}', style: const TextStyle(color: Colors.amber)),
                    ],
                  ),
                  const Divider(color: Colors.white10),
                ],
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text('Total', style: TextStyle(color: Colors.white54, fontSize: 16)),
                    Text('₹${total.toStringAsFixed(0)}', style: GoogleFonts.robotoMono(color: AppTheme.kSuccess, fontSize: 28, fontWeight: FontWeight.bold)),
                  ],
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Expanded(
                      child: MaaButton(
                        text: 'PRINT BILL', 
                        isSecondary: true, 
                        icon: Icons.print,
                        onPressed: cart.isEmpty ? null : () {
                           _printOrShare(context, ref, cart, subtotal, loyaltyDiscount, total, orderId, settings, share: false);
                        },
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: MaaButton(
                        text: 'CHARGE', 
                        icon: Icons.payments,
                        onPressed: () {},
                      ),
                    ),
                  ],
                )
              ],
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _printOrShare(
    BuildContext context, 
    WidgetRef ref, 
    List<CartItem> cart, 
    double subtotal, 
    double discount, 
    double total,
    String orderId,
    AppSettings settings,
    {required bool share}
  ) async {
    final customer = ref.read(customerProvider);
    final printItems = cart.map((c) => PrintItem(
      name: c.product.name,
      quantity: c.quantity,
      price: c.unitPrice,
      modifiers: c.notes != null ? [c.notes!] : null,
    )).toList();

    try {
      if (share) {
        await PrintService.shareReceipt(
          orderNumber: orderId,
          tableName: 'Walk-in', // Default for POS
          waiterName: 'Server', // Default
          items: printItems,
          subtotal: subtotal,
          discount: discount,
          tax: 0, // Calculate tax if needed
          total: total,
          customerName: customer?.name,
          loyaltyPoints: 0, // Calc points if needed
          settings: settings,
          paymentMethod: 'Cash', // Default pending actual payment
        );
      } else {
        await PrintService.printReceipt(
          orderNumber: orderId,
          tableName: 'Walk-in',
          waiterName: 'Server',
          items: printItems,
          subtotal: subtotal,
          discount: discount,
          tax: 0,
          total: total,
          customerName: customer?.name,
          loyaltyPoints: 0,
          settings: settings,
          paymentMethod: 'Cash',
        );
      }
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Error: $e'), backgroundColor: Colors.red),
      );
    }
  }
}

class MenuGrid extends ConsumerWidget {
  const MenuGrid({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final products = ref.watch(menuProvider);

    return ColoredBox(
      color: AppTheme.kBackground,
      child: Column(
        children: [
          // Categories
          SizedBox(
            height: 60,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              children: [
                _CategoryPill('All Items', isActive: true),
                _CategoryPill('Burgers'),
                _CategoryPill('Pizza'),
              ],
            ),
          ),
          
          // Grid
          Expanded(
            child: GridView.builder(
              padding: const EdgeInsets.all(16),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 3,
                childAspectRatio: 0.85, // Taller cards for images
                mainAxisSpacing: 16,
                crossAxisSpacing: 16,
              ),
              itemCount: products.length,
              itemBuilder: (context, index) {
                final prod = products[index];
                return _ProductCard(
                  product: prod,
                  onTap: () async {
                     final result = await ItemNotesDialog.show(context, prod);
                     if (result != null) {
                       final qty = result['quantity'] as int? ?? 1;
                       final notes = result['notes'] as String?;
                       final currentCart = ref.read(cartProvider);
                       ref.read(cartProvider.notifier).state = [
                         ...currentCart,
                         CartItem(prod, quantity: qty, notes: notes),
                       ];
                     }
                  },
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _CategoryPill extends StatelessWidget {
  final String label;
  final bool isActive;
  const _CategoryPill(this.label, {this.isActive = false});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(right: 12),
      child: Material(
        color: isActive ? AppTheme.kPrimary : Colors.transparent,
        shape: StadiumBorder(side: BorderSide(color: isActive ? Colors.transparent : Colors.white24)),
        child: InkWell(
          borderRadius: BorderRadius.circular(100),
          onTap: () {},
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
            child: Text(label, style: TextStyle(color: isActive ? Colors.white : Colors.white70)),
          ),
        ),
      ),
    );
  }
}

class _ProductCard extends StatelessWidget {
  final Product product;
  final VoidCallback onTap;
  const _ProductCard({required this.product, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: AppTheme.kSurface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Colors.white10),
      ),
      clipBehavior: Clip.antiAlias,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(
                flex: 3,
                child: Container(
                  color: AppTheme.kSurfaceHighlight,
                  child: Center(
                    child: Text(
                      product.name.substring(0, 1), 
                      style: const TextStyle(fontSize: 32)
                    ),
                  ),
                ),
              ),
              Expanded(
                flex: 2,
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        product.name, 
                        maxLines: 1, 
                        overflow: TextOverflow.ellipsis,
                        style: GoogleFonts.inter(fontWeight: FontWeight.w600, color: Colors.white)
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '₹${product.price.toStringAsFixed(0)}', 
                        style: const TextStyle(color: Colors.white54)
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
