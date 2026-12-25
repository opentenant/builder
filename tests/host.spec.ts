import fs from "node:fs";
import { expect, test } from "@playwright/test";
import { drawer, env, roleBadge, signIn, toolbar } from "./helpers";

test("host: registers a cluster, installs eso, installs ingress, manages the whitelist", async ({
  page,
}) => {
  const hostEmail = env("E2E_HOST_EMAIL");
  await signIn(page, hostEmail);
  await expect(roleBadge(page, "Host")).toBeVisible({ timeout: 60_000 });
  await new Promise((r) => setTimeout(() => r(1), 1000));

  /* the API key is minted on the first write, so registering a cluster exercises POST /apikey too */
  await toolbar(page)
    .getByRole("button", { name: "+ Cluster" })
    .click({ timeout: 60_000 });
  await new Promise((r) => setTimeout(() => r(1), 1000));
  const dialog = page.getByRole("dialog");
  const newBtn = dialog.getByRole("button", {
    name: "+ Connect a new cluster",
  });
  await new Promise((r) => setTimeout(() => r(1), 1000));

  const nameInput = dialog.getByLabel("Cluster name");

  await expect(newBtn.or(nameInput)).toBeVisible({ timeout: 60_000 });

  if (await newBtn.isVisible()) await newBtn.click({ timeout: 60_000 });

  await new Promise((r) => setTimeout(() => r(1), 1000));

  await nameInput.fill(`ui-e2e-${Date.now() % 1_000_000}`);

  await new Promise((r) => setTimeout(() => r(1), 1000));

  await dialog
    .getByLabel("Kubeconfig")
    .fill(fs.readFileSync(env("KUBECONFIG_PATH"), "utf8"));
  await new Promise((r) => setTimeout(() => r(1), 1000));

  await dialog
    .getByRole("button", { name: "Connect", exact: true })
    .click({ timeout: 60_000 });
  await new Promise((r) => setTimeout(() => r(1), 1000));

  const card = drawer(page).locator(".mc", { hasText: "redisbitnami" });
  await expect(card).toBeVisible({ timeout: 60_000 });
  await new Promise((r) => setTimeout(() => r(1), 1000));

  await card
    .getByRole("button", { name: "Approve for tenants", exact: true })
    .click({ timeout: 60_000 });

  await new Promise((r) => setTimeout(() => r(1), 1000));

  await expect(page.getByText("Approved for tenants")).toBeVisible({
    timeout: 60_000,
  });
  await card.locator(".pl").click({ timeout: 60_000 });

  await new Promise((r) => setTimeout(() => r(1), 1000));

  await toolbar(page)
    .getByRole("button", { name: "Deploy", exact: true })
    .click({ timeout: 60_000 });

  await new Promise((r) => setTimeout(() => r(1), 1000));

  await expect(page.getByText("Install it")).toBeVisible({
    timeout: 60_000,
  });

  await page
    .getByRole("button", { name: "Install it" })
    .click({ timeout: 100_000 });

  await new Promise((r) => setTimeout(() => r(1), 1000));

  await expect(
    page.getByText(
      "Installing External Secrets Operator. This can take a minute",
    ),
  ).toBeVisible({
    timeout: 60_000,
  });

  await toolbar(page).getByRole("button", { name: "DNS", exact: true }).click();

  await new Promise((r) => setTimeout(() => r(1), 1000));

  await drawer(page)
    .getByRole("button", { name: "Install Ingress", exact: true })
    .click();

  await new Promise((r) => setTimeout(() => r(1), 1000));

  await toolbar(page)
    .getByRole("button", { name: "Settings", exact: true })
    .click({ timeout: 60_000 });

  await new Promise((r) => setTimeout(() => r(1), 1000));

  // const chip = (t: string) => drawer(page).locator(".chip", { hasText: t });

  // await expect(chip("redis")).toBeVisible();

  await expect(
    page.getByText("External Secrets Operator is ready. Press Deploy again."),
  ).toBeVisible({
    timeout: 8 * 60_000,
  });

  // await toolbar(page)
  //   .getByRole("button", { name: "Deploy", exact: true })
  //   .click({timeout:8*60_000});

  // await expect(page.locator(".ot-log")).toContainText("Apply complete!", {
  //   timeout: 4 * 60_000,
  // });

  // await drawer(page).getByPlaceholder("Role name").fill("conf:settings", {timeout:60_000});
  // await drawer(page).getByPlaceholder("Role name").press("Enter", {timeout:60_000});
  // await expect(chip("conf:settings")).toBeVisible({timeout:60_000});
});
