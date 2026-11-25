import { useEffect, useState } from "react";
import {
  Alert,
  AppState,
  Image,
  Modal,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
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

    await phoneHistory?.requestDefaultDialer?.();
  } catch {
    Alert.alert(
      "Telefone",
      "Não foi possível abrir a seleção do discador padrão.",
    );
  }
}

export default function SettingsScreen() {
  const [help, setHelp] = useState(false);
  const [overlayAllowed, setOverlayAllowed] = useState<boolean | null>(null);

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
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View>
          <Text style={styles.eyebrow}>TELEFONE</Text>

          <Text style={styles.title}>Ajustes</Text>

          <Text style={styles.subtitle}>
            Seu telefone, do seu jeito.
          </Text>
        </View>

        {/* COMO USAR */}

        <Pressable
          accessibilityRole="button"
          onPress={() => setHelp(true)}
          style={styles.card}
        >
          <View style={styles.row}>
            <Ionicons
              name="help-circle-outline"
              size={26}
              color={colors.accent}
            />

            <Text style={styles.cardTitle}>Como usar</Text>

            <Ionicons
              name="chevron-forward"
              size={20}
              color={colors.muted}
            />
          </View>
        </Pressable>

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

        <View style={styles.card}>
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
            {Constants.expoConfig?.version ?? "1.0.5"}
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
              José C Carvalho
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
      </ScrollView>

      {/* MODAL COMO USAR */}

      <Modal
        transparent
        visible={help}
        animationType="fade"
        onRequestClose={() => setHelp(false)}
      >
        <View style={styles.overlay}>
          <SafeAreaView style={styles.helpSafe}>
            <View style={styles.helpPanel}>
              <View style={styles.helpHeader}>
                <Text style={styles.cardTitle}>
                  Como usar
                </Text>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Fechar instruções"
                  onPress={() => setHelp(false)}
                  style={styles.close}
                >
                  <Ionicons
                    name="close"
                    size={25}
                    color={colors.text}
                  />
                </Pressable>
              </View>

              <ScrollView
                contentContainerStyle={styles.helpContent}
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.cardTitle}>
                  Teclado
                </Text>

                <Text style={styles.body}>
                  Digite o número e toque em Ligar.
                  Defina o Telefone como discador padrão
                  para utilizar nossa tela de chamadas.
                </Text>

                <Text style={styles.body}>
                  Segure 0 para inserir + no começo do
                  número. Toque em apagar para retirar
                  um caractere ou segure para limpar tudo.
                </Text>

                <Text style={styles.cardTitle}>
                  Chamadas recebidas
                </Text>

                <Text style={styles.body}>
                  Autorize a sobreposição nos Ajustes
                  para exibir nosso card personalizado
                  de chamadas recebidas.
                </Text>

                <Text style={styles.body}>
                  Toque na foto do contato ou no botão
                  expandir para abrir a tela de chamada.
                  Utilize Atender ou Recusar para
                  controlar a ligação.
                </Text>

                <Text style={styles.body}>
                  Quando a sobreposição não estiver
                  autorizada, o aplicativo utilizará
                  a notificação do Android.
                </Text>

                <Text style={styles.cardTitle}>
                  Favoritos e Recentes
                </Text>

                <Text style={styles.body}>
                  Favoritos mostra as estrelas da agenda
                  do Android, após autorizar o acesso
                  aos contatos. Toque em uma pessoa
                  para ver seus telefones.
                </Text>

                <Text style={styles.body}>
                  Recentes mostra o histórico de chamadas
                  do Android quando a permissão está
                  autorizada.
                </Text>
              </ScrollView>
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "transparent",
  },

  content: {
    padding: 16,
    paddingTop: 16,
    paddingBottom: 90,
    gap: 16,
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

  profile: {
    padding: 12,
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

  overlay: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.55)",
  },

  helpSafe: {
    padding: 18,
    flexShrink: 1,
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
  },

  helpPanel: {
    flexShrink: 1,
    maxHeight: "100%",
    backgroundColor: "#354958",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 22,
    overflow: "hidden",
  },

  helpHeader: {
    paddingLeft: 18,
    paddingRight: 8,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
  },

  close: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },

  helpContent: {
    padding: 18,
    paddingTop: 6,
    gap: 14,
  },
});