import { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
  ActivityIndicator,
  Image,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { api } from "../../src/lib/api";
import { useAuth } from "../../src/lib/auth";
import { colors, radius, spacing } from "../../src/lib/theme";

interface Complaint {
  id: string;
  type: string;
  subject: string;
  description: string;
  photo?: string;
  status: string;
  created_at: string;
}

export default function Complaints() {
  const { user } = useAuth();
  const router = useRouter();
  const [rows, setRows] = useState<Complaint[]>([]);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<string>("service");
  const [subject, setSubject] = useState("");
  const [desc, setDesc] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const typesCustomer = [
    { k: "service", t: "Service quality", icon: "sparkles-outline" },
    { k: "access", t: "Access issue", icon: "key-outline" },
    { k: "payment", t: "Payment", icon: "card-outline" },
    { k: "worker", t: "Worker", icon: "person-outline" },
    { k: "other", t: "Other", icon: "ellipsis-horizontal" },
  ];
  const typesWorker = [
    { k: "access", t: "Can't access car", icon: "car-outline" },
    { k: "customer", t: "Customer issue", icon: "person-outline" },
    { k: "other", t: "Other", icon: "ellipsis-horizontal" },
  ];
  const types = user?.role === "worker" ? typesWorker : typesCustomer;

  async function load() {
    const { data } = await api.get<Complaint[]>("/complaints/mine");
    setRows(data);
  }
  useFocusEffect(useCallback(() => { load(); }, []));

  async function pickPhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return;
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.5, base64: true });
    if (!r.canceled && r.assets?.[0]?.base64) {
      setPhoto(`data:image/jpeg;base64,${r.assets[0].base64}`);
    }
  }

  async function submit() {
    if (!subject || !desc) {
      Alert.alert("Missing", "Add a subject and description");
      return;
    }
    setLoading(true);
    try {
      await api.post("/complaints", { type, subject, description: desc, photo });
      setOpen(false);
      setSubject(""); setDesc(""); setPhoto(null);
      load();
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.topTitle}>Complaints</Text>
        <TouchableOpacity onPress={() => setOpen(true)} hitSlop={10} testID="new-complaint-btn">
          <Ionicons name="add" size={24} color={colors.brand} />
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        {rows.length === 0 && (
          <View style={styles.empty}>
            <Ionicons name="shield-checkmark-outline" size={48} color={colors.textSecondary} />
            <Text style={styles.emptyText}>No complaints yet.</Text>
            <TouchableOpacity style={styles.primaryBtn} onPress={() => setOpen(true)}>
              <Text style={styles.primaryBtnText}>File a complaint</Text>
            </TouchableOpacity>
          </View>
        )}
        {rows.map((r) => (
          <View key={r.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardType}>{r.type.toUpperCase()}</Text>
              <View style={[styles.pill, { backgroundColor: r.status === "resolved" ? colors.successBg : colors.warningBg }]}>
                <Text style={[styles.pillText, { color: r.status === "resolved" ? "#065F46" : "#854D0E" }]}>{r.status.toUpperCase()}</Text>
              </View>
            </View>
            <Text style={styles.subject}>{r.subject}</Text>
            <Text style={styles.desc}>{r.description}</Text>
            {r.photo && <Image source={{ uri: r.photo }} style={styles.photo} />}
            <Text style={styles.date}>{new Date(r.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</Text>
          </View>
        ))}
      </ScrollView>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.handle} />
            <Text style={styles.modalTitle}>New complaint</Text>
            <Text style={styles.label}>Type</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {types.map((t) => (
                <TouchableOpacity key={t.k} style={[styles.typeChip, type === t.k && styles.typeChipActive]} onPress={() => setType(t.k)}>
                  <Ionicons name={t.icon as any} size={14} color={type === t.k ? "#fff" : colors.textPrimary} />
                  <Text style={[styles.typeChipText, type === t.k && { color: "#fff" }]}>{t.t}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput style={styles.input} placeholder="Subject" value={subject} onChangeText={setSubject} placeholderTextColor={colors.textSecondary} />
            <TextInput style={[styles.input, { minHeight: 90 }]} placeholder="Describe the issue…" value={desc} onChangeText={setDesc} multiline placeholderTextColor={colors.textSecondary} />
            {photo ? (
              <Image source={{ uri: photo }} style={styles.photo} />
            ) : (
              <TouchableOpacity style={styles.photoBtn} onPress={pickPhoto}>
                <Ionicons name="camera-outline" size={18} color={colors.textPrimary} />
                <Text style={styles.photoBtnText}>Attach photo (optional)</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.primaryBtn} onPress={submit} disabled={loading} testID="submit-complaint">
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Submit</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setOpen(false)} style={{ alignItems: "center", padding: 10 }}>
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
  scroll: { padding: spacing.lg, paddingBottom: 80, gap: spacing.md },
  empty: { padding: spacing.xxl, alignItems: "center", gap: spacing.sm },
  emptyText: { color: colors.textSecondary },
  card: { padding: spacing.md, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.xl, gap: 6 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardType: { fontSize: 11, fontWeight: "900", letterSpacing: 1.5, color: colors.brand },
  subject: { fontSize: 16, fontWeight: "900", color: colors.textPrimary },
  desc: { fontSize: 14, color: colors.textPrimary, lineHeight: 20 },
  photo: { width: "100%", height: 160, borderRadius: radius.md, marginTop: 8, backgroundColor: colors.bgSecondary },
  date: { fontSize: 11, color: colors.textSecondary, marginTop: 4 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
  pillText: { fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.lg, gap: 10, maxHeight: "90%" },
  handle: { width: 48, height: 5, backgroundColor: colors.bgTertiary, borderRadius: 999, alignSelf: "center" },
  modalTitle: { fontSize: 22, fontWeight: "900", color: colors.textPrimary },
  label: { fontSize: 11, fontWeight: "900", letterSpacing: 1.5, color: colors.textPrimary, marginTop: 4 },
  typeChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 8, borderRadius: radius.full, borderWidth: 1.5, borderColor: colors.border },
  typeChipActive: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  typeChipText: { fontWeight: "800", color: colors.textPrimary, fontSize: 12 },
  input: { backgroundColor: colors.bgSecondary, borderRadius: radius.lg, padding: spacing.md, fontSize: 15, color: colors.textPrimary, marginTop: 4 },
  photoBtn: { flexDirection: "row", gap: 6, justifyContent: "center", alignItems: "center", padding: 12, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.border, borderStyle: "dashed" },
  photoBtnText: { fontWeight: "800", color: colors.textPrimary },
  primaryBtn: { backgroundColor: colors.textPrimary, padding: 14, borderRadius: radius.lg, alignItems: "center", marginTop: 8 },
  primaryBtnText: { color: "#fff", fontSize: 16, fontWeight: "800" },
});
