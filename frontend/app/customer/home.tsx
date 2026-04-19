import { useCallback, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Image,
  TouchableOpacity,
  RefreshControl,
  Alert,
  TextInput,
  Modal,
  ActivityIndicator,
} from "react-native";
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
  parking_spot: string;
  society: string;
  color: string;
}
interface DailyLog {
  id: string;
  vehicle_id: string;
  status: "pending" | "in_progress" | "completed";
  before_photo?: string;
  after_photo?: string;
  completed_at?: string;
  has_feedback?: boolean;
}

export default function CustomerHome() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [feedbackFor, setFeedbackFor] = useState<DailyLog | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [specialRequest, setSpecialRequest] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [tipFor, setTipFor] = useState<DailyLog | null>(null);
  const [tipAmount, setTipAmount] = useState(50);
  const [tipsByLog, setTipsByLog] = useState<Record<string, any>>({});
  const router = useRouter();

  async function load() {
    try {
      const { data } = await api.get("/customer/today");
      setVehicles(data.vehicles);
      setLogs(data.logs);
      const completed = (data.logs || []).filter((l: DailyLog) => l.status === "completed");
      const tipResults = await Promise.all(
        completed.map((l: DailyLog) =>
          api.get(`/tips/for-log/${l.id}`).then((r) => [l.id, r.data]).catch(() => [l.id, null])
        )
      );
      const map: Record<string, any> = {};
      tipResults.forEach(([id, t]: any) => {
        if (t) map[id] = t;
      });
      setTipsByLog(map);
    } catch (e: any) {
      // eslint-disable-next-line no-console
      console.log("load error", e?.response?.data || e.message);
    }
  }

  useFocusEffect(
    useCallback(() => {
      load();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  function logFor(v: Vehicle) {
    return logs.find((l) => l.vehicle_id === v.id);
  }

  async function submitFeedback() {
    if (!feedbackFor) return;
    setSubmitting(true);
    try {
      await api.post("/feedback", {
        log_id: feedbackFor.id,
        rating,
        comment,
        special_request: specialRequest,
      });
      setFeedbackFor(null);
      setComment("");
      setSpecialRequest("");
      setRating(5);
      await load();
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function submitTip() {
    if (!tipFor) return;
    setSubmitting(true);
    try {
      await api.post("/tips", { log_id: tipFor.id, amount: tipAmount });
      setTipFor(null);
      setTipAmount(50);
      await load();
      Alert.alert("Thank you!", `₹${tipAmount} tip sent to your worker. 🙏`);
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.kicker}>
              TODAY · {new Date().toLocaleDateString("en-IN", { weekday: "long" })}
            </Text>
            <Text style={styles.h1}>Your wash</Text>
          </View>
        </View>

        {vehicles.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No vehicle added yet.</Text>
          </View>
        ) : (
          vehicles.map((v) => {
            const log = logFor(v);
            const status = log?.status || "pending";
            return (
              <View key={v.id} style={styles.card} testID="customer-dashboard-status">
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.carName}>
                      {v.make} {v.model}
                    </Text>
                    <Text style={styles.carMeta}>
                      {v.color} · {v.society} · {v.parking_spot}
                    </Text>
                    <Text style={styles.plate}>{v.license_plate}</Text>
                  </View>
                  <StatusPill status={status} />
                </View>

                {status === "completed" && log?.before_photo && log?.after_photo && (
                  <>
                    <View style={styles.grid}>
                      <Image source={{ uri: log.before_photo }} style={styles.gridImg} />
                      <Image source={{ uri: log.after_photo }} style={styles.gridImg} />
                    </View>
                    <View style={styles.gridLabels}>
                      <Text style={styles.gridLabel}>BEFORE</Text>
                      <Text style={styles.gridLabel}>AFTER</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.feedbackBtn}
                      onPress={() => router.push({ pathname: "/customer/booking", params: { log_id: log.id } })}
                      testID="view-booking-details"
                    >
                      <Ionicons name="document-text" size={18} color={colors.brand} />
                      <Text style={[styles.feedbackBtnText, { color: colors.brand }]}>View booking details</Text>
                    </TouchableOpacity>
                    {log.has_feedback ? (
                      <View style={styles.thanks} testID="feedback-submitted">
                        <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                        <Text style={styles.thanksText}>Feedback submitted · Thank you!</Text>
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={styles.feedbackBtn}
                        onPress={() => setFeedbackFor(log)}
                        testID="feedback-open-btn"
                      >
                        <Ionicons name="star" size={18} color="#F59E0B" />
                        <Text style={styles.feedbackBtnText}>Rate today's wash</Text>
                      </TouchableOpacity>
                    )}

                    {tipsByLog[log.id] ? (
                      <View style={styles.tipPaid}>
                        <Ionicons name="heart" size={16} color="#9333EA" />
                        <Text style={styles.tipPaidText}>
                          Tipped ₹{tipsByLog[log.id].amount} · Thank you!
                        </Text>
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={styles.tipBtn}
                        onPress={() => setTipFor(log)}
                        testID="tip-open-btn"
                      >
                        <Ionicons name="heart-outline" size={18} color="#9333EA" />
                        <Text style={styles.tipBtnText}>Tip your worker</Text>
                      </TouchableOpacity>
                    )}
                  </>
                )}

                {status === "in_progress" && (
                  <View style={styles.progressBox}>
                    <ActivityIndicator color={colors.brand} />
                    <Text style={styles.progressText}>Worker is washing your car now…</Text>
                  </View>
                )}

                {status === "pending" && (
                  <View style={styles.pendingBox}>
                    <Ionicons name="time-outline" size={18} color={colors.pending} />
                    <Text style={styles.pendingText}>
                      Scheduled for today · You'll see photos here once done.
                    </Text>
                  </View>
                )}
              </View>
            );
          })
        )}

        <View style={styles.proofCard}>
          <Text style={styles.proofTitle}>Proof of service, every day.</Text>
          <Text style={styles.proofBody}>
            Every wash is verified with timestamped before & after photos captured on-site.
          </Text>
        </View>
      </ScrollView>

      {/* Feedback modal */}
      <Modal
        visible={!!feedbackFor}
        transparent
        animationType="slide"
        onRequestClose={() => setFeedbackFor(null)}
      >
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.handle} />
            <Text style={styles.modalTitle}>Rate today's wash</Text>
            <View style={styles.stars}>
              {[1, 2, 3, 4, 5].map((n) => (
                <TouchableOpacity key={n} onPress={() => setRating(n)} testID={`star-${n}`}>
                  <Ionicons
                    name={n <= rating ? "star" : "star-outline"}
                    size={42}
                    color={n <= rating ? "#F59E0B" : colors.textSecondary}
                  />
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.commentInput}
              value={comment}
              onChangeText={setComment}
              placeholder="Anything to add? (optional)"
              placeholderTextColor={colors.textSecondary}
              multiline
            />
            <TextInput
              style={styles.commentInput}
              value={specialRequest}
              onChangeText={setSpecialRequest}
              placeholder="Special request for next wash (e.g., extra interior)"
              placeholderTextColor={colors.textSecondary}
              multiline
              testID="feedback-special-request"
            />
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={submitFeedback}
              disabled={submitting}
              testID="feedback-submit-btn"
            >
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Submit</Text>}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setFeedbackFor(null)}
              style={{ alignItems: "center", padding: spacing.sm }}
            >
              <Text style={{ color: colors.textSecondary, fontWeight: "600" }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Tip modal */}
      <Modal visible={!!tipFor} transparent animationType="slide" onRequestClose={() => setTipFor(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.handle} />
            <Text style={styles.modalTitle}>Tip your worker</Text>
            <Text style={{ color: colors.textSecondary, textAlign: "center" }}>
              Show some love for a great wash. 100% goes to your worker.
            </Text>
            <View style={styles.tipRow}>
              {[20, 50, 100, 200].map((amt) => (
                <TouchableOpacity
                  key={amt}
                  onPress={() => setTipAmount(amt)}
                  style={[styles.tipChip, tipAmount === amt && styles.tipChipActive]}
                  testID={`tip-${amt}`}
                >
                  <Text style={[styles.tipChipText, tipAmount === amt && { color: "#fff" }]}>₹{amt}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.commentInput}
              value={String(tipAmount)}
              onChangeText={(t) => setTipAmount(parseInt(t.replace(/\D/g, "") || "0", 10))}
              keyboardType="number-pad"
              placeholder="Custom ₹ amount"
              placeholderTextColor={colors.textSecondary}
            />
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: "#9333EA" }]}
              onPress={submitTip}
              disabled={submitting || tipAmount <= 0}
              testID="tip-submit-btn"
            >
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Send ₹{tipAmount} tip</Text>}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setTipFor(null)}
              style={{ alignItems: "center", padding: spacing.sm }}
            >
              <Text style={{ color: colors.textSecondary, fontWeight: "600" }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function StatusPill({ status }: { status: string }) {
  const cfg: any = {
    completed: { bg: colors.successBg, fg: "#065F46", label: "COMPLETED" },
    in_progress: { bg: colors.brandLight, fg: colors.brand, label: "IN PROGRESS" },
    pending: { bg: colors.pendingBg, fg: "#9A3412", label: "PENDING" },
  }[status] || { bg: colors.bgSecondary, fg: colors.textSecondary, label: status };
  return (
    <View style={[styles.pill, { backgroundColor: cfg.bg }]}>
      <Text style={[styles.pillText, { color: cfg.fg }]}>{cfg.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 120, gap: spacing.md },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: spacing.sm },
  kicker: { fontSize: 11, fontWeight: "900", letterSpacing: 2, color: colors.textSecondary },
  h1: { fontSize: 38, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1, marginTop: 4 },
  card: { backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, padding: spacing.lg },
  cardTop: { flexDirection: "row", gap: spacing.md, marginBottom: spacing.md, alignItems: "flex-start" },
  carName: { fontSize: 22, fontWeight: "900", color: colors.textPrimary },
  carMeta: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  plate: { marginTop: spacing.sm, fontSize: 18, fontWeight: "900", letterSpacing: 3, color: colors.textPrimary },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full },
  pillText: { fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  grid: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  gridImg: { flex: 1, aspectRatio: 4 / 3, borderRadius: radius.lg, backgroundColor: colors.bgSecondary },
  gridLabels: { flexDirection: "row", gap: spacing.sm, marginTop: 6 },
  gridLabel: { flex: 1, fontSize: 10, fontWeight: "900", letterSpacing: 2, color: colors.textSecondary, textAlign: "center" },
  feedbackBtn: { marginTop: spacing.md, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.md, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: spacing.sm },
  feedbackBtnText: { fontWeight: "800", color: colors.textPrimary },
  thanks: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: spacing.md, justifyContent: "center" },
  thanksText: { color: colors.success, fontWeight: "700" },
  progressBox: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, backgroundColor: colors.brandLight, borderRadius: radius.lg },
  progressText: { color: colors.brand, fontWeight: "700" },
  pendingBox: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md, backgroundColor: colors.pendingBg, borderRadius: radius.lg },
  pendingText: { color: "#9A3412", fontWeight: "600", flex: 1 },
  empty: { padding: spacing.xl, alignItems: "center" },
  emptyText: { color: colors.textSecondary },
  proofCard: { backgroundColor: colors.surfaceInverse, borderRadius: radius.xl, padding: spacing.lg },
  proofTitle: { color: "#fff", fontSize: 20, fontWeight: "900", letterSpacing: -0.5 },
  proofBody: { color: "#A1A1AA", marginTop: 6, lineHeight: 20 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.lg, gap: spacing.md },
  handle: { width: 48, height: 5, backgroundColor: colors.bgTertiary, borderRadius: 999, alignSelf: "center" },
  modalTitle: { fontSize: 24, fontWeight: "900", color: colors.textPrimary, textAlign: "center" },
  stars: { flexDirection: "row", justifyContent: "center", gap: spacing.sm },
  commentInput: { backgroundColor: colors.bgSecondary, borderRadius: radius.lg, padding: spacing.md, minHeight: 60, textAlignVertical: "top", fontSize: 15, color: colors.textPrimary },
  primaryBtn: { backgroundColor: colors.textPrimary, padding: spacing.md + 2, borderRadius: radius.lg, alignItems: "center" },
  primaryBtnText: { color: "#fff", fontSize: 16, fontWeight: "800" },
  tipBtn: { marginTop: spacing.sm, borderWidth: 1.5, borderColor: "#E9D5FF", backgroundColor: "#FAF5FF", borderRadius: radius.lg, padding: spacing.md, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: spacing.sm },
  tipBtnText: { color: "#7E22CE", fontWeight: "800" },
  tipPaid: { marginTop: spacing.sm, flexDirection: "row", alignItems: "center", gap: 6, justifyContent: "center", padding: 10, backgroundColor: "#FAF5FF", borderRadius: radius.md },
  tipPaidText: { color: "#7E22CE", fontWeight: "800" },
  tipRow: { flexDirection: "row", gap: 8 },
  tipChip: { flex: 1, paddingVertical: 14, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, alignItems: "center" },
  tipChipActive: { backgroundColor: "#9333EA", borderColor: "#9333EA" },
  tipChipText: { fontWeight: "900", fontSize: 15, color: colors.textPrimary },
});
