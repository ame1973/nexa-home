import { expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { routes } from "@/app/routes";
import { renderRoutes } from "@/test/render";

it("offers browser and iPhone installation guidance when no native prompt is available", async () => {
  window.NexaInstallPrompt = null;
  const { user } = renderRoutes(routes);
  const install = await screen.findByRole("button", { name: "Install app" });
  await user.click(install);
  const dialog = await screen.findByRole("dialog", {
    name: "Install Nexa Home",
  });
  expect(dialog).toHaveTextContent("browser menu");
  expect(dialog).toHaveTextContent("iPhone or iPad");
  expect(dialog).toHaveTextContent("does not cache services");
  await user.click(within(dialog).getByRole("button", { name: "Close" }));
  expect(install).toHaveFocus();
});

it("uses the captured native prompt once and falls back if it fails", async () => {
  const prompt = vi.fn().mockRejectedValue(new Error("not available"));
  window.NexaInstallPrompt = Object.assign(new Event("beforeinstallprompt"), {
    prompt,
  });
  const { user } = renderRoutes(routes);
  await user.click(await screen.findByRole("button", { name: "Install app" }));
  expect(prompt).toHaveBeenCalledOnce();
  expect(window.NexaInstallPrompt).toBeNull();
  expect(
    await screen.findByRole("dialog", { name: "Install Nexa Home" }),
  ).toBeVisible();
});
