import { expect, test } from "@playwright/test";
import { drawer, env, roleBadge, signIn, toolbar } from "./helpers";

test("tenant: sees only approved charts, deploys one to a shared cluster", async ({
  page,
}) => {
  await signIn(page, env("E2E_TENANT_EMAIL"));
  await expect(roleBadge(page, "Tenant")).toBeVisible({ timeout: 60_000 });

  /* the marketplace opens on exactly the charts the host approved, and nothing host-only is offered */
  const card = drawer(page).locator(".mc", { hasText: "redis" });
  await expect(card).toBeVisible({ timeout: 60_000 });
  await expect(drawer(page).locator(".mc")).toHaveCount(1);
  await expect(
    drawer(page).getByRole("button", { name: "Charts", exact: true }),
  ).toBeVisible({ timeout: 60_000 });
  await expect(drawer(page).getByLabel("Search Helm charts")).toHaveCount(0);
  await expect(
    drawer(page).getByRole("button", { name: "Platform", exact: true }),
  ).toHaveCount(0);
  await expect(
    toolbar(page).getByRole("button", { name: "Settings", exact: true }),
  ).toHaveCount(0);
  await expect(
    toolbar(page).getByRole("button", { name: "+ Cluster" }),
  ).toHaveCount(0);

  /* only clusters the host shared are offered, and there is no register form */
  await toolbar(page)
    .getByRole("button", { name: "Choose cluster" })
    .click({ timeout: 60_000 });

  await new Promise((r) => setTimeout(() => r(1), 1000));

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Clusters shared with you")).toBeVisible({
    timeout: 60_000,
  });
  await dialog.getByRole("button", { name: "Use" }).click({ timeout: 60_000 });

  await new Promise((r) => setTimeout(() => r(1), 1000));

  /* place the chart: this creates the tenant record, wait for it before starting a run */
  const connected = page.waitForResponse(
    (r) =>
      r.url().includes("/platform/connect/") && r.request().method() === "POST",
  );
  await card.locator(".pl").click({ timeout: 60_000 });

  await new Promise((r) => setTimeout(() => r(1), 1000));

  expect((await connected).ok()).toBeTruthy();

  /* deploy: a real terraform + helm run, streamed into the log panel */
  await toolbar(page)
    .getByRole("button", { name: "Deploy", exact: true })
    .click({ timeout: 60_000 });

  await expect(page.locator(".ot-log")).toContainText("Apply complete!", {
    timeout: 4 * 60_000,
  });

  /* bind a domain: needs CoreDNS and ingress ready on the cluster */
  // await toolbar(page).getByRole("button", { name: "DNS", exact: true }).click();
  // await expect(drawer(page).getByText(/CoreDNS · ready/)).toBeVisible({
  //   timeout: 60_000,
  // });
  // await expect(drawer(page).getByText(/Ingress · ready/)).toBeVisible();
  // await drawer(page).getByLabel(`${chart} domain`).fill(fqdn);
  // await drawer(page).getByRole("button", { name: "Bind", exact: true }).click();
  // await expect(drawer(page).getByText(/ · bound/)).toBeVisible({
  //   timeout: 60_000,
  // });
  // /* and unbind it again */
  // await drawer(page)
  //   .getByRole("button", { name: "Remove", exact: true })
  //   .click();
  // await expect
  //   .poll(() => tryKubectl(`-n ${ns} get ingress tenant-${chart} -o name`), {
  //     timeout: 60_000,
  //   })
  //   .toBe("");
});
