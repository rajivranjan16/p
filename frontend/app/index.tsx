import { useEffect } from "react";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../src/lib/auth";
import { colors } from "../src/lib/theme";

export default function Index() {
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (user === undefined) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.role === "customer") {
      if (!user.onboarded) router.replace("/onboarding");
      else router.replace("/customer/home");
    } else if (user.role === "worker") {
      router.replace("/worker/roster");
    } else if (user.role === "admin") {
      router.replace("/admin/dashboard");
    }
  }, [user]);

  return (
    <View style={styles.container} testID="splash-loading">
      <ActivityIndicator size="large" color={colors.brand} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" },
});
