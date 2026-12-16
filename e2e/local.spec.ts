import {
  test,
  expect,
  loginAPI,
  loginUI,
  password,
  secretFill,
  username,
} from "./fixtures";
import { settingsInput } from "../apps/web/src/lib/forms";
import type { Settings } from "../apps/web/src/lib/api/client";

test.use({ localMode: true });

test("local startup keeps the browser session without a cookie environment override", { tag: "@smoke" }, async ({
  page,
  app,
}) => {
  expect(
    app.logs.some(
      (event) =>
        event.msg ===
        "HTTP session cookies are enabled; use only on an isolated trusted LAN",
    ),
  ).toBe(true);
  await loginUI(page, app);
  const session = (await page.context().cookies()).find(
    (cookie) => cookie.name === "nexa_session",
  );
  expect(session?.httpOnly).toBe(true);
  expect(session?.secure).toBe(false);
  expect(session?.sameSite).toBe("Lax");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Dashboard", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(async () => (await fetch("/api/v1/auth/me")).status),
  ).toBe(200);
});

test("private homepage login returns home without a redirect loop", { tag: "@smoke" }, async ({
  page,
  app,
  browser,
}) => {
  const csrf = await loginAPI(page, app);
  const response = await page.request.get(`${app.url}/api/v1/admin/settings`);
  expect(response.status()).toBe(200);
  const input = settingsInput((await response.json()) as Settings);
  input.accessMode = "private";
  const saved = await page.request.put(`${app.url}/api/v1/admin/settings`, {
    data: input,
    headers: { Origin: app.url, "X-CSRF-Token": csrf },
  });
  expect(saved.status()).toBe(200);

  const visitor = await browser.newContext({ locale: "en-US" });
  try {
    const anonymous = await visitor.newPage();
    await anonymous.goto(app.url);
    await expect(
      anonymous.getByRole("heading", { name: "Sign in", exact: true }),
    ).toBeVisible();
    await anonymous.getByLabel("Username", { exact: true }).fill(username);
    await secretFill(
      anonymous.getByLabel("Password", { exact: true }),
      password,
    );
    await anonymous
      .getByRole("button", { name: "Sign in", exact: true })
      .click();
    await expect(anonymous.getByRole("searchbox")).toBeVisible();
    await expect(anonymous).toHaveURL(`${app.url}/`);
    await anonymous.reload();
    await expect(anonymous.getByRole("searchbox")).toBeVisible();
    await expect(anonymous).toHaveURL(`${app.url}/`);
  } finally {
    await visitor.close();
  }
});
