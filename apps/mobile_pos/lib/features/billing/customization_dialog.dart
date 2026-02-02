import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

// --- Mock Models for Modifiers ---
class Modifier {
  final String id;
  final String name;
  final double price;
  bool isSelected;

  Modifier(this.id, this.name, this.price, {this.isSelected = false});
}

class ModifierGroup {
  final String id;
  final String name;
  final int minSelection;
  final int maxSelection;
  final List<Modifier> options;

  ModifierGroup(this.id, this.name, this.minSelection, this.maxSelection, this.options);
}

class CustomizationDialog extends StatefulWidget {
  final String productName;
  final double basePrice;
  final Function(List<Modifier>) onConfirm;

  const CustomizationDialog({
    super.key, 
    required this.productName, 
    required this.basePrice, 
    required this.onConfirm
  });

  @override
  State<CustomizationDialog> createState() => _CustomizationDialogState();
}

class _CustomizationDialogState extends State<CustomizationDialog> {
  // Mock Data: In real app, fetch from DB based on Product ID
  late List<ModifierGroup> groups;
  double get totalPrice {
    double total = widget.basePrice;
    for (var g in groups) {
      for (var m in g.options) {
        if (m.isSelected) total += m.price;
      }
    }
    return total;
  }

  @override
  void initState() {
    super.initState();
    groups = [
      ModifierGroup('g1', 'Choose Crust', 1, 1, [
        Modifier('m1', 'Wheat Thin Crust', 0),
        Modifier('m2', 'Cheese Burst', 50),
        Modifier('m3', 'Pan Pizza', 20),
      ]),
      ModifierGroup('g2', 'Add Toppings (Max 3)', 0, 3, [
        Modifier('m4', 'Extra Cheese', 30),
        Modifier('m5', 'Mushrooms', 20),
        Modifier('m6', 'Olives', 20),
        Modifier('m7', 'Jalapenos', 20),
      ]),
      ModifierGroup('g3', 'Dips', 0, 5, [
        Modifier('m8', 'Cheesy Dip', 25),
        Modifier('m9', 'Spicy Dip', 25),
      ])
    ];
  }

  void _toggleModifier(ModifierGroup group, Modifier option) {
    setState(() {
      if (group.maxSelection == 1) {
        // Radio Logic
        for (var m in group.options) m.isSelected = false;
        option.isSelected = true;
      } else {
        // Checkbox Logic
        if (!option.isSelected) {
          // Check Max Limit
          int selectedCount = group.options.where((m) => m.isSelected).length;
          if (selectedCount < group.maxSelection) {
            option.isSelected = true;
          } else {
             // Show toast or shake?
          }
        } else {
          option.isSelected = false;
        }
      }
    });
  }

  bool _isValid() {
    for (var g in groups) {
      int selected = g.options.where((m) => m.isSelected).length;
      if (selected < g.minSelection) return false;
    }
    return true;
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      height: MediaQuery.of(context).size.height * 0.85,
      decoration: const BoxDecoration(
        color: Color(0xFF1E293B), // Slate 800
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      child: Column(
        children: [
          // Header
          Padding(
            padding: const EdgeInsets.all(20),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Customize', style: GoogleFonts.inter(color: Colors.white54)),
                    Text(widget.productName, style: GoogleFonts.outfit(color: Colors.white, fontSize: 24, fontWeight: FontWeight.bold)),
                  ],
                ),
                IconButton(
                  onPressed: () => Navigator.pop(context), 
                  icon: const Icon(Icons.close, color: Colors.white)
                )
              ],
            ),
          ),
          const Divider(color: Colors.white10),

          // List
          Expanded(
            child: ListView.builder(
              padding: const EdgeInsets.all(20),
              itemCount: groups.length,
              itemBuilder: (context, index) {
                final group = groups[index];
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text(group.name, style: GoogleFonts.inter(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w600)),
                        if (group.minSelection > 0)
                          Padding(
                            padding: const EdgeInsets.only(left: 8.0),
                            child: Text('REQUIRED', style: TextStyle(color: Colors.amber, fontSize: 10, fontWeight: FontWeight.bold)),
                          )
                      ],
                    ),
                    const SizedBox(height: 12),
                    ...group.options.map((opt) {
                      final isSelected = opt.isSelected;
                      return InkWell(
                        onTap: () => _toggleModifier(group, opt),
                        child: Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                          decoration: BoxDecoration(
                            border: Border.all(color: isSelected ? const Color(0xFF6366F1) : Colors.white10),
                            borderRadius: BorderRadius.circular(8),
                            color: isSelected ? const Color(0xFF6366F1).withOpacity(0.1) : Colors.transparent,
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Row(
                                children: [
                                  Icon(
                                    group.maxSelection == 1 
                                      ? (isSelected ? Icons.radio_button_checked : Icons.radio_button_unchecked)
                                      : (isSelected ? Icons.check_box : Icons.check_box_outline_blank),
                                    color: isSelected ? const Color(0xFF6366F1) : Colors.white54,
                                    size: 20
                                  ),
                                  const SizedBox(width: 12),
                                  Text(opt.name, style: TextStyle(color: Colors.white)),
                                ],
                              ),
                              if (opt.price > 0)
                                Text('+₹${opt.price}', style: const TextStyle(color: Colors.white54)),
                            ],
                          ),
                        ),
                      );
                    }).toList(),
                    const SizedBox(height: 24),
                  ],
                );
              },
            ),
          ),

          // Footer
          Container(
            padding: const EdgeInsets.all(20),
            decoration: const BoxDecoration(
              color: Color(0xFF0F172A),
              border: Border(top: BorderSide(color: Colors.white10)),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Total', style: TextStyle(color: Colors.white54)),
                    Text('₹${totalPrice.toStringAsFixed(0)}', style: GoogleFonts.outfit(color: Colors.white, fontSize: 24, fontWeight: FontWeight.bold)),
                  ],
                ),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: _isValid() ? const Color(0xFF6366F1) : Colors.grey,
                    padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 16),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                  ),
                  onPressed: _isValid() ? () {
                    // Collect selected modifiers
                    final selected = <Modifier>[];
                    for(var g in groups) selected.addAll(g.options.where((m) => m.isSelected));
                    widget.onConfirm(selected);
                    Navigator.pop(context);
                  } : null,
                  child: const Text('ADD ITEM', style: TextStyle(fontWeight: FontWeight.bold, color: Colors.white)),
                )
              ],
            ),
          ),
        ],
      ),
    );
  }
}
