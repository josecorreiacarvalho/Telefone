import { useState } from "react";
import {
  Alert,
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
  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <View style={styles.content}>
        <View>
          <Text style={styles.eyebrow}>TELEFONE</Text>
          <Text style={styles.title}>Ajustes</Text>
          <Text style={styles.subtitle}>Seu telefone, do seu jeito.</Text>
        </View>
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
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </View>
        </Pressable>
        {phoneHistory?.requestDefaultDialer && (
          <Pressable
            accessibilityRole="button"
            onPress={() => void chooseDialer()}
            style={styles.card}
          >
            <Text style={styles.cardTitle}>Definir como discador padrão</Text>
          </Pressable>
        )}
        <View style={styles.card}>
          <View style={styles.row}>
            <Ionicons name="call-outline" size={26} color={colors.accent} />
            <Text style={styles.cardTitle}>Sobre o aplicativo</Text>
          </View>
          <Text style={styles.body}>
            Telefone · versão {Constants.expoConfig?.version ?? "1.0.5"}
          </Text>
          <Text style={styles.body}>
            Um visual feito para você, sem anúncios.
          </Text>
        </View>
        <View style={styles.profile}>
          <View style={styles.profileText}>
            <Text style={styles.role}>Desenvolvido por</Text>
            <Text style={styles.name}>José C Carvalho</Text>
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
                <Text style={styles.cardTitle}>Como usar</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Fechar instruções"
                  onPress={() => setHelp(false)}
                  style={styles.close}
                >
                  <Ionicons name="close" size={25} color={colors.text} />
                </Pressable>
              </View>
              <ScrollView contentContainerStyle={styles.helpContent}>
                <Text style={styles.cardTitle}>Teclado</Text>
                <Text style={styles.body}>
                  Digite o número e toque em Ligar. Nesta prévia, o botão abre o
                  aplicativo Telefone atual do Android para você confirmar a
                  chamada.
                </Text>
                <Text style={styles.body}>
                  Segure 0 para inserir + no começo do número. Toque em apagar
                  para retirar um caractere ou segure para limpar tudo.
                </Text>
                <Text style={styles.cardTitle}>Nesta versão</Text>
                <Text style={styles.body}>
                  Favoritos mostra as estrelas da agenda do Android, após
                  autorizar o acesso aos contatos. Toque em uma pessoa para ver
                  seus telefones. No APK de teste, Recentes lê o histórico do
                  Android quando a permissão é autorizada. No Expo Go, essa
                  lista fica indisponível. Para testar as telas de chamada,
                  escolha o Telefone como discador padrão em Ajustes.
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
    flex: 1,
    padding: 16,
    paddingTop: 16,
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
