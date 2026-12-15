import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import useUser from "../lib/useUser";
import { api } from "../lib/api";

export default function Profile() {
  const user = useUser();
  const [sessions, setSessions] = useState([]);
  const [msg, setMsg] = useState("");

  async function load() {
    setSessions(await api("/me/sessions"));
  }

  useEffect(() => {
    if (user) load().catch((e) => setMsg(e.message));
  }, [user]);

  async function revoke(s) {
    try {
      await api(`/me/sessions/${s.id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setMsg(e.message);
    }
  }

  if (!user) return null;

  return (
    <Layout user={user} title="Profil">
      <table>
        <tbody>
          <tr>
            <td>
              <b>ID</b>
            </td>
            <td>{user.id}</td>
          </tr>
          <tr>
            <td>
              <b>Email</b>
            </td>
            <td>{user.email}</td>
          </tr>
          <tr>
            <td>
              <b>Username</b>
            </td>
            <td>{user.username}</td>
          </tr>
          <tr>
            <td>
              <b>Role</b>
            </td>
            <td>{user.role}</td>
          </tr>
          <tr>
            <td>
              <b>Dibuat</b>
            </td>
            <td>{new Date(user.created_at).toLocaleString()}</td>
          </tr>
        </tbody>
      </table>

      <h2>Sesi aktif (maks. 2)</h2>
      {msg && <p style={{ color: "crimson" }}>{msg}</p>}
      <table
        border="1"
        cellPadding="6"
        style={{ borderCollapse: "collapse", width: "100%" }}
      >
        <thead>
          <tr>
            <th>Perangkat</th>
            <th>IP</th>
            <th>Login</th>
            <th>Terakhir aktif</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {sessions.map((s) => (
            <tr key={s.id}>
              <td
                style={{
                  maxWidth: 260,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {s.user_agent}
              </td>
              <td>{s.ip}</td>
              <td>{new Date(s.created_at).toLocaleString()}</td>
              <td>{new Date(s.last_seen_at).toLocaleString()}</td>
              <td>
                {s.current ? (
                  <b>Sesi ini</b>
                ) : (
                  <button onClick={() => revoke(s)}>Cabut</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Layout>
  );
}
