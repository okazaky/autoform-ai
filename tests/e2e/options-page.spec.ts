// E2E tests for Options page
// Tests: extension load → options page open → API key save → profile CRUD → popup settings button

import { test as base, expect, chromium, type BrowserContext, type Page } from '@playwright/test'
import path from 'path'

const EXTENSION_PATH = path.resolve('./dist')
const MASTER_TEST_CREDENTIAL = 'DUMMY_MASTER_CREDENTIAL'

// Custom test fixture with persistent context for Chrome extensions
const test = base.extend<{ context: BrowserContext; extensionId: string }>({
  // eslint-disable-next-line no-empty-pattern
  context: async ({}, fixture) => {
    const context = await chromium.launchPersistentContext('', {
      headless: false,
      args: [
        `--disable-extensions-except=${EXTENSION_PATH}`,
        `--load-extension=${EXTENSION_PATH}`,
        '--no-sandbox',
      ],
    })
    await fixture(context)
    await context.close()
  },
  extensionId: async ({ context }, fixture) => {
    let sw = context.serviceWorkers()[0]
    if (!sw) {
      sw = await context.waitForEvent('serviceworker', { timeout: 10000 })
    }
    const extensionId = sw.url().split('/')[2]
    await fixture(extensionId)
  },
})

async function setupMasterPassword(page: Page): Promise<void> {
  await page.waitForSelector('input[type="password"]', { timeout: 5000 })
  // SetupScreen has two password inputs: password + confirm
  const passwordInputs = page.locator('input[type="password"]')
  await passwordInputs.nth(0).fill(MASTER_TEST_CREDENTIAL)
  await passwordInputs.nth(1).fill(MASTER_TEST_CREDENTIAL)
  // Submit form via button
  await page.click('button[type="submit"]')
  // Wait for state transition
  await page.waitForTimeout(1000)
}

async function unlockExtension(page: Page): Promise<void> {
  await page.waitForSelector('input[type="password"]', { timeout: 5000 })
  await page.fill('input[type="password"]', MASTER_TEST_CREDENTIAL)
  await page.click('button[type="submit"]')
  await page.waitForTimeout(1000)
}

test.describe('Options Page E2E', () => {
  test('extension loads and options page is accessible', async ({ context, extensionId }) => {
    const page = await context.newPage()
    await page.goto(`chrome-extension://${extensionId}/src/options/index.html`)

    await expect(page.locator('h1')).toContainText('AutoForm AI', { timeout: 5000 })
  })

  test('options page shows setup guidance when not configured', async ({ context, extensionId }) => {
    const page = await context.newPage()
    await page.goto(`chrome-extension://${extensionId}/src/options/index.html`)

    await expect(page.locator('text=マスターパスワード')).toBeVisible({ timeout: 5000 })
  })

  test('full flow: setup → options → API key → profile CRUD', async ({ context, extensionId }) => {
    // Step 1: Setup master password via popup
    const popupPage = await context.newPage()
    await popupPage.goto(`chrome-extension://${extensionId}/src/popup/index.html`)
    await setupMasterPassword(popupPage)

    // After setup, should transition to unlocked state with h1 "AutoForm AI"
    await expect(popupPage.locator('h1:has-text("AutoForm AI")')).toBeVisible({ timeout: 5000 })
    // Settings button should be visible
    await expect(popupPage.locator('button:has-text("設定")')).toBeVisible({ timeout: 3000 })

    // Step 2: Open options page
    const optionsPage = await context.newPage()
    await optionsPage.goto(`chrome-extension://${extensionId}/src/options/index.html`)
    await optionsPage.waitForTimeout(500)

    // If locked, unlock
    const passwordInput = optionsPage.locator('input[type="password"]')
    const isLocked = await passwordInput.isVisible().catch(() => false)
    if (isLocked) {
      // Check if it's unlock screen (has single password input + Unlock button)
      const hasUnlock = await optionsPage.locator('button:has-text("Unlock")').isVisible().catch(() => false)
      if (hasUnlock) {
        await unlockExtension(optionsPage)
      }
    }

    // Step 3: Verify API key tab
    await expect(optionsPage.locator('text=Claude APIキー設定')).toBeVisible({ timeout: 5000 })

    // Step 4: Enter and save API key
    await optionsPage.fill('input[type="password"]', 'DUMMY_API_KEY_INPUT')
    await optionsPage.click('button:has-text("保存")')
    await expect(optionsPage.locator('text=保存しました')).toBeVisible({ timeout: 3000 })

    // Step 5: Switch to profiles tab
    await optionsPage.click('button:has-text("プロフィール管理")')
    await optionsPage.waitForTimeout(300)

    // Step 6: Create new profile
    await optionsPage.click('button:has-text("新規作成")')
    await expect(optionsPage.locator('text=プロフィール作成')).toBeVisible({ timeout: 3000 })

    // Fill profile name
    await optionsPage.fill('input[placeholder="例: 個人用、仕事用"]', '個人用')

    // Save profile
    const saveButtons = optionsPage.locator('button:has-text("保存"):not([disabled])')
    await saveButtons.last().click()
    await optionsPage.waitForTimeout(500)

    // Verify profile appears in list
    await expect(optionsPage.locator('text=個人用')).toBeVisible({ timeout: 3000 })
  })

  test('popup has settings button after setup', async ({ context, extensionId }) => {
    // Setup first
    const page = await context.newPage()
    await page.goto(`chrome-extension://${extensionId}/src/popup/index.html`)
    await setupMasterPassword(page)

    // After setup, should see settings button in unlocked state
    await expect(page.locator('button:has-text("設定")')).toBeVisible({ timeout: 5000 })
  })
})
