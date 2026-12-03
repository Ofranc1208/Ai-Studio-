"use client";

import { useEffect } from "react";
import { LAST_PROJECT_COOKIE } from "@/lib/projects/home";

/** Remembers the project you are in, so the home screen can offer "Continue". Renders nothing. */
export function RememberProject({ id }: { id: string }) {
  useEffect(() => {
    document.cookie = `${LAST_PROJECT_COOKIE}=${encodeURIComponent(id)}; path=/; max-age=31536000; SameSite=Lax`;
  }, [id]);
  return null;
}
