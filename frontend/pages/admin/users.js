import { useEffect, useState } from "react";
import Layout from "../../components/Layout";
import useUser from "../../lib/useUser";
import { api } from "../../lib/api";

export default function AdminUsers() {
  const user = useUser({ adminOnly: true });
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState(null); // { type, text }

  async function load() {
    setUsers(await api("/admin/users"));
  }

  useEffect(() => {
    if (user) load().catch((e) => setMsg({ type: "error", text: e.message }));
  }, [user]);

  async function forceLogout(u) {
    if (!confirm(`Force logout ${u.username}?`)) return;
    try {
      const r = await api(`/admin/users/${u.id}/logout`, { method: "POST" });
      setMsg({
        type: "success",
        text: `${u.username}: ${r.sessions_removed} sesi dihapus.`,
      });
      await load();
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    }
  }

  if (!user) return null;

  const shown = users.filter((u) =>
    (u.username + u.email).toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <Layout
      user={user}
      title="Daftar User"
      subtitle="Kelola seluruh pengguna dan sesi aktifnya."
    >
      <div className="card">
        <div className="toolbar">
          <strong>{shown.length} pengguna</strong>
          <input
            placeholder="Cari username atau email..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        {msg && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Email</th>
                <th>Role</th>
                <th>Sesi aktif</th>
                <th>Terdaftar</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {shown.length === 0 && (
                <tr>
                  <td colSpan="6" className="empty">
                    Tidak ada pengguna.
                  </td>
                </tr>
              )}
              {shown.map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.username}</strong>
                  </td>
                  <td>{u.email}</td>
                  <td>
                    <span className={`badge badge-${u.role}`}>{u.role}</span>
                  </td>
                  <td>{u.active_sessions}</td>
                  <td>{new Date(u.created_at).toLocaleDateString("id-ID")}</td>
                  <td>
                    <button
                      className="btn btn-sm btn-danger"
                      disabled={u.active_sessions === 0}
                      onClick={() => forceLogout(u)}
                    >
                      Force logout
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );
}
