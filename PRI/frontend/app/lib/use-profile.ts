"use client";

import { useEffect, useState } from "react";
import { fetchProfile, Profile } from "./profile-client";

/** Loads the logged-in user's profile once `enabled` is true. */
export function useProfile(enabled: boolean) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let active = true;

    fetchProfile()
      .then((loaded) => {
        if (active) setProfile(loaded);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [enabled, attempt]);

  function retry() {
    setFailed(false);
    setAttempt((value) => value + 1);
  }

  return { profile, failed, retry };
}