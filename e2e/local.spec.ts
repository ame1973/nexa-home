import { test, expect, loginUI } from "./fixtures";

test.use({ localMode: true });

test("local startup keeps the browser session without a cookie environment override", async ({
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
