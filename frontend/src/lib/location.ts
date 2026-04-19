import { useEffect, useRef } from "react";
import * as Location from "expo-location";
import { AppState } from "react-native";
import { api } from "./api";

/**
 * Worker location tracker — foreground only (Expo Go compatible).
 * Pings backend every 30s while app is active. Safe on web (no-op).
 */
export function useWorkerLocationTracker(enabled: boolean) {
  const intervalRef = useRef<any>(null);
  const grantedRef = useRef(false);

  useEffect(() => {
    if (!enabled) return;

    async function ensurePermission() {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        grantedRef.current = status === "granted";
        return grantedRef.current;
      } catch {
        return false;
      }
    }

    async function ping() {
      if (!grantedRef.current) return;
      try {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        await api.post("/worker/location", {
          lat: loc.coords.latitude,
          lng: loc.coords.longitude,
          accuracy: loc.coords.accuracy,
        });
      } catch {}
    }

    ensurePermission().then((ok) => {
      if (!ok) return;
      ping();
      intervalRef.current = setInterval(ping, 30000);
    });

    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") ping();
    });

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      sub.remove();
    };
  }, [enabled]);
}
