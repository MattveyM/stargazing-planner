import { useEffect, useState } from "react";
import { createSite, deleteSite, fetchSites, updateSite } from "../api";
import { useAuth } from "../auth/AuthContext";
import "./AdminPage.css";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const EMPTY = {
  name: "", region: "", state: "WA", latitude: "", longitude: "", elevation_ft: "", bortle: "3",
  road_access: "Year-round", open_from_month: "", open_to_month: "", notes: "",
};

// Form text -> the JSON the API expects (numbers as numbers, blanks as null).
function toPayload(form) {
  const number = (v) => (v === "" ? null : Number(v));
  const seasonal = form.road_access === "Seasonal";
  return {
    ...form,
    latitude: number(form.latitude),
    longitude: number(form.longitude),
    elevation_ft: number(form.elevation_ft),
    bortle: Number(form.bortle),
    open_from_month: seasonal ? number(form.open_from_month) : null,
    open_to_month: seasonal ? number(form.open_to_month) : null,
    notes: form.notes || null,
  };
}

function toForm(site) {
  const text = (v) => (v == null ? "" : String(v));
  return {
    name: site.name, region: site.region, state: site.state, latitude: text(site.latitude), longitude: text(site.longitude),
    elevation_ft: text(site.elevation_ft), bortle: text(site.bortle), road_access: site.road_access,
    open_from_month: text(site.open_from_month), open_to_month: text(site.open_to_month), notes: site.notes ?? "",
  };
}

// Admin page: add, edit, and delete sites. The server also checks is_admin on every change,
// so hiding this page from normal users is only for convenience, not security.
export default function AdminPage() {
  const { user } = useAuth();
  const [sites, setSites] = useState([]);
  const [editing, setEditing] = useState(null); // null = closed, "new" = adding, or a site id
  const [form, setForm] = useState(EMPTY);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user?.is_admin) return;
    fetchSites()
      .then(setSites)
      .catch(() => setError("Couldn't load the sites. Is the back end running?"));
  }, [user]);

  if (!user.is_admin) {
    return (
      <main className="admin-page">
        <h1>Admin</h1>
        <p className="error" role="alert">Admins only. Your account doesn&apos;t have admin access.</p>
      </main>
    );
  }

  const set = (field) => (event) => setForm((f) => ({ ...f, [field]: event.target.value }));

  function startAdd() {
    setEditing("new");
    setForm(EMPTY);
    setError("");
    setMessage("");
  }

  function startEdit(site) {
    setEditing(site.id);
    setForm(toForm(site));
    setError("");
    setMessage("");
  }

  async function handleSave(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = toPayload(form);
      if (editing === "new") {
        const site = await createSite(payload);
        setSites((list) => [...list, site].sort((a, b) => a.name.localeCompare(b.name)));
        setMessage(`Added ${site.name}.`);
      } else {
        const site = await updateSite(editing, payload);
        setSites((list) => list.map((s) => (s.id === site.id ? site : s)));
        setMessage(`Saved ${site.name}.`);
      }
      setEditing(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(site) {
    setError("");
    try {
      await deleteSite(site.id);
      setSites((list) => list.filter((s) => s.id !== site.id));
      setMessage(`Deleted ${site.name}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setConfirmDelete(null);
    }
  }

  return (
    <main className="admin-page">
      <div className="admin-top">
        <h1>Admin: dark-sky sites ({sites.length})</h1>
        <button type="button" className="primary" onClick={startAdd}>
          + Add a site
        </button>
      </div>
      <div role="status" aria-live="polite">{message && <p className="success">{message}</p>}</div>
      {error && <p className="error" role="alert">{error}</p>}

      {editing !== null && (
        <form className="admin-form" onSubmit={handleSave}>
          <h2>{editing === "new" ? "Add a site" : "Edit site"}</h2>
          <div className="form-grid">
            <label>Name<input required value={form.name} onChange={set("name")} /></label>
            <label>Region<input required value={form.region} onChange={set("region")} /></label>
            <label>State
              <select value={form.state} onChange={set("state")}><option>WA</option><option>OR</option></select>
            </label>
            <label>Latitude<input required type="number" step="any" value={form.latitude} onChange={set("latitude")} /></label>
            <label>Longitude<input required type="number" step="any" value={form.longitude} onChange={set("longitude")} /></label>
            <label>Elevation (ft)<input type="number" value={form.elevation_ft} onChange={set("elevation_ft")} /></label>
            <label>Bortle (1 = darkest)
              <select value={form.bortle} onChange={set("bortle")}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((b) => <option key={b}>{b}</option>)}
              </select>
            </label>
            <label>Road
              <select value={form.road_access} onChange={set("road_access")}><option>Year-round</option><option>Seasonal</option></select>
            </label>
            {form.road_access === "Seasonal" && (
              <>
                <label>Usually open from
                  <select value={form.open_from_month} onChange={set("open_from_month")}>
                    <option value="">Not sure</option>
                    {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                  </select>
                </label>
                <label>Usually open until
                  <select value={form.open_to_month} onChange={set("open_to_month")}>
                    <option value="">Not sure</option>
                    {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                  </select>
                </label>
              </>
            )}
          </div>
          <label className="full">Notes<textarea rows={3} value={form.notes} onChange={set("notes")} /></label>
          <div className="form-actions">
            <button type="submit" className="primary" disabled={busy}>{busy ? "Saving..." : "Save"}</button>
            <button type="button" className="secondary" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr><th>Name</th><th>Region</th><th>Bortle</th><th>Road</th><th></th></tr>
          </thead>
          <tbody>
            {sites.map((site) => (
              <tr key={site.id}>
                <td>{site.name}</td>
                <td>{site.region}, {site.state}</td>
                <td>{site.bortle}</td>
                <td>{site.road_access === "Seasonal" && site.open_from_month
                  ? `Open ${MONTHS[site.open_from_month - 1]}–${MONTHS[site.open_to_month - 1]}`
                  : site.road_access}</td>
                <td className="row-actions">
                  {confirmDelete === site.id ? (
                    <>
                      <span>Delete {site.name}?</span>
                      <button type="button" className="danger" onClick={() => handleDelete(site)}>Yes, delete</button>
                      <button type="button" className="link-button" onClick={() => setConfirmDelete(null)}>Cancel</button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="link-button" onClick={() => startEdit(site)}>Edit</button>
                      <button type="button" className="link-button" onClick={() => setConfirmDelete(site.id)}>Delete</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
