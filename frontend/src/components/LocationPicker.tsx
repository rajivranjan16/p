import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Platform, TextInput, ActivityIndicator, Linking } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { colors, radius, spacing } from "../lib/theme";

// Lazy-require native map to avoid breaking web bundle
let MapView: any = null;
let Marker: any = null;
let UrlTile: any = null;
if (Platform.OS !== "web") {
  try {
    const Maps = require("react-native-maps");
    MapView = Maps.default;
    Marker = Maps.Marker;
    UrlTile = Maps.UrlTile;
  } catch {}
}

export interface LocationPickerProps {
  value?: { lat?: number | null; lng?: number | null } | null;
  onChange: (coords: { lat: number; lng: number }) => void;
  height?: number;
  compact?: boolean;
}

export function LocationPicker({ value, onChange, height = 220, compact }: LocationPickerProps) {
  const [loading, setLoading] = useState(false);
  const [region, setRegion] = useState({
    latitude: value?.lat ?? 28.6139,
    longitude: value?.lng ?? 77.209,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  });
  const [latStr, setLatStr] = useState(value?.lat != null ? String(value.lat) : "");
  const [lngStr, setLngStr] = useState(value?.lng != null ? String(value.lng) : "");

  useEffect(() => {
    if (value?.lat != null && value?.lng != null) {
      setRegion((r) => ({ ...r, latitude: value.lat!, longitude: value.lng! }));
      setLatStr(String(value.lat));
      setLngStr(String(value.lng));
    }
  }, [value?.lat, value?.lng]);

  async function useCurrent() {
    setLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setLoading(false);
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const lat = loc.coords.latitude;
      const lng = loc.coords.longitude;
      setRegion({ latitude: lat, longitude: lng, latitudeDelta: 0.01, longitudeDelta: 0.01 });
      setLatStr(String(lat));
      setLngStr(String(lng));
      onChange({ lat, lng });
    } catch {}
    setLoading(false);
  }

  function applyManual() {
    const la = parseFloat(latStr);
    const ln = parseFloat(lngStr);
    if (!Number.isFinite(la) || !Number.isFinite(ln)) return;
    setRegion({ latitude: la, longitude: ln, latitudeDelta: 0.01, longitudeDelta: 0.01 });
    onChange({ lat: la, lng: ln });
  }

  function openMaps() {
    const la = value?.lat ?? region.latitude;
    const ln = value?.lng ?? region.longitude;
    Linking.openURL(`https://www.google.com/maps?q=${la},${ln}`).catch(() => {});
  }

  return (
    <View style={styles.wrap}>
      {MapView && !compact ? (
        <View style={[styles.mapBox, { height }]}>
          <MapView
            style={{ flex: 1 }}
            initialRegion={region}
            region={region}
            onRegionChangeComplete={(r: any) => {
              setRegion(r);
              setLatStr(r.latitude.toFixed(6));
              setLngStr(r.longitude.toFixed(6));
              onChange({ lat: r.latitude, lng: r.longitude });
            }}
          >
            {UrlTile && (
              <UrlTile urlTemplate="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maximumZ={19} flipY={false} />
            )}
            {Marker && <Marker coordinate={{ latitude: region.latitude, longitude: region.longitude }} />}
          </MapView>
          <View style={styles.pinOverlay} pointerEvents="none">
            <Ionicons name="location" size={36} color={colors.brand} />
          </View>
        </View>
      ) : (
        <View style={styles.webFallback}>
          <Ionicons name="map" size={32} color={colors.textSecondary} />
          <Text style={styles.webHint}>
            {Platform.OS === "web"
              ? "Map preview available on mobile. Enter coordinates below or use current GPS."
              : "Enter coordinates or tap 'Use current location'."}
          </Text>
        </View>
      )}

      <View style={styles.coordRow}>
        <View style={styles.field}>
          <Text style={styles.label}>Latitude</Text>
          <TextInput
            style={styles.input}
            value={latStr}
            onChangeText={setLatStr}
            onBlur={applyManual}
            keyboardType="numbers-and-punctuation"
            placeholder="28.6139"
            placeholderTextColor={colors.textSecondary}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Longitude</Text>
          <TextInput
            style={styles.input}
            value={lngStr}
            onChangeText={setLngStr}
            onBlur={applyManual}
            keyboardType="numbers-and-punctuation"
            placeholder="77.2090"
            placeholderTextColor={colors.textSecondary}
          />
        </View>
      </View>

      <View style={styles.btnRow}>
        <TouchableOpacity style={styles.gpsBtn} onPress={useCurrent} disabled={loading} testID="use-current-location-btn">
          {loading ? <ActivityIndicator color="#fff" /> : <Ionicons name="locate" size={16} color="#fff" />}
          <Text style={styles.gpsText}>Use current location</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.openBtn} onPress={openMaps}>
          <Ionicons name="navigate" size={16} color={colors.textPrimary} />
          <Text style={styles.openText}>Open in Maps</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  mapBox: { borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.bgSecondary },
  pinOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 20, alignItems: "center", justifyContent: "center" },
  webFallback: { padding: spacing.lg, alignItems: "center", gap: 6, backgroundColor: colors.bgSecondary, borderRadius: radius.lg },
  webHint: { fontSize: 12, color: colors.textSecondary, textAlign: "center", lineHeight: 18 },
  coordRow: { flexDirection: "row", gap: 8 },
  field: { flex: 1 },
  label: { fontSize: 10, fontWeight: "900", letterSpacing: 1.5, color: colors.textSecondary, textTransform: "uppercase", marginBottom: 4 },
  input: { backgroundColor: colors.bgSecondary, padding: 12, borderRadius: radius.md, fontSize: 14, fontWeight: "700", color: colors.textPrimary },
  btnRow: { flexDirection: "row", gap: 8 },
  gpsBtn: { flex: 1, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", backgroundColor: colors.brand, padding: 12, borderRadius: radius.md },
  gpsText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  openBtn: { flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", backgroundColor: colors.bgSecondary, padding: 12, paddingHorizontal: 14, borderRadius: radius.md },
  openText: { color: colors.textPrimary, fontWeight: "800", fontSize: 13 },
});
