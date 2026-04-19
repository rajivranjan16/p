import { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Alert,
  Platform,
  ScrollView,
  TextInput,
  Modal,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";

type Step = 1 | 2 | 3 | 4;

export default function WorkflowScreen() {
  const params = useLocalSearchParams<{
    vehicle_id: string;
    log_id: string;
    plate: string;
    make: string;
    model: string;
    spot: string;
    society: string;
    customer: string;
    color: string;
  }>();
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [beforePhoto, setBeforePhoto] = useState<string | null>(null);
  const [afterPhoto, setAfterPhoto] = useState<string | null>(null);
  const [logId, setLogId] = useState<string>(params.log_id || "");
  const [loading, setLoading] = useState(false);
  const [damageOpen, setDamageOpen] = useState(false);
  const [damagePhoto, setDamagePhoto] = useState<string | null>(null);
  const [damageNote, setDamageNote] = useState("");
  const [custRating, setCustRating] = useState(5);
  const [custNote, setCustNote] = useState("");
  const [custRated, setCustRated] = useState(false);

  async function capture(kind: "before" | "after" | "damage") {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission needed", "Camera permission is required to proceed.");
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.5,
      base64: true,
      allowsEditing: false,
    });
    if (res.canceled || !res.assets?.[0]?.base64) return;
    const dataUri = `data:image/jpeg;base64,${res.assets[0].base64}`;
    if (kind === "before") setBeforePhoto(dataUri);
    if (kind === "after") setAfterPhoto(dataUri);
    if (kind === "damage") setDamagePhoto(dataUri);
  }

  async function startWash() {
    if (!beforePhoto) return;
    setLoading(true);
    try {
      const { data } = await api.post("/wash-logs/start", {
        vehicle_id: params.vehicle_id,
        before_photo: beforePhoto,
      });
      setLogId(data.id);
      setStep(3);
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setLoading(false);
    }
  }

  async function completeWash() {
    if (!afterPhoto || !logId) return;
    setLoading(true);
    try {
      await api.post("/wash-logs/complete", { log_id: logId, after_photo: afterPhoto });
      setStep(4);
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setLoading(false);
    }
  }

  async function submitCustomerRating() {
    if (!logId) return;
    try {
      await api.post("/worker/rate-customer", {
        log_id: logId,
        rating: custRating,
        note: custNote,
      });
      setCustRated(true);
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    }
  }

  async function submitDamage() {
    if (!damagePhoto || !damageNote) {
      Alert.alert("Missing", "Add a photo and note to flag damage.");
      return;
    }
    try {
      await api.post("/damage-reports", {
        vehicle_id: params.vehicle_id,
        photo: damagePhoto,
        note: damageNote,
      });
      setDamageOpen(false);
      setDamagePhoto(null);
      setDamageNote("");
      Alert.alert("Logged", "Damage report saved.");
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Wash workflow</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.stepper}>
        {[1, 2, 3, 4].map((s) => (
          <View
            key={s}
            style={[
              styles.stepDot,
              step >= (s as Step) && { backgroundColor: colors.textPrimary },
            ]}
          />
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.carBox}>
          <Text style={styles.plate}>{params.plate}</Text>
          <Text style={styles.carMeta}>{params.color} {params.make} {params.model}</Text>
          <Text style={styles.carSub}>{params.society} · {params.spot} · {params.customer}</Text>
        </View>

        {step === 1 && (
          <>
            <Text style={styles.stepLabel}>STEP 1 OF 4</Text>
            <Text style={styles.stepTitle}>Take the BEFORE photo</Text>
            <Text style={styles.stepDesc}>Open the camera and take a clear photo of the car before washing.</Text>

            {beforePhoto ? (
              <Image source={{ uri: beforePhoto }} style={styles.preview} />
            ) : (
              <TouchableOpacity style={styles.cameraBtn} onPress={() => capture("before")} testID="worker-camera-before">
                <Ionicons name="camera" size={48} color="#fff" />
                <Text style={styles.cameraBtnText}>Open camera</Text>
              </TouchableOpacity>
            )}

            {beforePhoto && (
              <View style={{ gap: spacing.sm }}>
                <TouchableOpacity style={styles.secondaryBtn} onPress={() => capture("before")}>
                  <Ionicons name="refresh" size={18} color={colors.textPrimary} />
                  <Text style={styles.secondaryBtnText}>Retake</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.primaryBtn} onPress={startWash} disabled={loading} testID="start-wash-btn">
                  {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Start wash →</Text>}
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity style={styles.damageLink} onPress={() => setDamageOpen(true)} testID="worker-damage-report">
              <Ionicons name="warning-outline" size={16} color={colors.warning} />
              <Text style={styles.damageLinkText}>Flag pre-existing damage</Text>
            </TouchableOpacity>
          </>
        )}

        {step === 3 && (
          <>
            <Text style={styles.stepLabel}>STEP 2 OF 4</Text>
            <Text style={styles.stepTitle}>Wash in progress</Text>
            <Text style={styles.stepDesc}>Complete the full wash: rinse, soap, wheel clean, wipe dry.</Text>

            <View style={styles.activeBox}>
              <ActivityIndicator color={colors.brand} size="large" />
              <Text style={styles.activeText}>Washing…</Text>
            </View>

            <Text style={styles.stepLabel}>STEP 3 OF 4</Text>
            <Text style={styles.stepTitle}>Take the AFTER photo</Text>

            {afterPhoto ? (
              <Image source={{ uri: afterPhoto }} style={styles.preview} />
            ) : (
              <TouchableOpacity style={[styles.cameraBtn, { backgroundColor: colors.brand }]} onPress={() => capture("after")} testID="worker-camera-after">
                <Ionicons name="camera" size={48} color="#fff" />
                <Text style={styles.cameraBtnText}>Open camera</Text>
              </TouchableOpacity>
            )}

            {afterPhoto && (
              <View style={{ gap: spacing.sm }}>
                <TouchableOpacity style={styles.secondaryBtn} onPress={() => capture("after")}>
                  <Ionicons name="refresh" size={18} color={colors.textPrimary} />
                  <Text style={styles.secondaryBtnText}>Retake</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.primaryBtn} onPress={completeWash} disabled={loading} testID="complete-wash-btn">
                  {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Mark complete ✓</Text>}
                </TouchableOpacity>
              </View>
            )}
          </>
        )}

        {step === 4 && (
          <View style={styles.doneBox}>
            <View style={styles.doneIcon}>
              <Ionicons name="checkmark" size={64} color="#fff" />
            </View>
            <Text style={styles.doneTitle}>Wash complete!</Text>
            <Text style={styles.doneSub}>Customer notified with proof.</Text>

            {/* Rate-the-customer card (admin-only visibility) */}
            <View style={styles.rateCard}>
              <Text style={styles.rateTitle}>Rate this customer</Text>
              <Text style={styles.rateSub}>Only visible to admin · helps flag tough jobs.</Text>
              {custRated ? (
                <View style={styles.ratedBox}>
                  <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                  <Text style={styles.ratedText}>Rating submitted</Text>
                </View>
              ) : (
                <>
                  <View style={styles.starsRow}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <TouchableOpacity key={n} onPress={() => setCustRating(n)} testID={`rate-cust-${n}`}>
                        <Ionicons name={n <= custRating ? "star" : "star-outline"} size={34} color={n <= custRating ? "#F59E0B" : colors.textSecondary} />
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    style={styles.noteInput}
                    value={custNote}
                    onChangeText={setCustNote}
                    placeholder="Note for admin (optional)"
                    placeholderTextColor={colors.textSecondary}
                    multiline
                  />
                  <TouchableOpacity style={styles.rateBtn} onPress={submitCustomerRating} testID="submit-customer-rating">
                    <Text style={styles.rateBtnText}>Submit rating</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>

            <TouchableOpacity style={styles.primaryBtn} onPress={() => router.replace("/worker/roster")}>
              <Text style={styles.primaryBtnText}>Back to roster</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <Modal visible={damageOpen} transparent animationType="slide" onRequestClose={() => setDamageOpen(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.handle} />
            <Text style={styles.modalTitle}>Flag damage</Text>
            <Text style={{ color: colors.textSecondary, marginBottom: spacing.sm }}>Photograph pre-existing scratches or dents to avoid liability.</Text>
            {damagePhoto ? (
              <Image source={{ uri: damagePhoto }} style={styles.previewSm} />
            ) : (
              <TouchableOpacity style={[styles.cameraBtn, { minHeight: 180 }]} onPress={() => capture("damage")}>
                <Ionicons name="camera" size={36} color="#fff" />
                <Text style={styles.cameraBtnText}>Capture damage</Text>
              </TouchableOpacity>
            )}
            <TextInput
              style={styles.input}
              value={damageNote}
              onChangeText={setDamageNote}
              placeholder="Describe location & severity"
              placeholderTextColor={colors.textSecondary}
              multiline
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={submitDamage}>
              <Text style={styles.primaryBtnText}>Submit report</Text>
            </TouchableOpacity>
            <TouchableOpacity style={{ alignItems: "center", padding: spacing.sm }} onPress={() => setDamageOpen(false)}>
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
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  headerTitle: { fontSize: 16, fontWeight: "800", color: colors.textPrimary },
  stepper: { flexDirection: "row", gap: 8, paddingHorizontal: spacing.lg, marginBottom: spacing.sm },
  stepDot: { flex: 1, height: 5, borderRadius: 3, backgroundColor: colors.bgTertiary },
  content: { padding: spacing.lg, paddingBottom: 60, gap: spacing.md },
  carBox: { backgroundColor: colors.bgSecondary, borderRadius: radius.xl, padding: spacing.lg, alignItems: "center" },
  plate: {
    fontSize: 32,
    fontWeight: "900",
    letterSpacing: 6,
    color: colors.textPrimary,
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }),
  },
  carMeta: { fontSize: 15, fontWeight: "800", color: colors.textPrimary, marginTop: 6 },
  carSub: { fontSize: 12, color: colors.textSecondary, marginTop: 4 },
  stepLabel: { fontSize: 11, fontWeight: "900", letterSpacing: 2, color: colors.brand, marginTop: spacing.md },
  stepTitle: { fontSize: 28, fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.5 },
  stepDesc: { fontSize: 14, color: colors.textSecondary, lineHeight: 20 },
  cameraBtn: {
    backgroundColor: colors.textPrimary,
    borderRadius: radius.xl,
    minHeight: 260,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    padding: spacing.xl,
  },
  cameraBtnText: { color: "#fff", fontSize: 18, fontWeight: "800" },
  preview: { width: "100%", aspectRatio: 4 / 3, borderRadius: radius.xl, backgroundColor: colors.bgSecondary },
  previewSm: { width: "100%", height: 180, borderRadius: radius.lg, backgroundColor: colors.bgSecondary },
  primaryBtn: { backgroundColor: colors.textPrimary, padding: spacing.md + 2, borderRadius: radius.lg, alignItems: "center" },
  primaryBtnText: { color: "#fff", fontSize: 17, fontWeight: "800" },
  secondaryBtn: {
    flexDirection: "row",
    gap: spacing.xs,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  secondaryBtnText: { color: colors.textPrimary, fontWeight: "800" },
  damageLink: { flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", padding: spacing.md },
  damageLinkText: { color: colors.warning, fontWeight: "700" },
  activeBox: { backgroundColor: colors.brandLight, borderRadius: radius.xl, padding: spacing.xl, alignItems: "center", gap: spacing.sm },
  activeText: { color: colors.brand, fontWeight: "800", fontSize: 16 },
  doneBox: { alignItems: "center", padding: spacing.xl, gap: spacing.md },
  doneIcon: { width: 100, height: 100, borderRadius: 50, backgroundColor: colors.success, alignItems: "center", justifyContent: "center" },
  doneTitle: { fontSize: 28, fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.5 },
  doneSub: { color: colors.textSecondary, marginBottom: spacing.md },
  rateCard: { width: "100%", backgroundColor: colors.bgSecondary, borderRadius: radius.xl, padding: spacing.lg, gap: 10 },
  rateTitle: { fontSize: 18, fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.2 },
  rateSub: { fontSize: 12, color: colors.textSecondary, marginBottom: 6 },
  starsRow: { flexDirection: "row", justifyContent: "center", gap: 6, marginVertical: 6 },
  noteInput: { backgroundColor: "#fff", borderRadius: radius.md, padding: spacing.md, minHeight: 56, fontSize: 14, color: colors.textPrimary, textAlignVertical: "top" },
  rateBtn: { backgroundColor: colors.textPrimary, padding: 12, borderRadius: radius.md, alignItems: "center" },
  rateBtnText: { color: "#fff", fontWeight: "800" },
  ratedBox: { flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", paddingVertical: 8 },
  ratedText: { color: colors.success, fontWeight: "800" },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.lg, gap: spacing.md },
  handle: { width: 48, height: 5, backgroundColor: colors.bgTertiary, borderRadius: 999, alignSelf: "center" },
  modalTitle: { fontSize: 24, fontWeight: "900", color: colors.textPrimary },
  input: {
    backgroundColor: colors.bgSecondary,
    borderRadius: radius.lg,
    padding: spacing.md,
    minHeight: 60,
    textAlignVertical: "top",
    fontSize: 15,
    color: colors.textPrimary,
  },
});
