import { useEffect, useState } from "react";
import Layout from "../../components/Layout";
import useUser from "../../lib/useUser";
import { api } from "../../lib/api";

export default function AdminUsers() {
  const user = useUser({ adminOnly: true });
  const [users, setUsers] = useState([]);
  const [msg, setMsg] = useState("");

  async function load() {
    setUsers(await api("/admin/users"));
  }

  useEffect(() => {
    if (user) load().catch((e) => setMsg(e.message));
  }, [user]);

  async function forceLogout(u) {
    if (!confirm(`Force logout ${u.username}?`)) return;
    try {
      const r = await api(`/admin/users/${u.id}/logout`, { method: "POST" });
      setMsg(`${u.username}: ${r.sessions_removed} sesi dihapus`);
      await load();
    } catch (e) {
      setMsg(e.message);
    }
  }

  if (!user) return null;

  return (
    <Layout user={user} title="Daftar User">
      {msg && <p>{msg}</p>}
      <table
        border="1"
        cellPadding="6"
        style={{ borderCollapse: "collapse", width: "100%" }}
      >
        <thead>
          <tr>
            <th>Username</th>
            <th>Email</th>
            <th>Role</th>
            <th>Sesi aktif</th>
            <th>Aksi</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>{u.username}</td>
              <td>{u.email}</td>
              <td>{u.role}</td>
              <td>{u.active_sessions}</td>
              <td>
                <button onClick={() => forceLogout(u)}>Force logout</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Layout>
  );
}
