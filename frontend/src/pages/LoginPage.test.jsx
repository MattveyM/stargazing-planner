import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { fakeAuth, renderPage } from "../test/helpers";
import LoginPage from "./LoginPage";

async function fillAndSubmit(email, password) {
  await userEvent.type(screen.getByLabelText("Email"), email);
  await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.click(screen.getByRole("button", { name: "Log in" }));
}

describe("LoginPage (logging in)", () => {
  it("shows the server's message when the password is wrong", async () => {
    const auth = fakeAuth({ logIn: vi.fn().mockRejectedValue(new Error("Email or password is incorrect.")) });
    renderPage(<LoginPage />, { auth, path: "/login" });
    await fillAndSubmit("john@example.com", "wrong-password");
    expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is incorrect.");
  });

  it("logs in and goes back to the home page", async () => {
    const auth = fakeAuth({ logIn: vi.fn().mockResolvedValue() });
    renderPage(<LoginPage />, { auth, path: "/login" });
    await fillAndSubmit("john@example.com", "dark-skies-2026");
    expect(auth.logIn).toHaveBeenCalledWith({ email: "john@example.com", password: "dark-skies-2026" });
    expect(await screen.findByTestId("path")).toHaveTextContent(/^\/$/);
  });
});
