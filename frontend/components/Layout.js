import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { api } from "../lib/api";

function NavLink({ href, children }) {
  const { pathname } = useRouter();
  return (
    <Link
      href={href}
      className={`nav-link ${pathname === href ? "active" : ""}`}
    >
      {children}
    </Link>
  );
}

export default function Layout({ user, title, subtitle, variant, children }) {
  const router = useRouter();

  async function logout() {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch (e) {}
    router.replace("/login");
  }

  if (variant === "auth") {
    return (
      <>
        <Head>
          <title>{title} | Project Auth</title>
        </Head>
        <div className="auth-wrap">
          <div className="card auth-card">
            <div className="brand">🔐 Project Auth</div>
            <h1>{title}</h1>
            {subtitle && <p className="muted">{subtitle}</p>}
            {children}
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Head>
        <title>{title} | Project Auth</title>
      </Head>
      <header className="navbar">
        <div className="navbar-inner">
          <span className="brand">🔐 Project Auth</span>
          <NavLink href="/profile">Profil</NavLink>
          {user?.role === "admin" && (
            <NavLink href="/admin/users">Daftar User</NavLink>
          )}
          <div className="nav-user">
            <div className="avatar avatar-sm">{user?.username?.[0]}</div>
            <span>{user?.username}</span>
            <span className={`badge badge-${user?.role}`}>{user?.role}</span>
            <button className="btn btn-sm" onClick={logout}>
              Logout
            </button>
          </div>
        </div>
      </header>
      <main className="container">
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
        {children}
      </main>
    </>
  );
}
