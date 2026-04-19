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
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";
import { LocationPicker } from "../../src/components/LocationPicker";

export default function AddVehicle() {
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [plate, setPlate] = useState("");
  const [spot, setSpot] = useState("");
  const [society, setSociety] = useState("Green Valley Heights");
  const [color, setColor] = useState("Silver");
  const [age, setAge] = useState("2");
  const [photos, setPhotos] = useState<string[]>([]);
  const [damages, setDamages] = useState<{ photo: string; note: string }[]>([]);
  const [damageNote, setDamageNote] = useState("");
  const [parkingCoords, setParkingCoords] = useState<{ lat: number | null; lng: number | null }>({ lat: null, lng: null });
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function pickPhoto(kind: "initial" | "damage") {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission", "Camera access needed");
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.5, base64: true });
    if (res.canceled || !res.assets?.[0]?.base64) return;
    const uri = `data:image/jpeg;base64,${res.assets[0].base64}`;
    if (kind === "initial") {
      setPhotos((p) => [...p, uri]);
    } else {
      if (!damageNote.trim()) {
        Alert.alert("Add note", "Describe the damage first.");
        return;
      }
      setDamages((d) => [...d, { photo: uri, note: damageNote }]);
      setDamageNote("");
    }
  }

  async function submit() {
    if (!make || !model || !plate || !spot) {
      Alert.alert("Missing", "Make, model, plate and parking spot are required");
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
        age_years: parseInt(age, 10) || 0,
        initial_photos: photos,
        declared_damage: damages,
        parking_lat: parkingCoords.lat,
        parking_lng: parkingCoords.lng,
      });
      router.back();
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.topTitle}>Add vehicle</Text>
          <View style={{ width: 24 }} />
        </View>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.h1}>Vehicle details</Text>

          <Label>Make</Label>
          <TextInput testID="vehicle-make" style={styles.input} value={make} onChangeText={setMake} placeholder="Honda" placeholderTextColor={colors.textSecondary} />
          <Label>Model</Label>
          <TextInput testID="vehicle-model" style={styles.input} value={model} onChangeText={setModel} placeholder="City" placeholderTextColor={colors.textSecondary} />
          <Label>Color</Label>
          <TextInput style={styles.input} value={color} onChangeText={setColor} placeholderTextColor={colors.textSecondary} />
          <Label>Age (years)</Label>
          <TextInput style={styles.input} value={age} onChangeText={setAge} keyboardType="number-pad" placeholderTextColor={colors.textSecondary} />
          <Label>License plate</Label>
          <TextInput
            testID="vehicle-plate"
            style={[styles.input, styles.plateInput]}
            value={plate}
            onChangeText={(t) => setPlate(t.toUpperCase())}
            placeholder="DL 8C AB 1234"
            autoCapitalize="characters"
            placeholderTextColor={colors.textSecondary}
          />
          <Label>Parking spot</Label>
          <TextInput testID="vehicle-spot" style={styles.input} value={spot} onChangeText={setSpot} placeholder="B1-P-101" placeholderTextColor={colors.textSecondary} />
          <Label>Society name (mandatory)</Label>
          <TextInput
            testID="vehicle-society"
            style={styles.input}
            value={society}
            onChangeText={setSociety}
            placeholder="Your society / apartment name"
            placeholderTextColor={colors.textSecondary}
          />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
            {["Green Valley Heights", "Sunrise Towers", "Palm Residency"].map((s) => (
              <TouchableOpacity key={s} style={[styles.chip, society === s && styles.chipActive]} onPress={() => setSociety(s)}>
                <Text style={[styles.chipText, society === s && { color: "#fff" }]}>{s}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.section}>
            <Label>Parking location (optional)</Label>
            <Text style={styles.hint}>Pin your parking spot so workers can find it quickly.</Text>
            <LocationPicker value={parkingCoords} onChange={(c) => setParkingCoords(c)} height={200} />
          </View>

          <View style={styles.section}>
            <Label>Initial condition photos (optional)</Label>
            <Text style={styles.hint}>Helps us verify any future damage claims.</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {photos.map((p, i) => <Image key={i} source={{ uri: p }} style={styles.thumb} />)}
              <TouchableOpacity style={styles.addPhoto} onPress={() => pickPhoto("initial")} testID="add-initial-photo">
                <Ionicons name="camera" size={22} color={colors.textPrimary} />
                <Text style={styles.addPhotoText}>Add</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>

          <View style={styles.section}>
            <Label>Declare pre-existing damage (optional)</Label>
            <Text style={styles.hint}>Scratches, dents, broken mirrors — anything we should know.</Text>
            {damages.map((d, i) => (
              <View key={i} style={styles.damageRow}>
                <Image source={{ uri: d.photo }} style={styles.thumb} />
                <Text style={{ flex: 1 }}>{d.note}</Text>
              </View>
            ))}
            <TextInput
              style={styles.input}
              value={damageNote}
              onChangeText={setDamageNote}
              placeholder="e.g., Scratch on rear-right door"
              placeholderTextColor={colors.textSecondary}
              multiline
            />
            <TouchableOpacity style={styles.secondaryBtn} onPress={() => pickPhoto("damage")}>
              <Ionicons name="camera-outline" size={16} color={colors.textPrimary} />
              <Text style={styles.secondaryBtnText}>Add damage photo</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.primaryBtn} onPress={submit} disabled={loading} testID="vehicle-submit">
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
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  topTitle: { fontSize: 15, fontWeight: "800", color: colors.textPrimary },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.sm },
  h1: { fontSize: 32, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1, marginBottom: spacing.md },
  label: { fontSize: 11, fontWeight: "800", letterSpacing: 1.5, textTransform: "uppercase", color: colors.textPrimary, marginTop: spacing.md },
  hint: { fontSize: 12, color: colors.textSecondary, marginBottom: 6 },
  input: { backgroundColor: colors.bgSecondary, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.md, fontSize: 16, fontWeight: "600", color: colors.textPrimary, marginTop: 4 },
  plateInput: { fontSize: 22, fontWeight: "900", letterSpacing: 4, fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }) },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.full, borderWidth: 1.5, borderColor: colors.border, marginTop: 8 },
  chipActive: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  chipText: { fontWeight: "700", color: colors.textPrimary },
  section: { marginTop: spacing.lg, gap: 6 },
  thumb: { width: 72, height: 72, borderRadius: radius.md, backgroundColor: colors.bgSecondary },
  addPhoto: { width: 72, height: 72, borderRadius: radius.md, borderWidth: 2, borderColor: colors.border, borderStyle: "dashed", alignItems: "center", justifyContent: "center", gap: 2 },
  addPhotoText: { fontSize: 10, fontWeight: "800", color: colors.textPrimary },
  secondaryBtn: { flexDirection: "row", gap: 6, justifyContent: "center", alignItems: "center", padding: 12, borderRadius: radius.lg, backgroundColor: colors.bgSecondary },
  secondaryBtnText: { fontWeight: "800", color: colors.textPrimary },
  damageRow: { flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: colors.warningBg, padding: 8, borderRadius: radius.md },
  primaryBtn: { backgroundColor: colors.textPrimary, padding: spacing.md + 2, borderRadius: radius.lg, alignItems: "center", marginTop: spacing.xl },
  primaryBtnText: { color: "#fff", fontSize: 17, fontWeight: "800" },
});
