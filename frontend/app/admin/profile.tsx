import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useAuth } from "../../src/lib/auth";
import { colors, radius, spacing } from "../../src/lib/theme";

export default function AdminProfile() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  async function logout() {
    await signOut();
    router.replace("/login");
  }
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.kicker}>ADMIN</Text>
        <Text style={styles.h1}>{user?.name}</Text>
        <Text style={styles.sub}>{user?.phone}</Text>
        <TouchableOpacity style={styles.logoutBtn} onPress={logout} testID="logout-btn">
          <Ionicons name="log-out-outline" size={18} color={colors.error} />
          <Text style={styles.logoutText}>Sign out</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, gap: spacing.md },
  kicker: { fontSize: 11, fontWeight: "900", letterSpacing: 2, color: colors.textSecondary },
  h1: { fontSize: 38, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1, marginTop: 4 },
  sub: { color: colors.textSecondary, fontSize: 15, marginBottom: spacing.md },
  logoutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.errorBg, marginTop: spacing.md },
  logoutText: { color: colors.error, fontWeight: "800", fontSize: 15 },
});
