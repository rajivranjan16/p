import { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";

interface Plan { code: string; name: string; price: number; wash_type: string; features: string[]; }
interface Sub { id: string; status: string; plan_code: string; amount: number; end_date: string; paused: boolean; paused_days: number; }

export default function SubscriptionScreen() {
  const [sub, setSub] = useState<Sub | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(false);
  const [pauseDays, setPauseDays] = useState(3);

  async function load() {
    try {
      const [s, p] = await Promise.all([api.get<Sub | null>("/subscriptions/me"), api.get<Plan[]>("/plans")]);
      setSub(s.data);
      setPlans(p.data);
    } catch {}
  }

  useFocusEffect(useCallback(() => { load(); }, []));

  async function pay(planCode?: string) {
    setLoading(true);
    try {
      await api.post("/subscriptions/pay", planCode ? { plan_code: planCode } : undefined);
      await load();
      Alert.alert("Success", "Payment successful. Subscription active.");
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setLoading(false);
    }
  }

  async function changePlan(code: string) {
    if (!sub) return;
    if (sub.plan_code === code) return;
    setLoading(true);
    try {
      await api.post("/subscriptions/change-plan", { plan_code: code });
      await load();
      Alert.alert("Plan updated", "Your new plan is active from today.");
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setLoading(false);
    }
  }

  async function pause() {
    setLoading(true);
    try {
      await api.patch("/subscriptions/pause", { days: pauseDays });
      await load();
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setLoading(false);
    }
  }

  async function resume() {
    setLoading(true);
    try {
      await api.patch("/subscriptions/resume");
      await load();
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setLoading(false);
    }
  }

  const daysLeft = sub ? Math.max(0, Math.round((new Date(sub.end_date).getTime() - Date.now()) / 86400000)) : 0;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.kicker}>MEMBERSHIP</Text>
        <Text style={styles.h1}>Your plan</Text>

        {sub && (
          <View style={styles.heroCard}>
            <View style={styles.heroRow}>
              <Text style={styles.planName}>{plans.find((p) => p.code === sub.plan_code)?.name?.toUpperCase() || "ACTIVE"}</Text>
              <View style={[styles.pill, { backgroundColor: sub.paused ? colors.warningBg : colors.successBg }]}>
                <Text style={[styles.pillText, { color: sub.paused ? "#854D0E" : "#065F46" }]}>{sub.paused ? "PAUSED" : "ACTIVE"}</Text>
              </View>
            </View>
            <Text style={styles.priceBig}>₹{sub.amount}<Text style={styles.priceSmall}>/mo</Text></Text>
            <View style={styles.metaRow}>
              <Meta label="Days left" value={String(daysLeft)} />
              <Meta label="Renews" value={new Date(sub.end_date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} />
              <Meta label="Paused total" value={`+${sub.paused_days}d`} />
            </View>
            <TouchableOpacity style={styles.payBtn} onPress={() => pay()} disabled={loading} testID="pay-subscription-btn">
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.payText}>Renew · ₹{sub.amount}</Text>}
            </TouchableOpacity>
          </View>
        )}

        <Text style={[styles.sectionTitle, { marginTop: spacing.lg }]}>Choose your plan</Text>
        {plans.map((p) => {
          const current = sub?.plan_code === p.code;
          return (
            <View key={p.code} style={[styles.planCard, current && styles.planCardActive]}>
              <View style={styles.planHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.planTitle}>{p.name}</Text>
                  <Text style={styles.planType}>{p.wash_type}</Text>
                </View>
                <Text style={styles.planPrice}>₹{p.price}<Text style={{ fontSize: 12, fontWeight: "700" }}>/mo</Text></Text>
              </View>
              {p.features.map((f, i) => (
                <View key={i} style={styles.feat}>
                  <Ionicons name="checkmark" size={16} color={colors.success} />
                  <Text style={styles.featText}>{f}</Text>
                </View>
              ))}
              {current ? (
                <View style={styles.currentBox}>
                  <Ionicons name="checkmark-circle" size={16} color={colors.brand} />
                  <Text style={styles.currentText}>Current plan</Text>
                </View>
              ) : sub ? (
                <TouchableOpacity style={styles.changeBtn} onPress={() => changePlan(p.code)} disabled={loading} testID={`choose-${p.code}`}>
                  <Text style={styles.changeBtnText}>{p.price > (sub?.amount || 0) ? "Upgrade" : "Downgrade"}</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity style={styles.changeBtn} onPress={() => pay(p.code)} disabled={loading}>
                  <Text style={styles.changeBtnText}>Subscribe · ₹{p.price}</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}

        {sub && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Vacation mode</Text>
            <Text style={styles.cardSub}>Pause washes up to 7 days. Paused days are added to the next cycle.</Text>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
              {[1, 3, 5, 7].map((d) => (
                <TouchableOpacity key={d} style={[styles.dayChip, pauseDays === d && styles.dayChipActive]} onPress={() => setPauseDays(d)}>
                  <Text style={[styles.dayChipText, pauseDays === d && { color: "#fff" }]}>{d}d</Text>
                </TouchableOpacity>
              ))}
            </View>
            {sub.paused ? (
              <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: colors.success }]} onPress={resume} disabled={loading} testID="resume-btn">
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Resume washes</Text>}
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.primaryBtn} onPress={pause} disabled={loading} testID="pause-btn">
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Pause for {pauseDays} day{pauseDays > 1 ? "s" : ""}</Text>}
              </TouchableOpacity>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.metaLabel}>{label}</Text>
      <Text style={styles.metaValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 120, gap: spacing.md },
  kicker: { fontSize: 11, fontWeight: "900", letterSpacing: 2, color: colors.textSecondary },
  h1: { fontSize: 38, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1, marginTop: 4, marginBottom: spacing.sm },
  heroCard: { backgroundColor: colors.surfaceInverse, borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
  heroRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  planName: { color: "#A1A1AA", fontSize: 12, fontWeight: "900", letterSpacing: 3 },
  priceBig: { color: "#fff", fontSize: 50, fontWeight: "900", letterSpacing: -2, marginTop: 4 },
  priceSmall: { fontSize: 18, color: "#A1A1AA", fontWeight: "700", letterSpacing: 0 },
  metaRow: { flexDirection: "row", marginTop: spacing.md, gap: spacing.sm },
  metaLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 1.5, color: "#71717A", textTransform: "uppercase" },
  metaValue: { fontSize: 16, fontWeight: "900", color: "#fff", marginTop: 2 },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full },
  pillText: { fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  payBtn: { backgroundColor: colors.brand, padding: spacing.md + 2, borderRadius: radius.lg, alignItems: "center", marginTop: spacing.md },
  payText: { color: "#fff", fontSize: 16, fontWeight: "800" },
  sectionTitle: { fontSize: 20, fontWeight: "900", color: colors.textPrimary },
  planCard: { borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.xl, padding: spacing.md, gap: 6 },
  planCardActive: { borderColor: colors.brand, backgroundColor: colors.brandLight },
  planHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  planTitle: { fontSize: 18, fontWeight: "900", color: colors.textPrimary },
  planType: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  planPrice: { fontSize: 22, fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.5 },
  feat: { flexDirection: "row", gap: 6, alignItems: "center" },
  featText: { color: colors.textPrimary, fontSize: 13, fontWeight: "600" },
  currentBox: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8, backgroundColor: colors.brandLight, padding: 10, borderRadius: radius.md },
  currentText: { color: colors.brand, fontWeight: "800", fontSize: 13 },
  changeBtn: { backgroundColor: colors.textPrimary, padding: 12, borderRadius: radius.lg, alignItems: "center", marginTop: 8 },
  changeBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },
  card: { backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, padding: spacing.lg, gap: 6 },
  cardSub: { fontSize: 13, color: colors.textSecondary, lineHeight: 18 },
  dayChip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.full, borderWidth: 1.5, borderColor: colors.border },
  dayChipActive: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  dayChipText: { fontWeight: "800", color: colors.textPrimary },
  primaryBtn: { backgroundColor: colors.textPrimary, padding: spacing.md + 2, borderRadius: radius.lg, alignItems: "center", marginTop: 12 },
  primaryBtnText: { color: "#fff", fontSize: 16, fontWeight: "800" },
});
