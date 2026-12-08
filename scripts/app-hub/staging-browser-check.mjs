import fs from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
// Optional QA tools stay outside the application dependency tree and deployment bundle.
const require = createRequire(resolve(".app-hub-staging/qa/package.json"));
const { chromium } = require("playwright");
const AxeBuilder = require("@axe-core/playwright").default;
const secrets = JSON.parse(
  fs.readFileSync(".app-hub-staging/secrets.json", "utf8"),
);
const fixture = JSON.parse(
  fs.readFileSync("docs/app-hub/staging-live-results.json", "utf8"),
);
const origin = secrets.HUB_PUBLIC_ORIGIN;
if (origin !== "https://cel3-app-hub-staging.vercel.app")
  throw Error("Staging browser checks only");
const browser = await chromium.launch({
  executablePath:
    process.env.HUB_QA_CHROME_PATH ||
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});
const results = [];
async function inspect(page, width, name, theme) {
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  const horizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > innerWidth,
  );
  results.push({
    page: name,
    width,
    ...(theme ? { theme } : {}),
    horizontalOverflow,
    axeWcagViolations: axe.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      targets: v.nodes.map((n) => n.target),
    })),
  });
}
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 1000 },
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const theme of ["dark", "light"]) {
      await page.goto(origin + "/apps");
      await page
        .getByRole("heading", { name: "Explore applications" })
        .waitFor();
      if (theme === "light")
        await page.getByRole("button", { name: "Use light theme" }).click();
      await inspect(page, width, "storefront", theme);
    }
    for (const [path, data] of [
      [
        "login",
        { username: secrets.ADMIN_USERNAME, password: secrets.ADMIN_PASSWORD },
      ],
      ["pin", { pin: secrets.ADMIN_PIN }],
    ]) {
      const r = await context.request.post(origin + "/api/admin/auth/" + path, {
        data,
        headers: { Origin: origin },
      });
      if (!r.ok())
        throw Error(
          "Staging browser authentication failed (" + r.status() + ")",
        );
    }
    await page.goto(origin + "/admin/apps");
    await page
      .getByText("hub_releases.update", { exact: true })
      .first()
      .waitFor();
    await inspect(page, width, "Overview");
    for (const tab of [
      "Applications",
      "Releases",
      "Distribution",
      "Analytics",
      "Developer Center",
      "Security",
      "Settings",
    ]) {
      await page.getByRole("button", { name: tab, exact: true }).click();
      if (["Releases", "Distribution"].includes(tab)) {
        await page
          .getByRole("combobox")
          .first()
          .selectOption(fixture.applicationId);
        await page.waitForTimeout(1200);
      }
      if (tab === "Applications")
        await page
          .getByRole("button", { name: "Register application", exact: true })
          .click();
      if (tab === "Developer Center") {
        const example = page.getByLabel("Example update API request");
        await example.focus();
        if (!(await example.evaluate((e) => document.activeElement === e)))
          throw Error("Scrollable API example is not keyboard focusable");
      }
      await inspect(page, width, tab);
    }
    if (errors.length) throw Error("Browser page exceptions detected");
    await context.close();
  }
  const report = {
    checkedAt: new Date().toISOString(),
    browser: "Google Chrome via Playwright",
    scope:
      "Actual staging storefront light/dark and all eight console tabs, including registry form and real sample release data",
    viewports: [
      { width: 1440, height: 1000 },
      { width: 390, height: 1000 },
    ],
    results,
    automatedChecksAreNotFullAccessibilityCertification: true,
  };
  fs.writeFileSync(
    "docs/app-hub/staging-browser-results.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(
    JSON.stringify({
      pagesChecked: results.length,
      overflowFailures: results.filter((r) => r.horizontalOverflow).length,
      axeFailures: results.filter((r) => r.axeWcagViolations.length).length,
    }),
  );
  if (results.some((r) => r.horizontalOverflow || r.axeWcagViolations.length))
    process.exitCode = 1;
} finally {
  await browser.close();
}
