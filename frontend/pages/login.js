import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import Layout from "../components/Layout";
import { api } from "../lib/api";

export default function Login() {
  const router = useRouter();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api("/auth/login", { method: "POST", body: { login, password } });
      router.push("/profile");
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <Layout
      variant="auth"
      title="Masuk"
      subtitle="Login dengan email atau username."
    >
      {router.query.registered && (
        <div className="alert alert-success">
          Pendaftaran berhasil, silakan login.
        </div>
      )}
      {error && <div className="alert alert-error">{error}</div>}
      <form className="form" onSubmit={submit}>
        <div className="field">
          <label>Email atau username</label>
          <input
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            required
            autoFocus
          />
        </div>
        <div className="field">
          <label>Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <button className="btn btn-primary" type="submit" disabled={loading}>
          {loading ? "Memproses..." : "Login"}
        </button>
      </form>
      <p className="auth-footer">
        Belum punya akun? <Link href="/register">Daftar</Link>
      </p>
    </Layout>
  );
}
