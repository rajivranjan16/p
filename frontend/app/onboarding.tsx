import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { api } from "../src/lib/api";
import { useAuth } from "../src/lib/auth";
import { colors, radius, spacing } from "../src/lib/theme";

export default function Onboarding() {
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [plate, setPlate] = useState("");
  const [spot, setSpot] = useState("");
  const [society, setSociety] = useState("Green Valley Heights");
  const [color, setColor] = useState("Silver");
  const [loading, setLoading] = useState(false);
  const { refresh } = useAuth();
  const router = useRouter();

  async function submit() {
    if (!make || !model || !plate || !spot || !society) {
      Alert.alert("Missing fields", "All fields are required");
      return;
    }
    setLoading(true);
    try {
      await api.post("/vehicles", {
        make,
        model,
        license_plate: plate,
        parking_spot: spot,
        society,
        color,
      });
      await refresh();
      router.replace("/customer/book");
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.tag}>STEP 1 / 1</Text>
          <Text style={styles.h1}>Tell us about{"\n"}your car.</Text>
          <Text style={styles.sub}>Our workers need to find it in the basement.</Text>

          <Label>Make</Label>
          <TextInput testID="vehicle-make" style={styles.input} value={make} onChangeText={setMake} placeholder="Honda" placeholderTextColor={colors.textSecondary} />

          <Label>Model</Label>
          <TextInput testID="vehicle-model" style={styles.input} value={model} onChangeText={setModel} placeholder="City" placeholderTextColor={colors.textSecondary} />

          <Label>Color</Label>
          <TextInput testID="vehicle-color" style={styles.input} value={color} onChangeText={setColor} placeholder="Silver" placeholderTextColor={colors.textSecondary} />

          <Label>License Plate</Label>
          <TextInput
            testID="vehicle-plate"
            style={[styles.input, styles.plateInput]}
            value={plate}
            onChangeText={(t) => setPlate(t.toUpperCase())}
            placeholder="DL 8C AB 1234"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="characters"
          />

          <Label>Parking Spot</Label>
          <TextInput testID="vehicle-spot" style={styles.input} value={spot} onChangeText={setSpot} placeholder="B1-P-101" placeholderTextColor={colors.textSecondary} />

          <Label>Society name (mandatory)</Label>
          <TextInput
            testID="onboarding-society"
            style={styles.input}
            value={society}
            onChangeText={setSociety}
            placeholder="Your society / apartment name"
            placeholderTextColor={colors.textSecondary}
          />
          <View style={styles.rowWrap}>
            {["Green Valley Heights", "Sunrise Towers", "Palm Residency"].map((s) => (
              <TouchableOpacity
                key={s}
                style={[styles.chip, society === s && styles.chipActive]}
                onPress={() => setSociety(s)}
              >
                <Text style={[styles.chipText, society === s && { color: "#fff" }]}>{s}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity testID="onboarding-submit" style={styles.primaryBtn} onPress={submit} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Save vehicle</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.sm },
  tag: { fontSize: 11, fontWeight: "900", letterSpacing: 3, color: colors.brand, marginBottom: spacing.sm },
  h1: { fontSize: 40, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1, lineHeight: 44 },
  sub: { fontSize: 15, color: colors.textSecondary, marginTop: spacing.sm, marginBottom: spacing.lg },
  label: { fontSize: 11, fontWeight: "800", letterSpacing: 1.5, textTransform: "uppercase", color: colors.textPrimary, marginTop: spacing.md, marginBottom: 2 },
  input: {
    backgroundColor: colors.bgSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    fontSize: 16,
    fontWeight: "600",
    color: colors.textPrimary,
  },
  plateInput: { fontSize: 22, fontWeight: "900", letterSpacing: 4, fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }) },
  rowWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.xs },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  chipActive: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  chipText: { fontWeight: "700", color: colors.textPrimary },
  primaryBtn: { backgroundColor: colors.textPrimary, padding: spacing.md + 2, borderRadius: radius.lg, alignItems: "center", marginTop: spacing.xl },
  primaryBtnText: { color: "#fff", fontSize: 17, fontWeight: "800" },
});
