import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "../../src/lib/theme";

export default function Privacy() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.topTitle}>Privacy & data</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.h1}>Your data, your rules.</Text>

        <Section title="What we collect">
          - Phone number (for login via OTP){"\n"}
          - Vehicle make, model, license plate, parking spot{"\n"}
          - Society/flat/building (to route workers){"\n"}
          - Before/after wash photos{"\n"}
          - Optional email & GPS (worker only, during active shift)
        </Section>
        <Section title="Who can see your data">
          <Bold>You only.</Bold> License plate and photos are visible to you and the assigned worker who is actively washing your car. Admins see aggregated metrics. Data is <Bold>never sold</Bold> to third parties.
        </Section>
        <Section title="Photo storage">
          Photos are stored encrypted at rest. They are automatically deleted 90 days after capture. You can request earlier deletion via Help &amp; Support.
        </Section>
        <Section title="Worker location">
          If you are a worker, GPS location is captured only while the app is open and on active shift. It's used strictly to show "live" status to customers waiting for a wash. Not tracked in background.
        </Section>
        <Section title="Your rights">
          Request data export, correction, or deletion anytime at hello@sparkle.app. We respond within 7 days.
        </Section>
        <Section title="Contact">
          Data Protection Officer · dpo@sparkle.app
        </Section>

        <Text style={styles.footer}>Last updated: April 2026 · v1.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.body}>{children}</Text>
    </View>
  );
}
function Bold({ children }: { children: React.ReactNode }) {
  return <Text style={{ fontWeight: "900", color: colors.textPrimary }}>{children}</Text>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  topTitle: { fontSize: 18, fontWeight: "900", color: colors.textPrimary },
  scroll: { padding: spacing.lg, paddingBottom: 80, gap: spacing.md },
  h1: { fontSize: 28, fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.8, marginBottom: 8 },
  section: { backgroundColor: colors.bgSecondary, padding: spacing.md, borderRadius: radius.lg },
  sectionTitle: { fontSize: 15, fontWeight: "900", color: colors.textPrimary, marginBottom: 6 },
  body: { fontSize: 13, color: colors.textPrimary, lineHeight: 20 },
  footer: { fontSize: 11, color: colors.textSecondary, textAlign: "center", marginTop: spacing.lg },
});
