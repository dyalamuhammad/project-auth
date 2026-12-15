import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import useUser from "../lib/useUser";
import { api } from "../lib/api";
import { shortUA } from "../lib/ua";

const fmt = (d) => new Date(d).toLocaleString("id-ID");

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
    <Layout
      user={user}
      title="Profil"
      subtitle="Data akun dan perangkat yang sedang login."
    >
      <div className="card">
        <div className="profile-head">
          <div className="avatar">{user.username[0]}</div>
          <div>
            <h2 style={{ margin: 0 }}>{user.username}</h2>
            <span className={`badge badge-${user.role}`}>{user.role}</span>
          </div>
        </div>
        <dl className="info-grid">
          <dt>ID</dt>
          <dd>{user.id}</dd>
          <dt>Email</dt>
          <dd>{user.email}</dd>
          <dt>Username</dt>
          <dd>{user.username}</dd>
          <dt>Role</dt>
          <dd>{user.role}</dd>
          <dt>Terdaftar</dt>
          <dd>{fmt(user.created_at)}</dd>
        </dl>
      </div>

      <div className="card">
        <h2>Sesi aktif (maks. 2)</h2>
        {msg && <div className="alert alert-error">{msg}</div>}
        <div className="table-wrap">
          <table className="table">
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
                  <td title={s.user_agent}>{shortUA(s.user_agent)}</td>
                  <td>{s.ip}</td>
                  <td>{fmt(s.created_at)}</td>
                  <td>{fmt(s.last_seen_at)}</td>
                  <td>
                    {s.current ? (
                      <span className="badge badge-current">Sesi ini</span>
                    ) : (
                      <button
                        className="btn btn-sm btn-danger"
                        onClick={() => revoke(s)}
                      >
                        Cabut
                      </button>
                    )}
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
