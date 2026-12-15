import { useEffect } from "react";
import { useRouter } from "next/router";
import { api } from "../lib/api";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    api("/me")
      .then(() => router.replace("/profile"))
      .catch(() => router.replace("/login"));
  }, []);

  return null;
}
