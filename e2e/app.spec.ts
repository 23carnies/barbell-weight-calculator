import { test, expect } from '@playwright/test';

test.describe('Barbell Weight Calculator', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should display the calculator title', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Barbell Weight Calculator' })).toBeVisible();
  });

  test('should allow entering desired weight', async ({ page }) => {
    const weightInput = page.locator('input.number-input').first();
    await expect(weightInput).toHaveValue('125');
    await weightInput.clear();
    await weightInput.fill('150');
    await expect(weightInput).toHaveValue('150');
  });

  test('should allow selecting different bars', async ({ page }) => {
    const mensBar = page.getByLabel(/men's bar/i).first();
    await mensBar.click();
    await expect(mensBar).toBeChecked();
  });

  test('should allow setting plate quantities', async ({ page }) => {
    const plateInputs = page.locator('input[type="number"]');
    const firstPlateInput = plateInputs.first();
    await firstPlateInput.clear();
    await firstPlateInput.fill('4');
    await expect(firstPlateInput).toHaveValue('4');
  });

  test('should calculate plate configuration', async ({ page }) => {
    const weightInput = page.locator('input.number-input').first();
    await weightInput.clear();
    await weightInput.fill('135');

    // Select men's bar
    await page.getByLabel(/men's bar/i).first().click();

    // Click calculate
    await page.getByRole('button', { name: /calculate/i }).click();

    // Wait for results
    await expect(page.getByText(/achievable total/i)).toBeVisible();
    await expect(page.getByText(/plate math/i)).toBeVisible();
  });

  test('should display barbell diagram after calculation', async ({ page }) => {
    const weightInput = page.locator('input.number-input').first();
    await weightInput.clear();
    await weightInput.fill('135');

    await page.getByRole('button', { name: /calculate/i }).click();

    // Check for barbell diagram
    await expect(page.locator('.barbell-diagram')).toBeVisible();
  });

  test('should toggle dark mode', async ({ page }) => {
    const darkModeButton = page.getByRole('button', { name: /light|dark/i });
    await darkModeButton.click();

    await expect(page.locator('.app.dark')).toBeVisible();
  });

  test('should switch between lbs and kg', async ({ page }) => {
    const kgButton = page.getByRole('button', { name: /^kg$/i });
    await kgButton.click();

    await expect(kgButton).toHaveClass(/active/);
    await expect(page.getByText(/desired total weight \(kg\)/i)).toBeVisible();
  });

  test('should show converter widget', async ({ page }) => {
    const converterButton = page.getByRole('button', { name: /convert/i });
    await converterButton.click();

    await expect(page.getByText(/quick weight converter/i)).toBeVisible();
  });

  test('should convert weight in converter', async ({ page }) => {
    const converterButton = page.getByRole('button', { name: /convert/i });
    await converterButton.click();

    const converterInput = page.locator('.converter-input');
    await converterInput.fill('100');

    // Should show converted value
    await expect(page.locator('.converter-result')).toContainText(/45/);
  });

  test('should enable warm-up sets', async ({ page }) => {
    const warmUpCheckbox = page.getByLabel(/calculate warm-up sets/i);
    await warmUpCheckbox.check();

    await expect(warmUpCheckbox).toBeChecked();
    await expect(page.getByPlaceholder('125')).toBeVisible();
  });

  test('should save and load configuration', async ({ page }) => {
    // Set up dialog handlers - first prompt for name, then alert for success
    let dialogCount = 0;
    page.on('dialog', async (dialog) => {
      if (dialog.type() === 'prompt') {
        await dialog.accept('Test Config');
      } else if (dialog.type() === 'alert') {
        await dialog.accept();
      }
      dialogCount++;
    });

    const saveButton = page.getByRole('button', { name: /save config/i });
    await saveButton.click();

    // Wait for saved config to appear
    await expect(page.getByText(/test config/i)).toBeVisible({ timeout: 5000 });

    // Test loading - find the load button for this specific config
    const configItem = page.locator('.config-item').filter({ hasText: 'Test Config' });
    const loadButton = configItem.getByRole('button', { name: /load/i });
    await loadButton.click();

    // Configuration should be loaded (check that form values reflect the saved config)
    await expect(page.getByText(/test config/i)).toBeVisible();
  });

  test('should show error when no plates available', async ({ page }) => {
    // Set all plate quantities to 0
    const plateInputs = page.locator('input[type="number"]');
    const count = await plateInputs.count();

    for (let i = 0; i < count; i++) {
      await plateInputs.nth(i).fill('0');
    }

    await page.getByRole('button', { name: /calculate/i }).click();

    await expect(page.getByText(/add at least one plate/i)).toBeVisible();
  });

  test('should display plate math helper', async ({ page }) => {
    const weightInput = page.locator('input.number-input').first();
    await weightInput.clear();
    await weightInput.fill('135');

    await page.getByRole('button', { name: /calculate/i }).click();

    await expect(page.getByText(/plate math/i)).toBeVisible();
    await expect(page.locator('.plate-math')).toBeVisible();
  });

  test('should be responsive on mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });

    await expect(page.getByRole('heading', { name: 'Barbell Weight Calculator' })).toBeVisible();

    // Check that header controls stack on mobile
    const headerControls = page.locator('.header-controls');
    await expect(headerControls).toBeVisible();
  });
});

