/**
 * Browser checks with Selenium (headless Chrome) against the running stack:
 *  - no hydration mismatch nor Vue error in the console on any page (server HTML = first client render)
 *  - no horizontal overflow on small portrait and landscape phones
 *  - signing in updates the page at once (no stale session) and the admin sees the simplified password rules
 * Requires: docker compose -f docker-compose.yml -f docker-compose.test.yml up -d --build
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Builder, By, logging, until, type WebDriver } from 'selenium-webdriver'
import chrome from 'selenium-webdriver/chrome.js'
import { ADMIN } from '../support/env'
import { createMember, createUniqueName, database, extractCode, MEMBER_PASSWORD, signInAdmin, waitForMail, type MemberSession } from '../support/fixtures'

const BASE = process.env.E2E_BASE_URL ?? 'http://localhost'
const SMALL_PORTRAIT = { width: 360, height: 740 }
const SMALL_LANDSCAPE = { width: 740, height: 360 }
/** iPhone SE / Safari page zoom 115 % on a 375 px phone: the narrowest layout people really use */
const TINY_PORTRAIT = { width: 320, height: 568 }
const PAGE_TIMEOUT_MS = 15_000
const HYDRATION_PROBLEM = /hydrat|mismatch|\[Vue warn\]|Uncaught/i
/** Chrome's note when the service worker takes control while a page loads (a preload is fetched again): harmless */
const WORKER_TAKEOVER_NOTE = /cross-world service worker resource mismatch/i

async function openBrowser(size: { width: number, height: number }): Promise<WebDriver> {
  const options = new chrome.Options().addArguments('--headless=new', '--no-sandbox', '--disable-dev-shm-usage', `--window-size=${size.width},${size.height}`, '--lang=es-CL')
  const preferences = new logging.Preferences()
  preferences.setLevel(logging.Type.BROWSER, logging.Level.ALL)
  options.setLoggingPrefs(preferences)
  if (process.env.CHROME_BIN) options.setChromeBinaryPath(process.env.CHROME_BIN)
  const builder = new Builder().forBrowser('chrome').setChromeOptions(options)
  // CHROMEDRIVER picks the driver that matches CHROME_BIN (otherwise Selenium finds one by itself)
  if (process.env.CHROMEDRIVER) builder.setChromeService(new chrome.ServiceBuilder(process.env.CHROMEDRIVER))
  return builder.build()
}

/** Opens a page, waits for the app to be interactive and returns the console problems found. */
async function openPage(driver: WebDriver, path: string): Promise<string[]> {
  await driver.get(`${BASE}${path}`)
  await driver.wait(until.elementLocated(By.css('#main')), PAGE_TIMEOUT_MS)
  // The splash screen covers the page until the app is ready, then leaves in about half a second
  await driver.wait(until.elementLocated(By.css('html.ln-ready')), PAGE_TIMEOUT_MS)
  await driver.sleep(800)
  const logs = driver.manage().logs()
  const entries = await logs.get(logging.Type.BROWSER)
  return entries.map(entry => entry.message).filter(message => HYDRATION_PROBLEM.test(message) && !WORKER_TAKEOVER_NOTE.test(message))
}

async function measureOverflow(driver: WebDriver): Promise<number> {
  return driver.executeScript<number>('return document.documentElement.scrollWidth - document.documentElement.clientWidth')
}

async function signInThroughForm(driver: WebDriver, login: string, password: string): Promise<void> {
  await openPage(driver, '/auth')
  await driver.findElement(By.css('input[name="username"]')).sendKeys(login)
  await driver.findElement(By.css('input[autocomplete="current-password"]')).sendKeys(password)
  await driver.findElement(By.css('form button[type="submit"]')).click()
}

const GUEST_PAGES = ['/', '/about', '/auth', '/auth/create', '/auth/forgot']
const MEMBER_PAGES = ['/', '/explore', '/reservations', '/finances', '/settings']
const ADMIN_PAGES = ['/admin', '/admin/users', '/admin/passwords', '/admin/mail', '/admin/settings', '/admin/system']

let member: MemberSession

beforeAll(async () => {
  member = await createMember(await signInAdmin())
})
afterAll(() => database.end())

describe('every page hydrates cleanly and fits small phones', () => {
  for (const size of [TINY_PORTRAIT, SMALL_PORTRAIT, SMALL_LANDSCAPE]) {
    it(`guest pages at ${size.width}×${size.height}`, async () => {
      const driver = await openBrowser(size)
      try {
        for (const path of GUEST_PAGES) {
          expect(await openPage(driver, path)).toEqual([])
          expect(await measureOverflow(driver)).toBeLessThanOrEqual(0)
        }
      }
      finally {
        await driver.quit()
      }
    })

    it(`member pages at ${size.width}×${size.height}`, async () => {
      const driver = await openBrowser(size)
      try {
        await signInThroughForm(driver, member.username, MEMBER_PASSWORD)
        // Off the sign-in page: the first sign-in opens the member's own settings (path template /me/…)
        await driver.wait(async () => !new URL(await driver.getCurrentUrl()).pathname.startsWith('/auth'), PAGE_TIMEOUT_MS)
        for (const path of [...MEMBER_PAGES, `/members/${member.account.publicId}`]) {
          expect(await openPage(driver, path)).toEqual([])
          expect(await measureOverflow(driver)).toBeLessThanOrEqual(0)
        }
      }
      finally {
        await driver.quit()
      }
    })
  }

  it('admin pages, with the simplified rules preview', async () => {
    const driver = await openBrowser({ width: 1280, height: 900 })
    try {
      await signInThroughForm(driver, ADMIN.username, ADMIN.password)
      await driver.wait(until.urlContains('/admin'), PAGE_TIMEOUT_MS)
      for (const path of ADMIN_PAGES) expect(await openPage(driver, path)).toEqual([])
      await openPage(driver, '/admin/passwords')
      const pageText = await driver.findElement(By.css('#main')).getText()
      expect(pageText).toContain('Al menos 2 mayúsculas distintas y separadas')
      expect(pageText).not.toContain('!@#$')
    }
    finally {
      await driver.quit()
    }
  })
})

describe('the sign-up flow', () => {
  it('confirms the e-mail in a dialog, then a complete code moves on by itself to the names (heading focused)', async () => {
    const driver = await openBrowser(SMALL_PORTRAIT)
    const email = `${createUniqueName()}@example.com`
    try {
      await openPage(driver, '/auth/create')
      await driver.findElement(By.css('input[autocomplete="email"]')).sendKeys(email)
      await driver.findElement(By.css('#main form button[type="submit"]')).click()
      const dialog = await driver.wait(until.elementLocated(By.css('dialog[open]')), PAGE_TIMEOUT_MS)
      // The dialog fades in: its text counts once it is visible
      await driver.wait(async () => (await dialog.getText()).includes(email), PAGE_TIMEOUT_MS)
      await dialog.findElement(By.css('.btn-primary')).click()
      const codeField = await driver.wait(until.elementLocated(By.css('input[autocomplete="one-time-code"]')), PAGE_TIMEOUT_MS)
      await codeField.sendKeys(extractCode(await waitForMail(email, 'verify_email')))
      await driver.wait(until.elementLocated(By.css('input[autocomplete="given-name"]')), PAGE_TIMEOUT_MS)
      const focused = await driver.switchTo().activeElement()
      expect(await focused.getTagName()).toBe('h2')
      expect(await measureOverflow(driver)).toBeLessThanOrEqual(0)
    }
    finally {
      await driver.quit()
    }
  })
})
