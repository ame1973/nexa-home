import { expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { routes } from "@/app/routes";
import { renderRoutes } from "@/test/render";
import { csrf } from "@/test/fixtures";
import { apiURL, denied, server } from "@/test/server";

const csv = "name,url,category,tags\nNAS,https://nas.example.test,Home,Family";
const fingerprint = "a".repeat(64);
const preview = {
  fingerprint,
  ready: 1,
  duplicates: 1,
  invalid: 1,
  limitExceeded: false,
  rows: [
    {
      line: 2,
      name: "NAS",
      url: "https://nas.example.test",
      category: "Home",
      tags: ["Family"],
      status: "ready",
      errorCode: "",
    },
    {
      line: 3,
      name: "Duplicate",
      url: "https://duplicate.example.test",
      category: "",
      tags: [],
      status: "duplicate",
      errorCode: "",
    },
    {
      line: 4,
      name: "Invalid",
      url: "javascript:alert(1)",
      category: "",
      tags: [],
      status: "invalid",
      errorCode: "url",
    },
  ],
};
function signIn() {
  server.use(
    http.get(apiURL("/auth/me"), () =>
      HttpResponse.json({ username: "owner", csrfToken: csrf }),
    ),
  );
}
async function chooseCSV(
  user: ReturnType<typeof renderRoutes>["user"],
  content: BlobPart = csv,
) {
  await user.upload(
    await screen.findByLabelText("CSV file"),
    new File([content], "services.csv", { type: "text/csv" }),
  );
}

it("previews duplicate and invalid rows, confirms once and never persists the CSV", async () => {
  signIn();
  let previews = 0;
  let commits = 0;
  server.use(
    http.post(apiURL("/admin/services/import/preview"), async ({ request }) => {
      expect(request.headers.get("X-CSRF-Token")).toBe(csrf);
      expect(await request.json()).toEqual({ csv });
      previews++;
      return HttpResponse.json(preview);
    }),
    http.post(apiURL("/admin/services/import/commit"), async ({ request }) => {
      expect(request.headers.get("X-CSRF-Token")).toBe(csrf);
      expect(await request.json()).toEqual({ csv, fingerprint });
      commits++;
      return HttpResponse.json({ imported: 1 });
    }),
  );
  const { user } = renderRoutes(routes, "/admin/services/import");
  await chooseCSV(user);
  expect(previews).toBe(0);
  await user.click(screen.getByRole("button", { name: "Preview import" }));
  const section = await screen.findByRole("region", { name: "Preview import" });
  expect(section).toHaveTextContent(/1.*ready/);
  expect(section).toHaveTextContent(/1.*duplicate URLs skipped/);
  expect(section).toHaveTextContent(/1.*invalid rows skipped/);
  expect(section).toHaveTextContent("Invalid field: Primary URL.");
  expect(
    within(section).queryByRole("link", { name: /nas.example.test/ }),
  ).not.toBeInTheDocument();
  await user.click(
    within(section).getByRole("combobox", { name: "Filter by status" }),
  );
  await user.click(
    await screen.findByRole("option", { name: "Duplicate URL" }),
  );
  expect(within(section).getByText("Duplicate")).toBeVisible();
  expect(within(section).queryByText("NAS")).not.toBeInTheDocument();
  await user.click(
    within(section).getByRole("button", { name: "Import services" }),
  );
  let dialog = screen.getByRole("alertdialog");
  expect(dialog).toHaveTextContent("added as hidden");
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(commits).toBe(0);
  await user.click(
    within(section).getByRole("button", { name: "Import services" }),
  );
  dialog = screen.getByRole("alertdialog");
  await user.click(
    within(dialog).getByRole("button", { name: "Import services" }),
  );
  await waitFor(() => expect(commits).toBe(1));
  expect(
    (await screen.findAllByText(/1.*services imported/)).length,
  ).toBeGreaterThan(0);
  expect(JSON.stringify(localStorage)).not.toContain("nas.example.test");
  expect(JSON.stringify(sessionStorage)).not.toContain("nas.example.test");
});

it("rejects invalid or oversized files before preview requests", async () => {
  signIn();
  let calls = 0;
  server.use(
    http.post(apiURL("/admin/services/import/preview"), () => {
      calls++;
      return HttpResponse.json(preview);
    }),
  );
  const { user } = renderRoutes(routes, "/admin/services/import");
  await chooseCSV(user, new Uint8Array([0xff, 0xfe]));
  await user.click(screen.getByRole("button", { name: "Preview import" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Invalid CSV");
  await chooseCSV(user, new Uint8Array(1024 * 1024 + 1));
  await user.click(screen.getByRole("button", { name: "Preview import" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("at most 1 MiB");
  expect(calls).toBe(0);
});

it("requires a new preview after a concurrent configuration conflict", async () => {
  signIn();
  server.use(
    http.post(apiURL("/admin/services/import/preview"), () =>
      HttpResponse.json(preview),
    ),
    http.post(apiURL("/admin/services/import/commit"), () =>
      denied(409, "CONFLICT"),
    ),
  );
  const { user } = renderRoutes(routes, "/admin/services/import");
  await chooseCSV(user);
  await user.click(screen.getByRole("button", { name: "Preview import" }));
  await screen.findByRole("region", { name: "Preview import" });
  await user.click(screen.getByRole("button", { name: "Import services" }));
  await user.click(
    within(screen.getByRole("alertdialog")).getByRole("button", {
      name: "Import services",
    }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Preview the file again",
  );
  expect(
    screen.queryByRole("region", { name: "Preview import" }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Preview import" })).toBeEnabled();
});

it("paginates long previews and filters row status", async () => {
  signIn();
  const rows = Array.from({ length: 51 }, (_, index) => ({
    ...preview.rows[0],
    line: index + 2,
    name: `Service ${index + 1}`,
  }));
  server.use(
    http.post(apiURL("/admin/services/import/preview"), () =>
      HttpResponse.json({
        ...preview,
        ready: 51,
        duplicates: 0,
        invalid: 0,
        rows,
      }),
    ),
  );
  const { user } = renderRoutes(routes, "/admin/services/import");
  await chooseCSV(user);
  await user.click(screen.getByRole("button", { name: "Preview import" }));
  const section = await screen.findByRole("region", { name: "Preview import" });
  expect(within(section).getByText("Service 1")).toBeVisible();
  expect(within(section).queryByText("Service 51")).not.toBeInTheDocument();
  await user.click(within(section).getByRole("button", { name: "Next" }));
  expect(within(section).getByText("Service 51")).toBeVisible();
  await user.click(
    within(section).getByRole("combobox", { name: "Filter by status" }),
  );
  await user.click(await screen.findByRole("option", { name: "Invalid" }));
  expect(within(section).getByText("No matching services")).toBeVisible();
});

it("disables import when the preview exceeds a catalog limit", async () => {
  signIn();
  server.use(
    http.post(apiURL("/admin/services/import/preview"), () =>
      HttpResponse.json({ ...preview, limitExceeded: true }),
    ),
  );
  const { user } = renderRoutes(routes, "/admin/services/import");
  await chooseCSV(user);
  await user.click(screen.getByRole("button", { name: "Preview import" }));
  const section = await screen.findByRole("region", { name: "Preview import" });
  expect(within(section).getByRole("alert")).toHaveTextContent(
    "No services were added",
  );
  expect(
    within(section).getByRole("button", { name: "Import services" }),
  ).toBeDisabled();
});
