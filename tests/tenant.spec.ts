import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { drawer, env, roleBadge, signIn, toolbar } from "./helpers";

const kubectl = (args: string): string =>
  execSync(`kubectl --context ${env("KUBE_CONTEXT")} ${args}`, {
    encoding: "utf8",
  }).trim();
const tryKubectl = (args: string): string => {
  try {
    return kubectl(args);
  } catch {
    return "";
  }
};

test("tenant: sees only approved charts, deploys one to a shared cluster, binds a domain", async ({
  page,
}) => {
  const chart = env("E2E_CHART_NAME"),
    cluster = env("E2E_SHARED_CLUSTER"),
    fqdn = env("E2E_TENANT_FQDN"),
    ns = env("E2E_NAMESPACE");
  await signIn(page, env("E2E_TENANT_EMAIL"));
  await expect(roleBadge(page, "Tenant")).toBeVisible();

  /* the marketplace opens on exactly the charts the host approved, and nothing host-only is offered */
  const card = drawer(page).locator(".mc", { hasText: chart });
  await expect(card).toBeVisible();
  await expect(drawer(page).locator(".mc")).toHaveCount(1);
  await expect(
    drawer(page).getByRole("button", { name: "Charts", exact: true }),
  ).toBeVisible();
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
  await toolbar(page).getByRole("button", { name: "Choose cluster" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Clusters shared with you")).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "+ Connect a new cluster" }),
  ).toHaveCount(0);
  await dialog
    .locator(".pr2", { hasText: cluster })
    .getByRole("button", { name: "Use" })
    .click();
  await expect(page.getByText(/Cluster connected/)).toBeVisible();

  /* place the chart: this creates the tenant record, wait for it before starting a run */
  const connected = page.waitForResponse(
    (r) =>
      r.url().includes("/platform/connect/") && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: `Deploy ${chart}` }).click();
  expect((await connected).ok()).toBeTruthy();
  await expect(card).toContainText(`on ${cluster}`);
  expect(
    await page.evaluate(() => sessionStorage.getItem("ot_api_key")),
  ).toBeTruthy();

  /* deploy: a real terraform + helm run, streamed into the log panel */
  await toolbar(page)
    .getByRole("button", { name: "Deploy", exact: true })
    .click();
  await expect(page.locator(".ot-log")).toContainText("Run succeeded", {
    timeout: 8 * 60_000,
  });
  await expect(page.locator(".ot-log")).not.toContainText("Run failed");
  expect(tryKubectl(`get ns ${ns} -o name`)).toBe(`namespace/${ns}`);
  kubectl(
    `-n ${ns} wait --for=condition=Ready pod -l app.kubernetes.io/name=${chart} --timeout=180s`,
  );

  /* bind a domain: needs CoreDNS and ingress ready on the cluster */
  await toolbar(page).getByRole("button", { name: "DNS", exact: true }).click();
  await expect(drawer(page).getByText(/CoreDNS · ready/)).toBeVisible({
    timeout: 60_000,
  });
  await expect(drawer(page).getByText(/Ingress · ready/)).toBeVisible();
  await drawer(page).getByLabel(`${chart} domain`).fill(fqdn);
  await drawer(page).getByRole("button", { name: "Bind", exact: true }).click();
  await expect(drawer(page).getByText(/ · bound/)).toBeVisible({
    timeout: 60_000,
  });
  await expect
    .poll(
      () =>
        tryKubectl(
          `-n ${ns} get ingress tenant-${chart} -o jsonpath='{.spec.rules[0].host}'`,
        ).replaceAll("'", ""),
      { timeout: 60_000 },
    )
    .toBe(fqdn);

  /* and unbind it again */
  await drawer(page)
    .getByRole("button", { name: "Remove", exact: true })
    .click();
  await expect
    .poll(() => tryKubectl(`-n ${ns} get ingress tenant-${chart} -o name`), {
      timeout: 60_000,
    })
    .toBe("");
});
