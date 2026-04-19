import { useCallback, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Modal, TextInput, Alert, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { api } from "../../src/lib/api";
import { useAuth } from "../../src/lib/auth";
import { colors, radius, spacing } from "../../src/lib/theme";
import { LocationPicker } from "../../src/components/LocationPicker";

export default function Profile() {
  const { user, signOut, refresh } = useAuth();
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState((user as any)?.email || "");
  const [house, setHouse] = useState((user as any)?.house_number || "");
  const [building, setBuilding] = useState((user as any)?.building || "");
  const [society, setSociety] = useState((user as any)?.society || "");
  const [altPhone, setAltPhone] = useState((user as any)?.alt_phone || "");
  const [fullAddress, setFullAddress] = useState((user as any)?.full_address || "");
  const [coords, setCoords] = useState<{ lat: number | null; lng: number | null }>({
    lat: (user as any)?.lat ?? null,
    lng: (user as any)?.lng ?? null,
  });
  const [saving, setSaving] = useState(false);

  useFocusEffect(useCallback(() => {
    setName(user?.name || "");
    setEmail((user as any)?.email || "");
    setHouse((user as any)?.house_number || "");
    setBuilding((user as any)?.building || "");
    setSociety((user as any)?.society || "");
    setAltPhone((user as any)?.alt_phone || "");
    setFullAddress((user as any)?.full_address || "");
    setCoords({ lat: (user as any)?.lat ?? null, lng: (user as any)?.lng ?? null });
  }, [user]));

  async function save() {
    setSaving(true);
    try {
      await api.patch("/customer/profile", {
        name, email, house_number: house, building, society, alt_phone: altPhone,
        full_address: fullAddress, lat: coords.lat, lng: coords.lng,
      });
      await refresh();
      setEditOpen(false);
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    await signOut();
    router.replace("/login");
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headerCard}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={30} color="#fff" />
          </View>
          <Text style={styles.name}>{user?.name}</Text>
          <Text style={styles.phone}>{user?.phone}</Text>
          {(user as any)?.email && <Text style={styles.phone}>{(user as any).email}</Text>}
          <TouchableOpacity style={styles.editBtn} onPress={() => setEditOpen(true)} testID="edit-profile-btn">
            <Ionicons name="create-outline" size={16} color={colors.textPrimary} />
            <Text style={styles.editText}>Edit profile & address</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Row icon="car-outline" label="My vehicles" onPress={() => router.push("/customer/vehicles")} />
          <Row icon="gift-outline" label="Refer & earn" onPress={() => router.push("/customer/referrals")} />
          <Row icon="alert-circle-outline" label="Complaints" onPress={() => router.push("/customer/complaints")} />
          <Row icon="help-circle-outline" label="Help & support" onPress={() => router.push("/customer/help")} />
          <Row icon="shield-checkmark-outline" label="Privacy & data" onPress={() => router.push("/customer/privacy")} last />
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={logout} testID="logout-btn">
          <Ionicons name="log-out-outline" size={18} color={colors.error} />
          <Text style={styles.logoutText}>Sign out</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal visible={editOpen} transparent animationType="slide" onRequestClose={() => setEditOpen(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.handle} />
            <Text style={styles.modalTitle}>Edit profile</Text>
            <ScrollView contentContainerStyle={{ gap: 10 }}>
              <Field label="Name" value={name} onChange={setName} />
              <Field label="Email" value={email} onChange={setEmail} keyboardType="email-address" />
              <Field label="Alternate phone" value={altPhone} onChange={setAltPhone} keyboardType="phone-pad" />
              <Field label="Society" value={society} onChange={setSociety} />
              <Field label="Building / Wing" value={building} onChange={setBuilding} />
              <Field label="House / Flat no." value={house} onChange={setHouse} />
              <Field label="Full address (landmark, street, city)" value={fullAddress} onChange={setFullAddress} multiline />

              <Text style={styles.locationLabel}>Pin location</Text>
              <Text style={styles.locationSub}>Helps workers reach your parking spot quickly.</Text>
              <LocationPicker value={coords} onChange={(c) => setCoords(c)} />

              <TouchableOpacity style={styles.primaryBtn} onPress={save} disabled={saving} testID="save-profile-btn">
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Save changes</Text>}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setEditOpen(false)} style={{ alignItems: "center", padding: 10 }}>
                <Text style={{ color: colors.textSecondary, fontWeight: "700" }}>Cancel</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function Field({ label, value, onChange, keyboardType, multiline }: { label: string; value: string; onChange: (v: string) => void; keyboardType?: any; multiline?: boolean }) {
  return (
    <View>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={[styles.input, multiline && { minHeight: 70, textAlignVertical: "top" }]}
        value={value}
        onChangeText={onChange}
        keyboardType={keyboardType}
        multiline={multiline}
        placeholderTextColor={colors.textSecondary}
      />
    </View>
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
  scroll: { padding: spacing.lg, paddingBottom: 120, gap: spacing.md },
  headerCard: { alignItems: "center", padding: spacing.lg, gap: 6, backgroundColor: colors.bgSecondary, borderRadius: radius.xl },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.textPrimary, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 22, fontWeight: "900", color: colors.textPrimary, marginTop: 6 },
  phone: { color: colors.textSecondary, fontSize: 13 },
  editBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#fff", paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.full, marginTop: 6 },
  editText: { fontWeight: "800", color: colors.textPrimary, fontSize: 13 },
  card: { backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", padding: spacing.md, gap: spacing.md },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  rowLabel: { flex: 1, fontSize: 15, fontWeight: "700", color: colors.textPrimary },
  logoutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.errorBg, marginTop: spacing.md },
  logoutText: { color: colors.error, fontWeight: "800", fontSize: 15 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.lg, gap: 10, maxHeight: "90%" },
  handle: { width: 48, height: 5, backgroundColor: colors.bgTertiary, borderRadius: 999, alignSelf: "center" },
  modalTitle: { fontSize: 22, fontWeight: "900", color: colors.textPrimary },
  fieldLabel: { fontSize: 11, fontWeight: "900", letterSpacing: 1.5, color: colors.textPrimary, textTransform: "uppercase", marginBottom: 4 },
  input: { backgroundColor: colors.bgSecondary, borderRadius: radius.lg, padding: 12, fontSize: 15, color: colors.textPrimary },
  locationLabel: { fontSize: 11, fontWeight: "900", letterSpacing: 1.5, color: colors.textPrimary, textTransform: "uppercase", marginTop: 8 },
  locationSub: { fontSize: 12, color: colors.textSecondary, marginBottom: 6 },
  primaryBtn: { backgroundColor: colors.textPrimary, padding: 14, borderRadius: radius.lg, alignItems: "center", marginTop: 8 },
  primaryBtnText: { color: "#fff", fontSize: 16, fontWeight: "800" },
});
