import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import Layout from "../components/Layout";
import { api } from "../lib/api";

export default function Register() {
  const router = useRouter();
  const [form, setForm] = useState({ email: "", username: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api("/auth/register", { method: "POST", body: form });
      router.push("/login?registered=1");
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <Layout
      variant="auth"
      title="Buat akun"
      subtitle="Isi data di bawah untuk mendaftar."
    >
      {error && <div className="alert alert-error">{error}</div>}
      <form className="form" onSubmit={submit}>
        <div className="field">
          <label>Email</label>
          <input
            type="email"
            value={form.email}
            onChange={set("email")}
            required
            autoFocus
          />
        </div>
        <div className="field">
          <label>Username</label>
          <input value={form.username} onChange={set("username")} required />
          <small>3-32 karakter: huruf, angka, underscore.</small>
        </div>
        <div className="field">
          <label>Password</label>
          <input
            type="password"
            value={form.password}
            onChange={set("password")}
            required
          />
          <small>Minimal 8 karakter, kombinasi huruf dan angka.</small>
        </div>
        <button className="btn btn-primary" type="submit" disabled={loading}>
          {loading ? "Memproses..." : "Daftar"}
        </button>
      </form>
      <p className="auth-footer">
        Sudah punya akun? <Link href="/login">Login</Link>
      </p>
    </Layout>
  );
}
