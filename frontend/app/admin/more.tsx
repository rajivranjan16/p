import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../../src/lib/auth";
import { colors, radius, spacing } from "../../src/lib/theme";

export default function More() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  async function logout() { await signOut(); router.replace("/login"); }
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.kicker}>ADMIN · {user?.name}</Text>
        <Text style={styles.h1}>More</Text>

        <View style={styles.card}>
          <Row icon="git-network-outline" label="Assign by society" onPress={() => router.push("/admin/assign")} />
          <Row icon="chatbubbles-outline" label="Feedback inbox" onPress={() => router.push("/admin/feedback")} />
          <Row icon="star-outline" label="Ratings" onPress={() => router.push("/admin/ratings")} />
          <Row icon="cash-outline" label="Pricing" onPress={() => router.push("/admin/pricing")} />
          <Row icon="alert-circle-outline" label="Complaints" onPress={() => router.push("/admin/complaints")} />
          <Row icon="warning-outline" label="Disputes (low ratings)" onPress={() => router.push("/admin/disputes")} last />
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={logout} testID="logout-btn">
          <Ionicons name="log-out-outline" size={18} color={colors.error} />
          <Text style={styles.logoutText}>Sign out</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
function Row({ icon, label, onPress, last }: { icon: any; label: string; onPress: () => void; last?: boolean }) {
  return (
    <TouchableOpacity style={[styles.row, !last && styles.rowDivider]} onPress={onPress}>
      <Ionicons name={icon} size={22} color={colors.textPrimary} />
      <Text style={styles.rowLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </TouchableOpacity>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: 120 },
  kicker: { fontSize: 11, fontWeight: "900", letterSpacing: 2, color: colors.textSecondary },
  h1: { fontSize: 36, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1, marginTop: 4, marginBottom: spacing.md },
  card: { backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", padding: spacing.md, gap: spacing.md },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  rowLabel: { flex: 1, fontSize: 15, fontWeight: "700", color: colors.textPrimary },
  logoutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.errorBg, marginTop: spacing.md },
  logoutText: { color: colors.error, fontWeight: "800", fontSize: 15 },
});
