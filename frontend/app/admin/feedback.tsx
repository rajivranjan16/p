import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Modal, TextInput, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";

interface FB {
  id: string;
  rating: number;
  comment?: string;
  special_request?: string;
  admin_reply?: string | null;
  created_at: string;
  customer?: { name?: string; phone?: string };
  worker?: { name?: string; phone?: string };
}

export default function AdminFeedback() {
  const router = useRouter();
  const [items, setItems] = useState<FB[]>([]);
  const [filter, setFilter] = useState<"all" | "unreplied" | "low">("all");
  const [replyFor, setReplyFor] = useState<FB | null>(null);
  const [reply, setReply] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    try {
      const { data } = await api.get<FB[]>("/admin/feedback");
      setItems(data);
    } catch {}
  }

  useFocusEffect(useCallback(() => { load(); }, []));

  async function sendReply() {
    if (!replyFor || !reply.trim()) return;
    setSaving(true);
    try {
      await api.patch(`/admin/feedback/${replyFor.id}/reply`, { reply });
      setReplyFor(null);
      setReply("");
      await load();
      Alert.alert("Reply sent");
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setSaving(false);
    }
  }

  const filtered = items.filter((i) => {
    if (filter === "unreplied") return !i.admin_reply;
    if (filter === "low") return i.rating <= 2;
    return true;
  });

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.topTitle}>Feedback inbox</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.filters}>
        {(["all", "unreplied", "low"] as const).map((f) => (
          <TouchableOpacity key={f} style={[styles.chip, filter === f && styles.chipActive]} onPress={() => setFilter(f)}>
            <Text style={[styles.chipText, filter === f && { color: "#fff" }]}>
              {f === "all" ? "All" : f === "unreplied" ? "Unreplied" : "Low rating"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {filtered.length === 0 && <Text style={styles.empty}>No feedback yet.</Text>}
        {filtered.map((f) => (
          <View key={f.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={styles.starRow}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Ionicons key={n} name={n <= f.rating ? "star" : "star-outline"} size={18} color={n <= f.rating ? "#F59E0B" : colors.border} />
                ))}
                <Text style={styles.ratingText}>{f.rating}/5</Text>
              </View>
              <Text style={styles.date}>{new Date(f.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</Text>
            </View>
            <Text style={styles.customer}>
              {f.customer?.name || "Customer"} → Worker {f.worker?.name || "—"}
            </Text>
            {!!f.comment && <Text style={styles.body}>“{f.comment}”</Text>}
            {!!f.special_request && (
              <View style={styles.reqBox}>
                <Ionicons name="bookmark" size={14} color={colors.brand} />
                <Text style={styles.reqText}>Request: {f.special_request}</Text>
              </View>
            )}
            {f.admin_reply ? (
              <View style={styles.replyBox}>
                <Text style={styles.replyLabel}>Your reply</Text>
                <Text style={styles.replyText}>{f.admin_reply}</Text>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.replyBtn}
                onPress={() => {
                  setReplyFor(f);
                  setReply("");
                }}
                testID="feedback-reply-btn"
              >
                <Ionicons name="chatbubble-ellipses-outline" size={16} color={colors.brand} />
                <Text style={styles.replyBtnText}>Reply</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
      </ScrollView>

      <Modal visible={!!replyFor} transparent animationType="slide" onRequestClose={() => setReplyFor(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.handle} />
            <Text style={styles.modalTitle}>Reply to {replyFor?.customer?.name}</Text>
            <TextInput
              style={styles.input}
              value={reply}
              onChangeText={setReply}
              placeholder="Your reply…"
              placeholderTextColor={colors.textSecondary}
              multiline
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={sendReply} disabled={saving} testID="feedback-reply-submit">
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Send reply</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setReplyFor(null)} style={{ alignItems: "center", padding: 10 }}>
              <Text style={{ color: colors.textSecondary, fontWeight: "700" }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  topTitle: { fontSize: 18, fontWeight: "900", color: colors.textPrimary },
  filters: { flexDirection: "row", gap: 8, paddingHorizontal: spacing.lg, marginBottom: spacing.sm },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.full, borderWidth: 1.5, borderColor: colors.border },
  chipActive: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  chipText: { fontWeight: "800", color: colors.textPrimary, fontSize: 13 },
  scroll: { padding: spacing.lg, paddingBottom: 80, gap: spacing.sm },
  empty: { color: colors.textSecondary, textAlign: "center", padding: spacing.xl },
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, padding: spacing.md, gap: 6 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  starRow: { flexDirection: "row", gap: 2, alignItems: "center" },
  ratingText: { marginLeft: 6, fontWeight: "900", color: colors.textPrimary, fontSize: 13 },
  date: { fontSize: 11, color: colors.textSecondary, fontWeight: "800" },
  customer: { fontSize: 14, fontWeight: "800", color: colors.textPrimary, marginTop: 2 },
  body: { fontSize: 14, color: colors.textSecondary, fontStyle: "italic", marginTop: 4 },
  reqBox: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.brandLight, padding: 8, borderRadius: radius.md, marginTop: 4 },
  reqText: { fontSize: 12, color: colors.brand, fontWeight: "700", flex: 1 },
  replyBox: { backgroundColor: colors.bgSecondary, padding: 10, borderRadius: radius.md, marginTop: 6 },
  replyLabel: { fontSize: 10, fontWeight: "900", letterSpacing: 1.5, color: colors.textSecondary, textTransform: "uppercase" },
  replyText: { fontSize: 13, color: colors.textPrimary, marginTop: 2 },
  replyBtn: { flexDirection: "row", alignSelf: "flex-start", alignItems: "center", gap: 6, backgroundColor: colors.brandLight, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md, marginTop: 6 },
  replyBtnText: { color: colors.brand, fontWeight: "800", fontSize: 13 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.lg, gap: spacing.md },
  handle: { width: 48, height: 5, backgroundColor: colors.bgTertiary, borderRadius: 999, alignSelf: "center" },
  modalTitle: { fontSize: 20, fontWeight: "900", color: colors.textPrimary },
  input: { backgroundColor: colors.bgSecondary, borderRadius: radius.lg, padding: spacing.md, minHeight: 100, fontSize: 15, color: colors.textPrimary, textAlignVertical: "top" },
  primaryBtn: { backgroundColor: colors.textPrimary, padding: 14, borderRadius: radius.lg, alignItems: "center" },
  primaryBtnText: { color: "#fff", fontWeight: "800", fontSize: 16 },
});
