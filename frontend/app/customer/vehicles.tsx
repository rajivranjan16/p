import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Platform, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";

interface Vehicle {
  id: string;
  make: string;
  model: string;
  license_plate: string;
  society: string;
  parking_spot: string;
  color: string;
  age_years?: number;
  initial_photos?: string[];
  declared_damage?: { photo: string; note: string }[];
}

export default function Vehicles() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const router = useRouter();

  async function load() {
    const { data } = await api.get<Vehicle[]>("/vehicles");
    setVehicles(data);
  }

  useFocusEffect(useCallback(() => { load(); }, []));

  async function remove(v: Vehicle) {
    Alert.alert("Remove vehicle", `Remove ${v.license_plate}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await api.delete(`/vehicles/${v.id}`);
          load();
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>GARAGE</Text>
            <Text style={styles.h1}>My vehicles</Text>
          </View>
          <TouchableOpacity style={styles.addBtn} onPress={() => router.push("/customer/addVehicle")} testID="add-vehicle-btn">
            <Ionicons name="add" size={20} color="#fff" />
            <Text style={styles.addText}>Add</Text>
          </TouchableOpacity>
        </View>

        {vehicles.length === 0 && (
          <View style={styles.empty}>
            <Ionicons name="car-outline" size={48} color={colors.textSecondary} />
            <Text style={styles.emptyText}>No vehicles yet. Add one to get started.</Text>
          </View>
        )}

        {vehicles.map((v) => (
          <View key={v.id} style={styles.card}>
            <View style={styles.cardTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.carName}>{v.color} {v.make} {v.model}</Text>
                <Text style={styles.plate}>{v.license_plate}</Text>
                <Text style={styles.meta}>{v.society} · {v.parking_spot} · {v.age_years || 0}yr old</Text>
              </View>
              <TouchableOpacity onPress={() => remove(v)} hitSlop={10}>
                <Ionicons name="trash-outline" size={20} color={colors.error} />
              </TouchableOpacity>
            </View>
            {v.initial_photos && v.initial_photos.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginTop: 8 }}>
                {v.initial_photos.map((p, i) => (
                  <Image key={i} source={{ uri: p }} style={styles.thumb} />
                ))}
              </ScrollView>
            )}
            {v.declared_damage && v.declared_damage.length > 0 && (
              <View style={styles.damageBadge}>
                <Ionicons name="warning" size={14} color="#854D0E" />
                <Text style={styles.damageText}>{v.declared_damage.length} pre-existing issue{v.declared_damage.length > 1 ? "s" : ""} declared</Text>
              </View>
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 120, gap: spacing.md },
  headerRow: { flexDirection: "row", alignItems: "flex-end", gap: spacing.md },
  kicker: { fontSize: 11, fontWeight: "900", letterSpacing: 2, color: colors.textSecondary },
  h1: { fontSize: 38, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1, marginTop: 4 },
  addBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.textPrimary, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.lg },
  addText: { color: "#fff", fontWeight: "800", fontSize: 14 },
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, padding: spacing.md, backgroundColor: "#fff" },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  carName: { fontSize: 16, fontWeight: "900", color: colors.textPrimary },
  plate: { fontSize: 22, fontWeight: "900", letterSpacing: 3, color: colors.textPrimary, marginTop: 4, fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }) },
  meta: { fontSize: 13, color: colors.textSecondary, marginTop: 4 },
  thumb: { width: 80, height: 60, borderRadius: radius.md, backgroundColor: colors.bgSecondary },
  damageBadge: { flexDirection: "row", gap: 6, alignItems: "center", alignSelf: "flex-start", backgroundColor: colors.warningBg, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.full, marginTop: 8 },
  damageText: { fontSize: 11, fontWeight: "800", color: "#854D0E" },
  empty: { padding: spacing.xxl, alignItems: "center", gap: spacing.sm },
  emptyText: { color: colors.textSecondary, textAlign: "center" },
});
