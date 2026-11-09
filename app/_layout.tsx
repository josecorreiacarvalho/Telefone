import { Stack } from "expo-router";
import { ImageBackground, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  useFonts,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from "@expo-google-fonts/poppins";

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });
  if (!loaded && !error) return <View style={styles.loading} />;
  return (
    <ImageBackground
      source={require("../assets/images/telefone-fundo.png")}
      resizeMode="cover"
      style={styles.background}
    >
      <View style={styles.overlay}>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: "transparent" },
          }}
        />
      </View>
    </ImageBackground>
  );
}
const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: "#304657" },
  background: { flex: 1 },
  overlay: { flex: 1, backgroundColor: "rgba(21,35,49,0.12)" },
});
