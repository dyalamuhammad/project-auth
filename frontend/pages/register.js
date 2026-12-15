import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import Layout from "../components/Layout";
import { api } from "../lib/api";

export default function Register() {
  const router = useRouter();
  const [form, setForm] = useState({ email: "", username: "", password: "" });
  const [error, setError] = useState("");

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError("");
    try {
      await api("/auth/register", { method: "POST", body: form });
      router.push("/login?registered=1");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Layout title="Daftar">
      <form
        onSubmit={submit}
        style={{ display: "grid", gap: 12, maxWidth: 360 }}
      >
        <input
          placeholder="Email"
          type="email"
          value={form.email}
          onChange={set("email")}
          required
        />
        <input
          placeholder="Username"
          value={form.username}
          onChange={set("username")}
          required
        />
        <input
          placeholder="Password (min 8)"
          type="password"
          value={form.password}
          onChange={set("password")}
          required
        />
        <button type="submit">Daftar</button>
        {error && <p style={{ color: "crimson" }}>{error}</p>}
      </form>
      <p>
        Sudah punya akun? <Link href="/login">Login</Link>
      </p>
    </Layout>
  );
}
