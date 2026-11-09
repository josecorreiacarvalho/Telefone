import type { ComponentProps } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors, fonts } from "../lib/theme";

type Props = {
  title: string;
  subtitle: string;
  icon: ComponentProps<typeof Ionicons>["name"];
  cardTitle: string;
  description: string;
};
export function PhonePreviewScreen({
  title,
  subtitle,
  icon,
  cardTitle,
  description,
}: Props) {
  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View>
          <View style={styles.headerRow}>
            <View style={styles.flex}>
              <Text style={styles.eyebrow}>TELEFONE</Text>
              <Text style={styles.title}>{title}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Abrir ajustes"
              onPress={() => router.push("/settings")}
              style={styles.settings}
            >
              <Ionicons
                name="settings-outline"
                size={23}
                color={colors.accent}
              />
            </Pressable>
          </View>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        <View style={styles.card}>
          <View style={styles.icon}>
            <Ionicons name={icon} size={34} color={colors.accent} />
          </View>
          <Text style={styles.cardTitle}>{cardTitle}</Text>
          <Text style={styles.body}>{description}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/keypad")}
            style={styles.action}
          >
            <Ionicons name="keypad-outline" size={20} color={colors.text} />
            <Text style={styles.actionText}>Abrir teclado</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "transparent",
  },
  content: {
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    padding: 20,
    paddingTop: 22,
    gap: 26,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  flex: {
    flex: 1,
  },
  eyebrow: {
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 11,
    letterSpacing: 2,
  },
  title: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 28,
    marginTop: 7,
  },
  subtitle: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 21,
    marginTop: 6,
  },
  settings: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  card: {
    padding: 22,
    gap: 14,
    borderRadius: 22,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  icon: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: "rgba(186,230,253,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 18,
  },
  body: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 22,
  },
  action: {
    minHeight: 48,
    marginTop: 4,
    padding: 12,
    gap: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#547E9D",
    borderRadius: 14,
  },
  actionText: {
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 13,
  },
});
