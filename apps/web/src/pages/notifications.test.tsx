import { expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { routes } from "@/app/routes";
import { renderRoutes } from "@/test/render";
import { apiURL, server } from "@/test/server";
import { csrf } from "@/test/fixtures";

function authenticated() {
  server.use(
    http.get(apiURL("/auth/me"), () =>
      HttpResponse.json({ username: "owner", csrfToken: csrf }),
    ),
  );
}

it("explains disabled notifications without offering a test", async () => {
  authenticated();
  renderRoutes(routes, "/admin/notifications");
  expect(
    await screen.findByRole("heading", { name: "Notifications are off" }),
  ).toBeVisible();
  for (const key of ["WEBHOOK", "NTFY", "DISCORD"]) {
    expect(
      screen.getByText(new RegExp("NEXA_NOTIFICATION_" + key)),
    ).toBeVisible();
  }
  expect(
    screen.queryByRole("button", { name: "Send test notification" }),
  ).not.toBeInTheDocument();
});

it("confirms test delivery and refreshes sanitized status", async () => {
  authenticated();
  let requests = 0;
  server.use(
    http.get(apiURL("/admin/notifications"), () =>
      HttpResponse.json({
        enabled: true,
        pending: requests,
        dropped: 0,
        lastResult: "none",
        lastAttempt: null,
        httpStatus: null,
        failureThreshold: 2,
        recoveryThreshold: 3,
      }),
    ),
    http.post(apiURL("/admin/notifications/test"), ({ request }) => {
      expect(request.headers.get("X-CSRF-Token")).toBe(csrf);
      requests++;
      return HttpResponse.json({ queued: true }, { status: 202 });
    }),
  );
  const { user } = renderRoutes(routes, "/admin/notifications");
  const testButton = await screen.findByRole("button", {
    name: "Send test notification",
  });
  expect(screen.getByText(/including hidden services/)).toBeVisible();
  expect(
    screen.getByText(/2.*consecutive failures.*3.*consecutive successes/),
  ).toBeVisible();
  expect(screen.getByText("NEXA_NOTIFICATION_FAILURE_THRESHOLD")).toBeVisible();
  await user.click(testButton);
  let dialog = screen.getByRole("alertdialog");
  expect(dialog).toHaveTextContent("every configured destination");
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(requests).toBe(0);
  await user.click(testButton);
  dialog = screen.getByRole("alertdialog");
  await user.click(
    within(dialog).getByRole("button", { name: "Send test notification" }),
  );
  expect(await screen.findByText("Pending: 1")).toBeVisible();
  expect(requests).toBe(1);
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
});
