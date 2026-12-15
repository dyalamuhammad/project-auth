import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { api } from "./api";

// Mengambil user login. Kalau belum login, redirect ke /login.
export default function useUser({ adminOnly = false } = {}) {
  const router = useRouter();
  const [user, setUser] = useState(null);

  useEffect(() => {
    api("/me")
      .then((u) => {
        if (adminOnly && u.role !== "admin") {
          router.replace("/profile");
          return;
        }
        setUser(u);
      })
      .catch(() => router.replace("/login"));
  }, []);

  return user;
}
