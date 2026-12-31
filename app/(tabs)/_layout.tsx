import { Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors, fonts } from "../../lib/theme";

const tabs = [
  {
    name: "contacts",
    title: "Contatos",
    icon: "people",
    outline: "people-outline",
  },
  { name: "index", title: "Recentes", icon: "time", outline: "time-outline" },
  {
    name: "keypad",
    title: "Teclado",
    icon: "keypad",
    outline: "keypad-outline",
  },
  {
    name: "favorites",
    title: "Favoritos",
    icon: "star",
    outline: "star-outline",
  },
  {
    name: "settings",
    title: "Ajustes",
    icon: "settings",
    outline: "settings-outline",
  },
] as const;

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: {
          backgroundColor: "transparent",
          overflow: "hidden",
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,

        tabBarStyle: {
          backgroundColor: "rgba(35,45,60,0.55)",
          borderRadius: 20,
          borderWidth: 1,
          borderTopWidth: 1,
          borderColor: colors.border,
          marginHorizontal: 12,
          marginBottom: 8,
          height: 66,
          paddingTop: 8,
          paddingBottom: 8,
          elevation: 0,
          shadowOpacity: 0,
        },

        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 10 },
      }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ focused, size }) => (
              <Ionicons
                name={focused ? tab.icon : tab.outline}
                size={size}
                color={focused ? colors.accent : colors.muted}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
