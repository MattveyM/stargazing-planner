import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { vi } from "vitest";
import { AuthContext } from "../auth/AuthContext";

// A pretend login state, so components can be tested logged in or logged out.
export function fakeAuth(overrides = {}) {
  return {
    user: null,
    loading: false,
    favoriteIds: new Set(),
    toggleFavorite: vi.fn(),
    logIn: vi.fn(),
    signUp: vi.fn(),
    logOut: vi.fn(),
    ...overrides,
  };
}

// Shows the current address, so tests can check where a click navigated to.
function CurrentPath() {
  const location = useLocation();
  return <div data-testid="path">{location.pathname}</div>;
}

// Render a component inside a router and a login state, starting at `path`.
export function renderPage(ui, { auth = fakeAuth(), path = "/", routes = null } = {}) {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[path]}>
        {routes ?? ui}
        <Routes>
          <Route path="*" element={<CurrentPath />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

export const SAMPLE_SITES = [
  { id: 1, name: "Clear Lake", region: "Cascades", state: "WA", latitude: 47.5, longitude: -121.0, bortle: 2,
    road_access: "Year-round", open_from_month: null, open_to_month: null, notes: null, rank: 1, score: 85,
    rank_score: 80.0, drive_minutes: 60, drive_miles: 50, drive_estimated: false, road_open: true },
  { id: 2, name: "Foggy Point", region: "Coast", state: "WA", latitude: 47.0, longitude: -124.0, bortle: 3,
    road_access: "Year-round", open_from_month: null, open_to_month: null, notes: null, rank: 2, score: 50,
    rank_score: 48.0, drive_minutes: 24, drive_miles: 20, drive_estimated: true, road_open: true },
  { id: 3, name: "Snowy Pass", region: "Cascades", state: "WA", latitude: 48.5, longitude: -120.7, bortle: 1,
    road_access: "Seasonal", open_from_month: 7, open_to_month: 9, notes: null, rank: 3, score: 90,
    rank_score: 84.0, drive_minutes: 72, drive_miles: 70, drive_estimated: false, road_open: false },
];
