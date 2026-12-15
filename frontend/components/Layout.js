import Link from "next/link";
import { useRouter } from "next/router";
import { api } from "../lib/api";

export default function Layout({ user, title, children }) {
  const router = useRouter();

  async function logout() {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch (e) {}
    router.replace("/login");
  }

  return (
    <div
      style={{
        fontFamily: "sans-serif",
        maxWidth: 820,
        margin: "0 auto",
        padding: 24,
      }}
    >
      {user && (
        <nav
          style={{
            display: "flex",
            gap: 16,
            alignItems: "center",
            marginBottom: 24,
          }}
        >
          <Link href="/profile">Profil</Link>
          {user.role === "admin" && (
            <Link href="/admin/users">Daftar User</Link>
          )}
          <span style={{ marginLeft: "auto" }}>
            {user.username} ({user.role})
          </span>
          <button onClick={logout}>Logout</button>
        </nav>
      )}
      <h1>{title}</h1>
      {children}
    </div>
  );
}
