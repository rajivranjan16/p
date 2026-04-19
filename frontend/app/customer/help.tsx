import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "../../src/lib/theme";

export default function Help() {
  const router = useRouter();
  const faqs = [
    { q: "When will my car be washed?", a: "Workers start at 6 AM. You'll get proof photos once done. Your slot shows the exact time." },
    { q: "What if I'm not happy with the wash?", a: "Tap 'Rate wash' on the home tab to give 1-5 stars. Low-rated washes are reviewed by our ops team within 24h." },
    { q: "Can I skip a day?", a: "Use Vacation Mode (Plan tab) to pause for up to 7 days. Those days are added back to your next cycle." },
    { q: "How is my data handled?", a: "See Privacy Policy. License plate, society and photos are private and visible only to you and the assigned worker." },
    { q: "How do I change my plan?", a: "Go to Plan tab → Choose a plan → Upgrade/Downgrade. Changes take effect from your next cycle." },
  ];
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.topTitle}>Help & support</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.contactCard}>
          <Ionicons name="headset" size={28} color={colors.brand} />
          <View style={{ flex: 1 }}>
            <Text style={styles.contactTitle}>Talk to us</Text>
            <Text style={styles.contactSub}>We reply within 2 hours, 7 AM – 9 PM.</Text>
          </View>
        </View>
        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.action} onPress={() => Linking.openURL("tel:+918000000000")}>
            <Ionicons name="call" size={22} color={colors.textPrimary} />
            <Text style={styles.actionText}>Call</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.action} onPress={() => Linking.openURL("mailto:hello@sparkle.app")}>
            <Ionicons name="mail" size={22} color={colors.textPrimary} />
            <Text style={styles.actionText}>Email</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.action} onPress={() => router.push("/customer/complaints")}>
            <Ionicons name="document-text" size={22} color={colors.textPrimary} />
            <Text style={styles.actionText}>File complaint</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Frequently asked</Text>
        {faqs.map((f, i) => (
          <View key={i} style={styles.faq}>
            <Text style={styles.q}>{f.q}</Text>
            <Text style={styles.a}>{f.a}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  topTitle: { fontSize: 18, fontWeight: "900", color: colors.textPrimary },
  scroll: { padding: spacing.lg, paddingBottom: 80, gap: spacing.md },
  contactCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: spacing.md, borderRadius: radius.xl, backgroundColor: colors.brandLight },
  contactTitle: { fontWeight: "900", fontSize: 16, color: colors.textPrimary },
  contactSub: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  actionRow: { flexDirection: "row", gap: 8 },
  action: { flex: 1, alignItems: "center", padding: 14, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.lg, gap: 6 },
  actionText: { fontWeight: "800", fontSize: 12, color: colors.textPrimary },
  sectionTitle: { fontSize: 20, fontWeight: "900", color: colors.textPrimary, marginTop: spacing.lg },
  faq: { padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg },
  q: { fontSize: 15, fontWeight: "900", color: colors.textPrimary },
  a: { fontSize: 13, color: colors.textSecondary, marginTop: 4, lineHeight: 20 },
});
