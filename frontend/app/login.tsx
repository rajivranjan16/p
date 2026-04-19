import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { api } from "../src/lib/api";
import { useAuth, Role } from "../src/lib/auth";
import { colors, radius, spacing } from "../src/lib/theme";

export default function Login() {
  const [step, setStep] = useState<"role" | "phone" | "otp">("role");
  const [role, setRole] = useState<Role>("customer");
  const [phone, setPhone] = useState("+91");
  const [otp, setOtp] = useState("");
  const [mockOtp, setMockOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { signIn } = useAuth();

  async function sendOtp() {
    if (phone.replace(/\D/g, "").length < 10) {
      Alert.alert("Invalid phone", "Enter a valid phone number with country code");
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post("/auth/send-otp", { phone, role });
      setMockOtp(data.mock_otp);
      setStep("otp");
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setLoading(false);
    }
  }

  async function verify() {
    if (otp.length !== 4) {
      Alert.alert("Invalid OTP", "Enter the 4-digit code");
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post("/auth/verify-otp", { phone, otp, role });
      await signIn(data.token, data.user);
      if (data.user.role === "customer") {
        router.replace(data.user.onboarded ? "/customer/home" : "/onboarding");
      } else if (data.user.role === "worker") {
        router.replace("/worker/roster");
      } else {
        router.replace("/admin/dashboard");
      }
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.brandTag} testID="app-brand-tag">SPARKLE</Text>
          <Text style={styles.h1}>Doorstep{"\n"}car wash.</Text>
          <Text style={styles.sub}>Daily washes. Delivered to your basement. ₹700/month.</Text>

          {step === "role" && (
            <View style={styles.section}>
              <Text style={styles.label}>Who are you?</Text>
              {(
                [
                  { k: "customer", t: "Customer", d: "Book daily car wash", tid: "role-selector-customer" },
                  { k: "worker", t: "Worker", d: "Wash cars on your route", tid: "role-selector-worker" },
                  { k: "admin", t: "Admin", d: "Manage operations", tid: "role-selector-admin" },
                ] as { k: Role; t: string; d: string; tid: string }[]
              ).map((r) => (
                <TouchableOpacity
                  key={r.k}
                  testID={r.tid}
                  onPress={() => setRole(r.k)}
                  style={[styles.roleCard, role === r.k && styles.roleCardActive]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.roleTitle, role === r.k && { color: colors.brand }]}>{r.t}</Text>
                    <Text style={styles.roleDesc}>{r.d}</Text>
                  </View>
                  <View style={[styles.radio, role === r.k && styles.radioActive]}>
                    {role === r.k && <View style={styles.radioDot} />}
                  </View>
                </TouchableOpacity>
              ))}
              <TouchableOpacity testID="role-continue-btn" style={styles.primaryBtn} onPress={() => setStep("phone")}>
                <Text style={styles.primaryBtnText}>Continue</Text>
              </TouchableOpacity>
            </View>
          )}

          {step === "phone" && (
            <View style={styles.section}>
              <Text style={styles.label}>Phone number</Text>
              <TextInput
                testID="login-phone-input"
                style={styles.input}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                placeholder="+91 98111 11111"
                placeholderTextColor={colors.textSecondary}
                autoFocus
              />
              <Text style={styles.hint}>Demo numbers: +919811111111 (customer), +919111111111 (worker), +919999999999 (admin) · OTP: 0000</Text>
              <TouchableOpacity testID="send-otp-btn" style={styles.primaryBtn} onPress={sendOtp} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Send OTP</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={styles.linkBtn} onPress={() => setStep("role")}>
                <Text style={styles.linkText}>← Change role</Text>
              </TouchableOpacity>
            </View>
          )}

          {step === "otp" && (
            <View style={styles.section}>
              <Text style={styles.label}>Enter OTP sent to {phone}</Text>
              <TextInput
                testID="login-otp-input"
                style={[styles.input, styles.otpInput]}
                value={otp}
                onChangeText={(t) => setOtp(t.replace(/\D/g, "").slice(0, 4))}
                keyboardType="number-pad"
                placeholder="• • • •"
                placeholderTextColor={colors.textSecondary}
                maxLength={4}
                autoFocus
              />
              <View style={styles.mockBox} testID="mock-otp-box">
                <Text style={styles.mockLabel}>Mock OTP (dev)</Text>
                <Text style={styles.mockValue}>{mockOtp || "—"}</Text>
              </View>
              <TouchableOpacity testID="verify-otp-btn" style={styles.primaryBtn} onPress={verify} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Verify & Continue</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={styles.linkBtn} onPress={() => setStep("phone")}>
                <Text style={styles.linkText}>← Change number</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingTop: spacing.xl },
  brandTag: { fontSize: 12, fontWeight: "900", letterSpacing: 4, color: colors.brand, marginBottom: spacing.md },
  h1: { fontSize: 44, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1.5, lineHeight: 48 },
  sub: { fontSize: 16, color: colors.textSecondary, marginTop: spacing.sm, marginBottom: spacing.xl, lineHeight: 22 },
  section: { marginTop: spacing.md, gap: spacing.md },
  label: { fontSize: 12, fontWeight: "800", letterSpacing: 1.5, textTransform: "uppercase", color: colors.textPrimary, marginBottom: spacing.xs },
  roleCard: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.xl,
    padding: spacing.md,
    backgroundColor: colors.bg,
  },
  roleCardActive: { borderColor: colors.brand, backgroundColor: colors.brandLight },
  roleTitle: { fontSize: 18, fontWeight: "800", color: colors.textPrimary },
  roleDesc: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  radioActive: { borderColor: colors.brand },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brand },
  input: {
    backgroundColor: colors.bgSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    fontSize: 18,
    fontWeight: "600",
    color: colors.textPrimary,
  },
  otpInput: { fontSize: 32, textAlign: "center", letterSpacing: 20, fontWeight: "900" },
  hint: { fontSize: 12, color: colors.textSecondary, lineHeight: 18 },
  primaryBtn: {
    backgroundColor: colors.textPrimary,
    padding: spacing.md + 2,
    borderRadius: radius.lg,
    alignItems: "center",
    marginTop: spacing.sm,
  },
  primaryBtnText: { color: colors.textInverse, fontSize: 17, fontWeight: "800" },
  linkBtn: { padding: spacing.sm, alignItems: "center" },
  linkText: { color: colors.textSecondary, fontWeight: "600" },
  mockBox: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colors.warningBg,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: "#FACC15",
  },
  mockLabel: { fontSize: 11, fontWeight: "800", color: "#854D0E", letterSpacing: 1, textTransform: "uppercase" },
  mockValue: { fontSize: 24, fontWeight: "900", color: "#854D0E", letterSpacing: 6 },
});
