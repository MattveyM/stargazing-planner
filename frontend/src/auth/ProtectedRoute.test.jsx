import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { fakeAuth, renderPage } from "../test/helpers";
import ProtectedRoute from "./ProtectedRoute";

const routes = (
  <Routes>
    <Route path="/account" element={<ProtectedRoute><p>Secret account page</p></ProtectedRoute>} />
    <Route path="/login" element={<p>Login page</p>} />
  </Routes>
);

describe("ProtectedRoute", () => {
  it("sends logged-out users to the login page", () => {
    renderPage(null, { path: "/account", routes });
    expect(screen.getByText("Login page")).toBeInTheDocument();
    expect(screen.queryByText("Secret account page")).not.toBeInTheDocument();
  });

  it("shows the page to logged-in users", () => {
    renderPage(null, { path: "/account", routes, auth: fakeAuth({ user: { id: 1, email: "a@b.com", is_admin: false } }) });
    expect(screen.getByText("Secret account page")).toBeInTheDocument();
  });
});
