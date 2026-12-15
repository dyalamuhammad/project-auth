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

  async function submit(e) {
    e.preventDefault();
    setError("");
    try {
      await api("/auth/login", { method: "POST", body: { login, password } });
      router.push("/profile");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Layout title="Login">
      {router.query.registered && (
        <p style={{ color: "green" }}>Pendaftaran berhasil, silakan login.</p>
      )}
      <form
        onSubmit={submit}
        style={{ display: "grid", gap: 12, maxWidth: 360 }}
      >
        <input
          placeholder="Email atau username"
          value={login}
          onChange={(e) => setLogin(e.target.value)}
          required
        />
        <input
          placeholder="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button type="submit">Login</button>
        {error && <p style={{ color: "crimson" }}>{error}</p>}
      </form>
      <p>
        Belum punya akun? <Link href="/register">Daftar</Link>
      </p>
    </Layout>
  );
}
