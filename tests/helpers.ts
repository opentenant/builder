import { expect, type Locator, type Page } from "@playwright/test";

export const env = (k: string): string => {
  const v = process.env[k];
  if (!v)
    throw new Error(`${k} is not set (run these tests through e2e/ui.sh)`);
  return v;
};

/** Open the app, switch to Live mode and sign in through the real Supabase form. */
export async function signIn(page: Page, email: string): Promise<void> {
  await page.goto("/");
  await page.getByRole("button", { name: "Live", exact: true }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(env("E2E_PASSWORD"));
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
}

/** The Host / Tenant badge in the toolbar. The role comes from GET /conf/hosts. */
export const roleBadge = (page: Page, role: "Host" | "Tenant"): Locator =>
  page.locator(".ot-zl", { hasText: new RegExp(`^${role}$`) });

export const toolbar = (page: Page): Locator => page.locator(".ot-top");
export const drawer = (page: Page): Locator =>
  page.getByRole("complementary", { name: "Marketplace menu" });
