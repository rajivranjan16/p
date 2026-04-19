import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, TextInput, ActivityIndicator, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { useAuth } from "../../src/lib/auth";
import { colors, radius, spacing } from "../../src/lib/theme";

export default function WorkerProfile() {
  const { user, signOut, refresh } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState((user as any)?.email || "");
  const [address, setAddress] = useState((user as any)?.address || "");
  const [emerg, setEmerg] = useState((user as any)?.emergency_contact || "");
  const [aadhaar, setAadhaar] = useState((user as any)?.aadhaar_last4 || "");
  const [upi, setUpi] = useState((user as any)?.bank_upi || "");
  const [saving, setSaving] = useState(false);

  useFocusEffect(useCallback(() => {
    setName(user?.name || "");
    setEmail((user as any)?.email || "");
    setAddress((user as any)?.address || "");
    setEmerg((user as any)?.emergency_contact || "");
    setAadhaar((user as any)?.aadhaar_last4 || "");
    setUpi((user as any)?.bank_upi || "");
  }, [user]));

  async function save() {
    setSaving(true);
    try {
      await api.patch("/worker/profile", { name, email, address, emergency_contact: emerg, aadhaar_last4: aadhaar, bank_upi: upi });
      await refresh();
      setOpen(false);
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setSaving(false);
    }
  }
  async function logout() { await signOut(); router.replace("/login"); }
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headerCard}>
          <View style={styles.avatar}><Ionicons name="person" size={30} color="#fff" /></View>
          <Text style={styles.name}>{user?.name}</Text>
          <Text style={styles.phone}>{user?.phone}</Text>
          <View style={styles.badge}><Ionicons name="shield-checkmark" size={14} color={colors.brand} /><Text style={styles.badgeText}>Verified Worker · ID {user?.id?.slice(0, 6).toUpperCase()}</Text></View>
          <TouchableOpacity style={styles.editBtn} onPress={() => setOpen(true)} testID="edit-worker-profile-btn">
            <Ionicons name="create-outline" size={16} color={colors.textPrimary} />
            <Text style={styles.editText}>Edit personal details</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Row icon="mail-outline" label="Email" value={(user as any)?.email || "Not set"} />
          <Row icon="location-outline" label="Address" value={(user as any)?.address || "Not set"} />
          <Row icon="call-outline" label="Emergency" value={(user as any)?.emergency_contact || "Not set"} />
          <Row icon="finger-print-outline" label="Aadhaar (last 4)" value={(user as any)?.aadhaar_last4 ? `•• •• ${(user as any).aadhaar_last4}` : "Not set"} />
          <Row icon="cash-outline" label="UPI / Bank" value={(user as any)?.bank_upi || "Not set"} last />
        </View>

        <View style={styles.card}>
          <Text style={styles.helpText}>Your foreground location is shared with admins during active shift to coordinate deliveries. Tracking stops when app is closed.</Text>
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={logout} testID="logout-btn">
          <Ionicons name="log-out-outline" size={18} color={colors.error} />
          <Text style={styles.logoutText}>Sign out</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.handle} />
            <Text style={styles.modalTitle}>Edit details</Text>
            <ScrollView contentContainerStyle={{ gap: 10 }}>
              <Field label="Name" value={name} onChange={setName} />
              <Field label="Email" value={email} onChange={setEmail} keyboardType="email-address" />
              <Field label="Address" value={address} onChange={setAddress} />
              <Field label="Emergency contact" value={emerg} onChange={setEmerg} keyboardType="phone-pad" />
              <Field label="Aadhaar last 4" value={aadhaar} onChange={setAadhaar} keyboardType="number-pad" />
              <Field label="UPI handle" value={upi} onChange={setUpi} />
              <TouchableOpacity style={styles.primaryBtn} onPress={save} disabled={saving} testID="save-worker-profile-btn">
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Save</Text>}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setOpen(false)} style={{ alignItems: "center", padding: 10 }}>
                <Text style={{ color: colors.textSecondary, fontWeight: "700" }}>Cancel</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function Field({ label, value, onChange, keyboardType }: { label: string; value: string; onChange: (v: string) => void; keyboardType?: any }) {
  return (
    <View>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput style={styles.input} value={value} onChangeText={onChange} keyboardType={keyboardType} placeholderTextColor={colors.textSecondary} />
    </View>
  );
}
function Row({ icon, label, value, last }: { icon: any; label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowDivider]}>
      <Ionicons name={icon} size={20} color={colors.textPrimary} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 120, gap: spacing.md },
  headerCard: { alignItems: "center", padding: spacing.lg, gap: 6, backgroundColor: colors.bgSecondary, borderRadius: radius.xl },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.textPrimary, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 22, fontWeight: "900", color: colors.textPrimary, marginTop: 6 },
  phone: { color: colors.textSecondary, fontSize: 13 },
  badge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.brandLight, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.full },
  badgeText: { color: colors.brand, fontWeight: "800", fontSize: 12 },
  editBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#fff", paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.full, marginTop: 6 },
  editText: { fontWeight: "800", color: colors.textPrimary, fontSize: 13 },
  card: { backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", padding: spacing.md, gap: spacing.md },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  rowLabel: { fontSize: 11, fontWeight: "800", color: colors.textSecondary, letterSpacing: 1, textTransform: "uppercase" },
  rowValue: { fontSize: 14, color: colors.textPrimary, fontWeight: "700", marginTop: 2 },
  helpText: { padding: spacing.md, fontSize: 12, color: colors.textSecondary, lineHeight: 18 },
  logoutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.errorBg, marginTop: spacing.md },
  logoutText: { color: colors.error, fontWeight: "800", fontSize: 15 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.lg, gap: 10, maxHeight: "90%" },
  handle: { width: 48, height: 5, backgroundColor: colors.bgTertiary, borderRadius: 999, alignSelf: "center" },
  modalTitle: { fontSize: 22, fontWeight: "900", color: colors.textPrimary },
  fieldLabel: { fontSize: 11, fontWeight: "900", letterSpacing: 1.5, color: colors.textPrimary, textTransform: "uppercase", marginBottom: 4 },
  input: { backgroundColor: colors.bgSecondary, borderRadius: radius.lg, padding: 12, fontSize: 15, color: colors.textPrimary },
  primaryBtn: { backgroundColor: colors.textPrimary, padding: 14, borderRadius: radius.lg, alignItems: "center", marginTop: 8 },
  primaryBtnText: { color: "#fff", fontSize: 16, fontWeight: "800" },
});
