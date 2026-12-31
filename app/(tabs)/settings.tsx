import { useEffect, useState } from "react";
import {
  Alert,
  AppState,
  Image,
  PermissionsAndroid,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Constants from "expo-constants";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors, fonts } from "../../lib/theme";
import { phoneHistory } from "../../modules/phone-history";

const nativePhone = phoneHistory as typeof phoneHistory & {
  canDrawOverlays?: () => Promise<boolean>;
  requestOverlayPermission?: () => Promise<void>;
};

async function chooseDialer() {
  try {
    if (Platform.OS !== "android") return;

    if (Number(Platform.Version) >= 33) {
      const permission = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );

      if (permission !== PermissionsAndroid.RESULTS.GRANTED) {
        Alert.alert(
          "Telefone",
          "Autorize as notificações para receber avisos de chamada.",
        );
        return;
      }
    }

    const permissions = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE,
      PermissionsAndroid.PERMISSIONS.CALL_PHONE,
    ]);

    if (
      permissions[PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE] !==
        PermissionsAndroid.RESULTS.GRANTED ||
      permissions[PermissionsAndroid.PERMISSIONS.CALL_PHONE] !==
        PermissionsAndroid.RESULTS.GRANTED
    ) {
      Alert.alert(
        "Telefone",
        "Autorize o acesso às informações telefônicas e às chamadas.",
      );
      return;
    }

    await phoneHistory?.requestDefaultDialer?.();
  } catch {
    Alert.alert(
      "Telefone",
      "Não foi possível concluir a configuração do telefone.",
    );
  }
}

export default function SettingsScreen() {
  const [overlayAllowed, setOverlayAllowed] =
    useState<boolean | null>(null);

  async function checkOverlayPermission() {
    try {
      if (Platform.OS !== "android") return;

      if (!nativePhone?.canDrawOverlays) return;

      const allowed = await nativePhone.canDrawOverlays();

      setOverlayAllowed(allowed);
    } catch {
      setOverlayAllowed(null);
    }
  }

  useEffect(() => {
    void checkOverlayPermission();

    const subscription = AppState.addEventListener(
      "change",
      (state) => {
        if (state === "active") {
          void checkOverlayPermission();
        }
      },
    );

    return () => subscription.remove();
  }, []);

  async function authorizeOverlay() {
    try {
      if (!nativePhone?.requestOverlayPermission) {
        Alert.alert(
          "Telefone",
          "Esta função está disponível no APK atualizado.",
        );
        return;
      }

      await nativePhone.requestOverlayPermission();

      await checkOverlayPermission();
    } catch {
      Alert.alert(
        "Telefone",
        "Não foi possível abrir a autorização de sobreposição.",
      );
    }
  }

  return (
    <SafeAreaView
      style={styles.screen}
      edges={["top", "left", "right"]}
    >
      <View style={styles.content}>
        <View>
          <Text style={styles.eyebrow}>TELEFONE</Text>

          <Text style={styles.title}>Ajustes</Text>

          <Text style={[styles.subtitle, { marginBottom: 12 }]}>
            Seu telefone, do seu jeito.
          </Text>
        </View>

        {/* DISCADOR PADRÃO */}

        {phoneHistory?.requestDefaultDialer && (
          <Pressable
            accessibilityRole="button"
            onPress={() => void chooseDialer()}
            style={styles.card}
          >
            <Text style={styles.cardTitle}>
              Definir como discador padrão
            </Text>
          </Pressable>
        )}

        {/* CARD DE CHAMADA RECEBIDA */}

        {Platform.OS === "android" && (
          <View style={styles.card}>
            <View style={styles.row}>
              <Ionicons
                name="layers-outline"
                size={26}
                color={colors.accent}
              />

              <Text style={styles.cardTitle}>
                Card de chamada recebida
              </Text>
            </View>

            <Text style={styles.body}>
              Exiba nosso card personalizado de chamadas
              sobre outros aplicativos.
            </Text>

            <View style={styles.permissionStatus}>
              <Ionicons
                name={
                  overlayAllowed
                    ? "checkmark-circle"
                    : "information-circle-outline"
                }
                size={19}
                color={
                  overlayAllowed
                    ? "#27965C"
                    : colors.muted
                }
              />

              <Text
                style={[
                  styles.permissionText,
                  overlayAllowed && styles.permissionGranted,
                ]}
              >
                {overlayAllowed === null
                  ? "Permissão não verificada"
                  : overlayAllowed
                    ? "Permissão concedida"
                    : "Permissão não concedida"}
              </Text>
            </View>

            {!overlayAllowed && (
              <Pressable
                accessibilityRole="button"
                onPress={() => void authorizeOverlay()}
                style={({ pressed }) => [
                  styles.permissionButton,
                  pressed && { opacity: 0.75 },
                ]}
              >
                <Ionicons
                  name="shield-checkmark-outline"
                  size={20}
                  color={colors.text}
                />

                <Text style={styles.permissionButtonText}>
                  Autorizar sobreposição
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {/* SOBRE O APLICATIVO */}

        <View style={[styles.card, styles.about]}>
          <View style={styles.row}>
            <Ionicons
              name="call-outline"
              size={26}
              color={colors.accent}
            />

            <Text style={styles.cardTitle}>
              Sobre o aplicativo
            </Text>
          </View>

          <Text style={styles.body}>
            Telefone · versão{" "}
            {Constants.expoConfig?.version ?? "2.0.4"}
          </Text>

          <Text style={styles.body}>
            Um visual feito para você, sem anúncios.
          </Text>
        </View>

        {/* DESENVOLVEDOR */}

        <View style={styles.profile}>
          <View style={styles.profileText}>
            <Text style={styles.role}>
              Desenvolvido por
            </Text>

            <Text style={styles.name}>
              José Correia Carvalho
            </Text>

            <Image
              source={require("../../assets/images/rubrica-dark.png")}
              style={styles.signature}
              resizeMode="contain"
            />
          </View>

          <Image
            source={require("../../assets/images/foto-jose.png")}
            style={styles.photo}
            resizeMode="cover"
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "transparent",
  },

  content: {
    flex: 1,
    paddingHorizontal: 12,
    paddingTop: 16,
    paddingBottom: 12,
    gap: 10,
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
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

  card: {
    padding: 14,
    gap: 9,
    borderRadius: 22,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  cardTitle: {
    flexShrink: 1,
    flexGrow: 1,
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 16,
  },

  body: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 22,
  },

  permissionStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginVertical: 2,
  },

  permissionText: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 12,
  },

  permissionGranted: {
    color: "#27965C",
  },

  permissionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "rgba(110,140,165,0.18)",
  },

  permissionButtonText: {
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 13,
  },

  about: {
    flexGrow: 1,
    flexShrink: 1,
    justifyContent: "center",
    paddingVertical: 14,
  },

  profile: {
    flexGrow: 1,
    flexShrink: 1,
    padding: 12,
    paddingVertical: 12,
    borderRadius: 22,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },

  profileText: {
    flex: 1,
    minWidth: 0,
  },

  role: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
  },

  name: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 16,
    marginTop: 8,
  },

  signature: {
    width: "100%",
    maxWidth: 120,
    height: 48,
    marginTop: 4,
  },

  photo: {
    width: 88,
    aspectRatio: 0.76,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
});