import fs from "node:fs";
import { expect, test } from "@playwright/test";
import { drawer, env, roleBadge, signIn, toolbar } from "./helpers";

test("host: registers a cluster, sees DNS and ingress status, manages the whitelist", async ({
  page,
}) => {
  const hostEmail = env("E2E_HOST_EMAIL");
  await signIn(page, hostEmail);
  await expect(roleBadge(page, "Host")).toBeVisible();

  /* the API key is minted on the first write, so registering a cluster exercises POST /apikey too */
  await toolbar(page).getByRole("button", { name: "+ Cluster" }).click();
  const dialog = page.getByRole("dialog");
  const newBtn = dialog.getByRole("button", {
    name: "+ Connect a new cluster",
  });
  const nameInput = dialog.getByLabel("Cluster name");
  await expect(newBtn.or(nameInput)).toBeVisible();
  if (await newBtn.isVisible()) await newBtn.click();
  await nameInput.fill(`ui-e2e-${Date.now() % 1_000_000}`);
  await dialog
    .getByLabel("Kubeconfig")
    .fill(fs.readFileSync(env("E2E_KUBECONFIG_PATH"), "utf8"));
  await dialog.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByText(/Cluster connected/)).toBeVisible({
    timeout: 90_000,
  });
  expect(
    await page.evaluate(() => sessionStorage.getItem("ot_api_key")),
  ).toBeTruthy();

  /* DNS and ingress were installed by the platform scripts, the host sees them as ready */
  await toolbar(page).getByRole("button", { name: "DNS", exact: true }).click();
  await expect(drawer(page).getByText(/CoreDNS · ready/)).toBeVisible({
    timeout: 60_000,
  });
  await expect(drawer(page).getByText(/Ingress · ready/)).toBeVisible();

  /* settings: add a chart to the whitelist, check it persisted, remove it again */
  await toolbar(page)
    .getByRole("button", { name: "Settings", exact: true })
    .click();
  const chip = (t: string) => drawer(page).locator(".chip", { hasText: t });
  await expect(chip(hostEmail)).toBeVisible(); /* you cannot remove yourself */
  await expect(chip(hostEmail).getByRole("button")).toHaveCount(0);
  await drawer(page).getByLabel("Add to Chart whitelist").fill("bitnami/redis");
  await drawer(page).getByLabel("Add to Chart whitelist").press("Enter");
  await expect(chip("bitnami/redis")).toBeVisible();
  await expect(drawer(page).getByText("Saved.")).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "Live", exact: true }).click();
  await toolbar(page)
    .getByRole("button", { name: "Settings", exact: true })
    .click();
  await expect(chip("bitnami/redis")).toBeVisible();
  await drawer(page)
    .getByRole("button", { name: "Remove bitnami/redis" })
    .click();
  await expect(chip("bitnami/redis")).toHaveCount(0);
  await expect(
    chip(env("E2E_CHART_OCI")),
  ).toBeVisible(); /* the tenant test needs this one */
});
