import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:mobile_pos/main.dart';

void main() {
  testWidgets('App smoke test', (WidgetTester tester) async {
    // Build our app and trigger a frame.
    // Wrap in ProviderScope because PetpoojaApp expects it (in main.dart it is wrapped, but here we pump the widget directly? 
    // Actually main.dart does runApp(ProviderScope(child: PetpoojaApp())). 
    // So if we pump PetpoojaApp(), we need to wrap it too.
    
    await tester.pumpWidget(const ProviderScope(child: PetpoojaApp()));

    // Verify 'Welcome to Maa' is present on Login Screen
    expect(find.text('Welcome to Maa'), findsOneWidget);
    expect(find.text('LOGIN'), findsOneWidget);
  });
}
