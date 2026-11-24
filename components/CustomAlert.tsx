
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors, fonts } from "../lib/theme";

export type AlertButton = {
  text: string;
  style?: "default" | "cancel" | "destructive";
  onPress?: () => void;
};

export type AlertData = {
  title: string;
  message: string;
  buttons?: AlertButton[];
};

type Props = {
  alert: AlertData | null;
  onClose: () => void;
};

export default function CustomAlert({ alert, onClose }: Props) {
  const buttons = alert?.buttons?.length
    ? alert.buttons
    : [{ text: "OK" }];

  const destructive = buttons.some(
    (button) => button.style === "destructive"
  );

  return (
    <Modal
      transparent
      visible={alert !== null}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.iconBox}>
            <Ionicons
              name={
                destructive
                  ? "trash-outline"
                  : "alert-circle-outline"
              }
              size={32}
              color={destructive ? "#FDA4AF" : colors.accent}
            />
          </View>

          <Text style={styles.title}>
            {alert?.title}
          </Text>

          <Text style={styles.message}>
            {alert?.message}
          </Text>

          <View style={styles.buttons}>
            {buttons.map((button: AlertButton, index) => (
              <Pressable
                key={`${button.text}-${index}`}
                accessibilityRole="button"
                onPress={() => {
                  onClose();
                  button.onPress?.();
                }}
                style={({ pressed }) => [
                  styles.button,
                  button.style === "cancel" &&
                    styles.cancelButton,
                  button.style === "destructive" &&
                    styles.destructiveButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.buttonText,
                    button.style === "destructive" &&
                      styles.destructiveText,
                  ]}
                >
                  {button.text}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.15)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },

  card: {
    width: "100%",
    maxWidth: 380,
    padding: 24,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(186,230,253,0.40)",
    backgroundColor: "rgba(12,24,38,0.30)",
    alignItems: "center",
    gap: 14,
  },

  iconBox: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "rgba(186,230,253,0.15)",
    borderWidth: 1,
    borderColor: "rgba(186,230,253,0.30)",
    justifyContent: "center",
    alignItems: "center",
  },

  title: {
    color: "#FFFFFF",
    fontFamily: fonts.semibold,
    fontSize: 21,
    textAlign: "center",
    textShadowColor: "rgba(0,0,0,0.65)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },

  message: {
    color: "#FFFFFF",
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 23,
    textAlign: "center",
    textShadowColor: "rgba(0,0,0,0.65)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },

  buttons: {
    flexDirection: "row",
    width: "100%",
    gap: 10,
    marginTop: 8,
  },

  button: {
    flex: 1,
    minHeight: 46,
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(186,230,253,0.40)",
    backgroundColor: "rgba(84,126,157,0.65)",
    justifyContent: "center",
    alignItems: "center",
  },

  cancelButton: {
    backgroundColor: "rgba(186,230,253,0.10)",
  },

  destructiveButton: {
    backgroundColor: "rgba(190,50,65,0.30)",
    borderColor: "rgba(253,164,175,0.45)",
  },

  buttonText: {
    color: "#FFFFFF",
    fontFamily: fonts.medium,
    fontSize: 13,
    textAlign: "center",
  },

  destructiveText: {
    color: "#FDA4AF",
  },

  pressed: {
    opacity: 0.65,
  },
});
