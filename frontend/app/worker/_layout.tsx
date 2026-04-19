import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../src/lib/theme";
import { useWorkerLocationTracker } from "../../src/lib/location";

export default function WorkerLayout() {
  // Ping worker location every 30s while app is open (foreground).
  useWorkerLocationTracker(true);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { borderTopColor: colors.border, height: 82, paddingBottom: 18, paddingTop: 8 },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },
      }}
    >
      <Tabs.Screen name="roster" options={{ title: "Roster", tabBarIcon: ({ color, size }) => <Ionicons name="list-outline" size={size} color={color} /> }} />
      <Tabs.Screen name="history" options={{ title: "History", tabBarIcon: ({ color, size }) => <Ionicons name="time-outline" size={size} color={color} /> }} />
      <Tabs.Screen name="issues" options={{ title: "Issues", tabBarIcon: ({ color, size }) => <Ionicons name="alert-circle-outline" size={size} color={color} /> }} />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: ({ color, size }) => <Ionicons name="person-circle-outline" size={size} color={color} /> }} />
      <Tabs.Screen name="workflow" options={{ href: null, tabBarStyle: { display: "none" } }} />
      <Tabs.Screen name="booking" options={{ href: null, tabBarStyle: { display: "none" } }} />
    </Tabs>
  );
}
