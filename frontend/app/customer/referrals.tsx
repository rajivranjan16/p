import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, TextInput, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";

interface Ref { code: string; uses: number; credit: number; used_by: { redeemer_name: string }[]; }

export default function Referrals() {
  const router = useRouter();
  const [ref, setRef] = useState<Ref | null>(null);
  const [redeemCode, setRedeemCode] = useState("");

  async function load() {
    const { data } = await api.get("/referrals/mine");
    setRef(data);
  }

  useFocusEffect(useCallback(() => { load(); }, []));

  async function copy() {
    if (!ref) return;
    try {
      await Clipboard.setStringAsync(ref.code);
      Alert.alert("Copied!", `Code ${ref.code} copied to clipboard`);
    } catch {
      Alert.alert("Code", ref.code);
    }
  }

  async function redeem() {
    if (!redeemCode.trim()) return;
    try {
      const { data } = await api.post("/referrals/redeem", { code: redeemCode });
      Alert.alert("Redeemed!", `You got ₹${data.credit_awarded} off your next renewal.`);
      setRedeemCode("");
      load();
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.topTitle}>Refer & earn</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <View style={styles.emojiCircle}>
            <Ionicons name="gift" size={40} color="#fff" />
          </View>
          <Text style={styles.bigText}>Give ₹100, Get ₹100</Text>
          <Text style={styles.sub}>Share your code with a neighbour. You both get ₹100 off your next renewal when they subscribe.</Text>
        </View>

        <Text style={styles.label}>Your referral code</Text>
        <TouchableOpacity style={styles.codeCard} onPress={copy} testID="copy-code-btn">
          <Text style={styles.codeText}>{ref?.code || "—"}</Text>
          <View style={styles.copyBtn}>
            <Ionicons name="copy-outline" size={18} color="#fff" />
            <Text style={styles.copyText}>Copy</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statBig}>{ref?.uses ?? 0}</Text>
            <Text style={styles.statLabel}>Friends joined</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statBig, { color: colors.success }]}>₹{ref?.credit ?? 0}</Text>
            <Text style={styles.statLabel}>Credit earned</Text>
          </View>
        </View>

        <Text style={styles.label}>Have a code?</Text>
        <View style={styles.redeemRow}>
          <TextInput
            style={styles.input}
            value={redeemCode}
            onChangeText={(t) => setRedeemCode(t.toUpperCase())}
            placeholder="Enter code"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="characters"
          />
          <TouchableOpacity style={styles.redeemBtn} onPress={redeem} testID="redeem-code-btn">
            <Text style={styles.redeemText}>Redeem</Text>
          </TouchableOpacity>
        </View>

        {ref && ref.used_by && ref.used_by.length > 0 && (
          <>
            <Text style={styles.label}>Friends joined</Text>
            {ref.used_by.map((u, i) => (
              <View key={i} style={styles.friendRow}>
                <View style={styles.avatar}><Ionicons name="person" size={16} color="#fff" /></View>
                <Text style={styles.friendName}>{u.redeemer_name}</Text>
                <Text style={styles.friendCredit}>+₹100</Text>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  topTitle: { fontSize: 18, fontWeight: "900", color: colors.textPrimary },
  scroll: { padding: spacing.lg, paddingBottom: 80, gap: spacing.md },
  hero: { alignItems: "center", gap: 12, paddingVertical: 24 },
  emojiCircle: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  bigText: { fontSize: 30, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1, textAlign: "center" },
  sub: { fontSize: 14, color: colors.textSecondary, textAlign: "center", lineHeight: 20, paddingHorizontal: 20 },
  label: { fontSize: 11, fontWeight: "900", letterSpacing: 1.5, color: colors.textPrimary, marginTop: 16 },
  codeCard: { flexDirection: "row", alignItems: "center", backgroundColor: colors.textPrimary, padding: 18, borderRadius: radius.xl, gap: 10 },
  codeText: { flex: 1, color: "#fff", fontSize: 28, fontWeight: "900", letterSpacing: 6, fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }) },
  copyBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.brand, borderRadius: radius.md },
  copyText: { color: "#fff", fontWeight: "800" },
  statsRow: { flexDirection: "row", gap: 8 },
  statBox: { flex: 1, backgroundColor: colors.bgSecondary, padding: 16, borderRadius: radius.lg },
  statBig: { fontSize: 30, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1 },
  statLabel: { fontSize: 11, fontWeight: "800", color: colors.textSecondary, letterSpacing: 1, textTransform: "uppercase", marginTop: 4 },
  redeemRow: { flexDirection: "row", gap: 8 },
  input: { flex: 1, backgroundColor: colors.bgSecondary, padding: 14, borderRadius: radius.lg, fontSize: 15, fontWeight: "800", letterSpacing: 2, color: colors.textPrimary },
  redeemBtn: { backgroundColor: colors.brand, paddingHorizontal: 20, justifyContent: "center", borderRadius: radius.lg },
  redeemText: { color: "#fff", fontWeight: "800" },
  friendRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: radius.md, backgroundColor: colors.bgSecondary },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.textPrimary, alignItems: "center", justifyContent: "center" },
  friendName: { flex: 1, fontWeight: "700", color: colors.textPrimary },
  friendCredit: { fontWeight: "900", color: colors.success },
});
