// All calls to outside services live in this one file.

// Address of our FastAPI back end. Empty = same address as the React app: in development,
// Vite forwards /api to the back end (see vite.config.js), which keeps the login cookie simple.
export const API_URL = import.meta.env.VITE_API_URL || "";

// GET /api/sites -> list of every dark-sky site from our database
export async function fetchSites() {
  const response = await fetch(`${API_URL}/api/sites`);
  if (!response.ok) throw new Error(`Server error ${response.status}`);
  return response.json();
}

// Shared helper: GET a path on our API and return the JSON (or throw a clear error)
async function getJson(path) {
  const response = await fetch(`${API_URL}${path}`, { credentials: "include" });
  if (response.status === 404) throw new Error("Not found");
  if (!response.ok) throw new Error(`Server error ${response.status}`);
  return response.json();
}

// GET /api/sites/{id} -> one site
export const fetchSite = (siteId) => getJson(`/api/sites/${siteId}`);

// GET /api/sites/{id}/nights -> 0-100 score + breakdown for the next 7 nights
export const fetchNights = (siteId) => getJson(`/api/sites/${siteId}/nights`);

// GET /api/sites/{id}/forecast -> hourly cloud forecast (up to 7 days)
export const fetchForecast = (siteId, hours = 168) => getJson(`/api/sites/${siteId}/forecast?hours=${hours}`);

// GET /api/rankings -> sites within the drive limit, ranked best first for one night
// (night = "YYYY-MM-DD", or null for tonight). Drive times come from OpenRouteService on the server.
export function fetchRankings({ latitude, longitude, maxDrive, night }) {
  const params = new URLSearchParams({ lat: latitude, lon: longitude, max_drive: maxDrive });
  if (night) params.set("night", night);
  return getJson(`/api/rankings?${params}`);
}

// GET /api/rankings/nights -> the #1 site and its score for each of the next 7 nights (for the calendar)
export function fetchRankingCalendar({ latitude, longitude, maxDrive }) {
  const params = new URLSearchParams({ lat: latitude, lon: longitude, max_drive: maxDrive });
  return getJson(`/api/rankings/nights?${params}`);
}

// ---------- Accounts (Week 7) ----------
// The server keeps you logged in with an httpOnly cookie, so React never sees or stores a token.
// credentials: "include" tells the browser to send that cookie along.

// Turn the server's error into a sentence we can show the user.
async function errorMessage(response) {
  try {
    const body = await response.json();
    if (typeof body.detail === "string") return body.detail; // e.g. "Email or password is incorrect."
    if (Array.isArray(body.detail)) {
      // 422 from FastAPI: a list of field problems. Our own checks start with "Value error, ".
      const own = body.detail.find((problem) => problem.msg?.startsWith("Value error, "));
      if (own) return own.msg.replace("Value error, ", "").replace(/^./, (c) => c.toUpperCase());
      const fields = body.detail.map((problem) => problem.loc[problem.loc.length - 1]);
      if (fields.includes("email")) return "Enter a valid email address.";
      if (fields.includes("password")) return "Passwords need at least 8 characters.";
    }
  } catch {
    // not JSON
  }
  return `Something went wrong (error ${response.status}). Try again.`;
}

// Send JSON to our API with POST (or PUT / DELETE) and return the JSON answer, or throw a readable error.
async function postJson(path, body, method = "POST") {
  const options = { method, credentials: "include", headers: { "Content-Type": "application/json" } };
  if (body != null) options.body = JSON.stringify(body);
  const response = await fetch(`${API_URL}${path}`, options);
  if (!response.ok) throw new Error(await errorMessage(response));
  if (response.status === 204) return null; // "No Content", e.g. after a delete
  return response.json();
}

export const signUp = ({ email, password, displayName }) =>
  postJson("/api/auth/signup", { email, password, display_name: displayName || null });

export const logIn = ({ email, password }) => postJson("/api/auth/login", { email, password });

export const logOut = () => postJson("/api/auth/logout");

// GET /api/auth/me -> the logged-in user, or null if nobody is logged in
export async function fetchMe() {
  const response = await fetch(`${API_URL}/api/auth/me`, { credentials: "include" });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`Server error ${response.status}`);
  return response.json();
}

// ---------- Favorites and shared trips (Week 8) ----------

// GET /api/favorites -> the logged-in user's saved sites (with tonight's score)
export const fetchFavorites = () => getJson("/api/favorites");
export const addFavorite = (siteId) => postJson(`/api/favorites/${siteId}`, null, "PUT");
export const removeFavorite = (siteId) => postJson(`/api/favorites/${siteId}`, null, "DELETE");

// POST /api/trips -> save a site + night and get a share code for the link /trips/<code>
export const createTrip = (trip) => postJson("/api/trips", trip);
export const fetchMyTrips = () => getJson("/api/trips");
export const deleteTrip = (code) => postJson(`/api/trips/${code}`, null, "DELETE");
// GET /api/trips/<code> -> a shared trip (anyone with the link, no login needed)
export const fetchTrip = (code) => getJson(`/api/trips/${encodeURIComponent(code)}`);

// ---------- Admin (Week 9): the server checks that you're an admin ----------
export const createSite = (site) => postJson("/api/admin/sites", site);
export const updateSite = (id, site) => postJson(`/api/admin/sites/${id}`, site, "PUT");
export const deleteSite = (id) => postJson(`/api/admin/sites/${id}`, null, "DELETE");

// Turn a typed place name or zip code (like "Bothell" or "98011") into coordinates.
// Uses Open-Meteo's free geocoding service (no API key needed).
async function lookUp(name) {
  const url =
    "https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&countryCode=US&name=" +
    encodeURIComponent(name);
  const response = await fetch(url);
  if (!response.ok) throw new Error("Location service error");
  const data = await response.json();
  return data.results && data.results.length > 0 ? data.results[0] : null;
}

export async function geocodePlace(placeName) {
  // Try the full text first; if someone typed "Bothell, WA", fall back to just "Bothell".
  let place = await lookUp(placeName);
  if (!place && placeName.includes(",")) {
    place = await lookUp(placeName.split(",")[0].trim());
  }
  if (!place) return null;
  return {
    label: place.admin1 ? `${place.name}, ${place.admin1}` : place.name,
    latitude: place.latitude,
    longitude: place.longitude,
  };
}
