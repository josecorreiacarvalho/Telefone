import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  Linking,
  Vibration,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors, fonts } from "../lib/theme";
import { dialUrl, pressDialKey } from "../lib/keypad";
import { placePhoneCall } from "../modules/phone-history";

const rows = [
  [
    { key: "1", letters: "" },
    { key: "2", letters: "ABC" },
    { key: "3", letters: "DEF" },
  ],
  [
    { key: "4", letters: "GHI" },
    { key: "5", letters: "JKL" },
    { key: "6", letters: "MNO" },
  ],
  [
    { key: "7", letters: "PQRS" },
    { key: "8", letters: "TUV" },
    { key: "9", letters: "WXYZ" },
  ],
  [
    { key: "*", letters: "" },
    { key: "0", letters: "+" },
    { key: "#", letters: "" },
  ],
];

export function KeypadScreen() {
  const [number, setNumber] = useState("");
  const { number: numeroRecebido } = useLocalSearchParams<{
    number?: string;
  }>();

  useEffect(() => {
    if (typeof numeroRecebido === "string" && numeroRecebido.length > 0) {
      setNumber(numeroRecebido);
    }
  }, [numeroRecebido]);
  useEffect(() => {
    let active = true;

    const receberNumero = (url: string | null | undefined) => {
      if (!active || !url?.startsWith("tel:")) return;

      try {
        const numero = decodeURIComponent(url.slice(4));
        setNumber(numero);
      } catch {
        // Ignora endereços inválidos.
      }
    };

    Linking.getInitialURL().then(receberNumero);

    const subscription = Linking.addEventListener("url", ({ url }) => {
      receberNumero(url);
    });

    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  const [opening, setOpening] = useState(false);
  const openingLock = useRef(false);
  const longZero = useRef(false);
  const longDelete = useRef(false);
  const { height } = useWindowDimensions();
  const keyHeight = height < 680 ? 50 : height < 800 ? 58 : 66;
  const valid = dialUrl(number) !== null;
  const press = (key: string) => {
    Vibration.vibrate(100);
    setNumber((current) => pressDialKey(current, key));
  };

  const call = async () => {
    const url = dialUrl(number);
    if (!url || openingLock.current) return;

    openingLock.current = true;
    setOpening(true);

    try {
      await placePhoneCall(number);
    } catch (error) {
      Alert.alert(
        "Erro ao ligar",
        error instanceof Error
          ? error.message
          : "Não foi possível realizar a chamada.",
      );
    } finally {
      openingLock.current = false;
      setOpening(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View>
          <Text style={styles.eyebrow}>TELEFONE</Text>
          <Text style={styles.title}>Teclado</Text>
          <Text style={styles.subtitle}>Um toque para se conectar.</Text>
        </View>

        <View style={styles.body}>
          <View style={styles.display}>
            <View style={styles.numberArea}>
              <TextInput
                accessibilityLabel="Número de telefone"
                value={number}
                onChangeText={(text) =>
                  setNumber(text.replace(/[^\d+*#]/g, ""))
                }
                placeholder="Digite um número"
                placeholderTextColor={colors.muted}
                style={[
                  styles.number,
                  {
                    fontSize: number
                      ? number.length > 16
                        ? 20
                        : number.length > 12
                          ? 25
                          : 31
                      : 16,
                    padding: 0,
                    minHeight: 48,
                  },
                ]}
                editable={!opening}
                showSoftInputOnFocus={false}
                contextMenuHidden={false}
                autoCorrect={false}
                autoCapitalize="none"
                selectionColor={colors.accent}
                underlineColorAndroid="transparent"
              />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Apagar último dígito. Segure para limpar tudo."
              disabled={!number || opening}
              delayLongPress={450}
              onPressIn={() => {
                longDelete.current = false;
              }}
              onLongPress={() => {
                longDelete.current = true;
                press("clear");
              }}
              onPress={() => {
                if (!longDelete.current) press("delete");
              }}
              style={({ pressed }) => [
                styles.erase,
                (!number || opening) && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name="backspace-outline"
                size={25}
                color={colors.accent}
              />
            </Pressable>
          </View>

          <View style={styles.keyboard}>
            {rows.map((row, index) => (
              <View key={index} style={styles.row}>
                {row.map(({ key, letters }) => (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityLabel={
                      key === "0"
                        ? "0. Segure para inserir mais."
                        : key === "*"
                          ? "Asterisco"
                          : key === "#"
                            ? "Cerquilha"
                            : key
                    }
                    disabled={opening}
                    delayLongPress={450}
                    onPressIn={() => {
                      if (key === "0") longZero.current = false;
                    }}
                    onLongPress={
                      key === "0"
                        ? () => {
                            longZero.current = true;
                            press("+");
                          }
                        : undefined
                    }
                    onPress={() => {
                      if (key !== "0" || !longZero.current) press(key);
                    }}
                    style={({ pressed }) => [
                      styles.key,
                      { minHeight: keyHeight },
                      opening && styles.disabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    <LinearGradient
                      colors={["#657D94", "#354E66", "#23384D"]}
                      locations={[0, 0.45, 1]}
                      style={styles.keyGradient}
                    />

                    <Text style={styles.keyNumber}>{key}</Text>
                    <Text style={styles.letters}>{letters || " "}</Text>
                  </Pressable>
                ))}
              </View>
            ))}
          </View>

          <Text style={styles.hint}>
            Segure 0 para +. Segure apagar para limpar.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Abrir número no aplicativo Telefone"
            disabled={!valid || opening}
            onPress={() => void call()}
            style={({ pressed }) => [
              styles.callButton,
              (!valid || opening) && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            {opening ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Ionicons name="call-outline" size={24} color="#FFFFFF" />
            )}
            <Text style={styles.callText}>
              {opening ? "Abrindo…" : "Ligar"}
            </Text>
          </Pressable>
          <Text style={styles.footnote}>
            Confirme a chamada no aplicativo Telefone.
          </Text>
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
    flexGrow: 1,
    width: "100%",
    maxWidth: 550,
    alignSelf: "center",
    paddingHorizontal: 12,
    paddingTop: 22,
    paddingBottom: 18,
    gap: 24,
    justifyContent: "space-between",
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
  body: {
    gap: 14,
  },
  display: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 90,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  numberArea: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
  },
  number: {
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 31,
    textAlign: "center",
  },
  placeholder: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 16,
    textAlign: "center",
  },
  erase: {
    width: 44,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  keyboard: {
    gap: 9,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  key: {
    flex: 1,
    minWidth: 0,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "#8CA8C0",
    borderTopColor: "#B4C9DB",
    borderBottomColor: "#152536",
    borderBottomWidth: 5,
    backgroundColor: "#23384D",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
    overflow: "hidden",
    elevation: 8,
  },

  keyGradient: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    borderRadius: 17,
  },

  keyNumber: {
    color: "#FFFFFF",
    fontFamily: fonts.regular,
    fontSize: 30,
    lineHeight: 37,
    textShadowColor: "rgba(0, 0, 0, 0.45)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 2,
  },

  letters: {
    color: "#B8D5ED",
    fontFamily: fonts.medium,
    fontSize: 9,
    letterSpacing: 1.8,
    lineHeight: 13,
  },
  hint: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 10,
    textAlign: "center",
  },
  callButton: {
    minHeight: 52,
    borderRadius: 17,
    backgroundColor: "#547E9D",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 12,
  },
  callText: {
    color: "#FFFFFF",
    fontFamily: fonts.medium,
    fontSize: 16,
  },
  footnote: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 10,
    textAlign: "center",
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.97 }],
  },
});
