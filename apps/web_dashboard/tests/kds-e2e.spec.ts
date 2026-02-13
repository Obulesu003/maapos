
import { test, expect } from '@playwright/test';

// KDS E2E Critical Path
// Scenarios:
// 1. Login (Pin Entry)
// 2. View Orders (Rendering)
// 3. Station Filtering
// 4. Bump Item -> Bump Order
// 5. Offline Resilience
// 6. Expo Mode

test.describe('KDS Enterprise Validation', () => {
    
    test.beforeEach(async ({ page }) => {
        // Mock API responses or seed DB here if possible
        // For now, assuming dev environment is running
        await page.goto('http://localhost:3000/kds-display');
    });

    // 1. Security & Auth Flow
    test('should require PIN login and redirect to dashboard', async ({ page }) => {
        // Assert Login Screen is visible
        await expect(page.locator('text=Kitchen Display')).toBeVisible();
        await expect(page.locator('text=Enter PIN')).toBeVisible();

        // Enter PIN (1-2-3-4)
        await page.click('button:has-text("1")');
        await page.click('button:has-text("2")');
        await page.click('button:has-text("3")');
        await page.click('button:has-text("4")');
        await page.click('text=Unlock KDS');

        // Assert Dashboard Load
        await expect(page.locator('text=Kitchen Display')).toBeVisible();
        await expect(page.locator('text=All Stations')).toBeVisible();
    });

    // 2. Functional: Order Lifecycle
    test('should allow bumping items and completing orders', async ({ page }) => {
        // Login first
        await page.click('button:has-text("1")');
        await page.click('button:has-text("2")');
        await page.click('button:has-text("3")');
        await page.click('button:has-text("4")');
        await page.click('text=Unlock KDS');

        // Wait for orders to load (Socket sync)
        const orderCard = page.locator('[data-testid="kds-order-card"]').first();
        await expect(orderCard).toBeVisible({ timeout: 10000 });

        // Bump an item
        const itemRow = orderCard.locator('[data-testid="kds-item-row"]').first();
        await itemRow.click();
        
        // Assert visual change (e.g. strikethrough or color change)
        await expect(itemRow).toHaveClass(/bg-emerald-900/);

        // Bump entire order (Header click or Done button)
        const doneButton = orderCard.locator('button:has-text("Done")');
        await doneButton.click();

        // Assert Order disappears
        await expect(orderCard).not.toBeVisible();
    });

    // 3. Feature: Expo Mode
    test('should render Expo Mode correcty', async ({ page }) => {
         await page.goto('http://localhost:3000/kds-display?mode=expo');
         
         // Login
         await page.click('button:has-text("1")');
         await page.click('button:has-text("2")');
         await page.click('button:has-text("3")');
         await page.click('button:has-text("4")');
         await page.click('text=Unlock KDS');

         // Assert Expo Columns
         await expect(page.locator('text=Ready to Serve')).toBeVisible();
         await expect(page.locator('text=Cooking')).toBeVisible();
    });

    // 4. Resilience: Offline Mode (Simulated)
    test('should queue actions when offline', async ({ page }) => {
        // Login
        await page.click('button:has-text("1")');
        await page.click('button:has-text("2")');
        await page.click('button:has-text("3")');
        await page.click('button:has-text("4")');
        await page.click('text=Unlock KDS');

        // Simulate Offline
        await page.context().setOffline(true);
        await expect(page.locator('[title="Disconnected"]')).toBeVisible();

        // Perform Action (Bump)
        await page.locator('[data-testid="kds-item-row"]').first().click();

        // Assert Optimistic Update (UI changed even though offline)
        await expect(page.locator('[data-testid="kds-item-row"]').first()).toHaveClass(/bg-emerald-900/);

        // Reconnect
        await page.context().setOffline(false);
        await expect(page.locator('[title="Connected"]')).toBeVisible();
        
        // Detailed assertion requires checking DB or Network logs for sync request
    });
});
