import React, { useEffect, useRef, useState } from "react";

import {
  View,
  Text,
  Image,
  StyleSheet,
  Pressable,
  ScrollView,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";

import AppBackground from "../../components/AppBackground";
import CustomAlert from "../../components/CustomAlert";

import { addActivity } from "../../utils/activityStorage";

const BLUE = "#123B68";
const GREEN = "#287D60";

type ActivityType = "Caminhada" | "Corrida";
type GpsQuality = "idle" | "waiting" | "good" | "weak" | "paused" | "unavailable";

type Point = {
  latitude: number;
  longitude: number;
  timestamp: number;
};

function calculateDistance(a: Point, b: Point): number {
  const rad = Math.PI / 180;

  const dLat = (b.latitude - a.latitude) * rad;
  const dLon = (b.longitude - a.longitude) * rad;

  const value =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(dLon / 2) ** 2;

  return (
    6371000 *
    2 *
    Math.atan2(Math.sqrt(value), Math.sqrt(Math.max(0, 1 - value)))
  );
}

function formatTime(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

function formatNumber(value: number, digits: number): string {
  return value.toFixed(digits).replace(".", ",");
}

export default function HomeScreen() {
  const [activityType, setActivityType] = useState<ActivityType>("Caminhada");

  const [status, setStatus] = useState<
    "idle" | "starting" | "running" | "paused"
  >("idle");

  const [seconds, setSeconds] = useState(0);
  const [meters, setMeters] = useState(0);
  const [gpsMessage, setGpsMessage] = useState("Pronto para começar");
  const [gpsQuality, setGpsQuality] = useState<GpsQuality>("idle");
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);

  const locationSubscription = useRef<Location.LocationSubscription | null>(
    null,
  );

  const previousPoint = useRef<Point | null>(null);
  const activeRef = useRef(false);
  const pausedRef = useRef(false);
  const startingRef = useRef(false);
  const sessionRef = useRef(0);
  const metersRef = useRef(0);
  const secondsRef = useRef(0);
  const typeRef = useRef<ActivityType>("Caminhada");

  const [alertData, setAlertData] = useState<{
    visible: boolean;
    title: string;
    message: string;
    type: "info" | "success" | "error" | "confirm";
  }>({
    visible: false,
    title: "",
    message: "",
    type: "info",
  });

  function showAlert(
    title: string,
    message: string,
    type: "info" | "success" | "error" = "info",
  ) {
    setAlertData({
      visible: true,
      title,
      message,
      type,
    });
  }

  function closeAlert() {
    setAlertData((current) => ({
      ...current,
      visible: false,
    }));
  }

  useEffect(() => {
    if (status !== "running") return;

    const timer = setInterval(() => {
      secondsRef.current += 1;
      setSeconds(secondsRef.current);
    }, 1000);

    return () => clearInterval(timer);
  }, [status]);

  useEffect(() => {
    return () => {
      activeRef.current = false;
      sessionRef.current += 1;
      locationSubscription.current?.remove();
      locationSubscription.current = null;
    };
  }, []);

  async function startActivity() {
    if (startingRef.current || activeRef.current) return;

    startingRef.current = true;
    const session = ++sessionRef.current;

    setStatus("starting");
    setGpsMessage("Verificando GPS...");
    setGpsQuality("waiting");
    setGpsAccuracy(null);

    try {
      const permission = await Location.requestForegroundPermissionsAsync();

      if (permission.status !== "granted") {
        throw new Error(
          "Permita o acesso à localização para registrar sua caminhada.",
        );
      }

      const enabled = await Location.hasServicesEnabledAsync();

      if (!enabled) {
        throw new Error("Ative a localização (GPS) do celular.");
      }

      if (session !== sessionRef.current) return;

      locationSubscription.current?.remove();
      locationSubscription.current = null;

      previousPoint.current = null;
      metersRef.current = 0;
      secondsRef.current = 0;
      typeRef.current = activityType;

      setMeters(0);
      setSeconds(0);

      activeRef.current = true;
      pausedRef.current = false;

      const subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          distanceInterval: 5,
          timeInterval: 2000,
        },
        (location) => {
          if (
            session !== sessionRef.current ||
            !activeRef.current ||
            pausedRef.current
          ) {
            return;
          }

          const accuracy = location.coords.accuracy;
          setGpsAccuracy(accuracy);
          setGpsQuality(accuracy == null || accuracy > 35 ? "weak" : "good");

          if (accuracy == null || accuracy > 35) {
            setGpsMessage("Aguardando melhor sinal GPS...");
            return;
          }

          const currentPoint: Point = {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
            timestamp: location.timestamp,
          };

          const previous = previousPoint.current;

          if (!previous) {
            previousPoint.current = currentPoint;
            setGpsMessage("GPS ativo");
            return;
          }

          const elapsed = (currentPoint.timestamp - previous.timestamp) / 1000;

          if (elapsed <= 0) return;

          const distance = calculateDistance(previous, currentPoint);

          const speedMetersPerSecond = distance / elapsed;

          // Desconsidera pequenos movimentos causados
          // pelo GPS e saltos de posição impossíveis.
          if (distance < 2) return;

          if (speedMetersPerSecond > 8) {
            previousPoint.current = currentPoint;
            setGpsMessage("Ajustando sinal GPS...");
            return;
          }

          metersRef.current += distance;
          setMeters(metersRef.current);

          previousPoint.current = currentPoint;
          setGpsMessage("GPS ativo");
        },
        (error) => {
          if (session === sessionRef.current) {
            setGpsMessage(`Erro de localização: ${error}`);
            setGpsQuality("unavailable");
            setGpsAccuracy(null);
          }
        },
      );

      if (session !== sessionRef.current || !activeRef.current) {
        subscription.remove();
        return;
      }

      locationSubscription.current = subscription;
      setStatus("running");
      setGpsMessage("Aguardando posição GPS...");
      setGpsQuality("waiting");
    } catch (error) {
      if (session === sessionRef.current) {
        activeRef.current = false;
        pausedRef.current = false;
        locationSubscription.current?.remove();
        locationSubscription.current = null;

        setStatus("idle");
        setGpsMessage("GPS indisponível");
        setGpsQuality("unavailable");
        setGpsAccuracy(null);

        showAlert(
          "Não foi possível iniciar",
          error instanceof Error
            ? error.message
            : "Verifique a localização do celular.",
          "error",
        );
      }
    } finally {
      startingRef.current = false;
    }
  }

  function togglePause() {
    if (status === "running") {
      pausedRef.current = true;
      previousPoint.current = null;

      setStatus("paused");
      setGpsMessage("Atividade pausada");
      setGpsQuality("paused");
      return;
    }

    if (status === "paused") {
      previousPoint.current = null;
      pausedRef.current = false;

      setStatus("running");
      setGpsMessage("Retomando GPS...");
      setGpsQuality("waiting");
      setGpsAccuracy(null);
    }
  }

  
async function finishActivity() {
  if (!activeRef.current) return;

  activeRef.current = false;
  pausedRef.current = false;
  sessionRef.current += 1;

  locationSubscription.current?.remove();
  locationSubscription.current = null;
  previousPoint.current = null;

  const finalDistance = metersRef.current;
  const finalSeconds = secondsRef.current;
  const finalType = typeRef.current;

  setStatus("idle");
  setActivityType("Caminhada");
  setGpsMessage("Pronto para começar");
  setGpsQuality("idle");
  setGpsAccuracy(null);

  metersRef.current = 0;
  secondsRef.current = 0;

  setMeters(0);
  setSeconds(0);

  if (finalSeconds === 0 && finalDistance === 0) {
    return;
  }

  try {
    await addActivity({
      type: finalType,
      distanceMeters: finalDistance,
      durationSeconds: finalSeconds,
    });

    showAlert(
      "Atividade salva!",
      `${finalType}\n\n` +
        `Distância: ${formatNumber(finalDistance / 1000, 2)} km\n` +
        `Tempo: ${formatTime(finalSeconds)}`,
      "success"
    );
  } catch {
    showAlert(
      "Erro ao salvar",
      "Não foi possível salvar a atividade. Tente novamente.",
      "error"
    );
  }
}


  function confirmFinish() {
    setAlertData({
      visible: true,
      title: "Finalizar atividade?",
      message: "O percurso será salvo no histórico.",
      type: "confirm",
    });
  }

  const speed = seconds > 0 ? (meters / seconds) * 3.6 : 0;

  const isActive = status === "running" || status === "paused";

  const gpsIndicator = {
    idle: { label: "GPS não iniciado", icon: "radio-button-off-outline", color: "#B8DDF4" },
    waiting: { label: "Aguardando GPS", icon: "hourglass-outline", color: "#E1C48A" },
    good: { label: "GPS bom", icon: "checkmark-circle-outline", color: "#72D9A9" },
    weak: { label: "GPS fraco", icon: "warning-outline", color: "#FFD27A" },
    paused: { label: "GPS pausado", icon: "pause-circle-outline", color: "#B8DDF4" },
    unavailable: { label: "GPS indisponível", icon: "alert-circle-outline", color: "#FF9A9A" },
  } as const;
  const gpsDisplay = gpsIndicator[gpsQuality];

  return (
    <AppBackground>
      <View style={styles.container}>
        <View style={styles.header}>
          <Image
            source={require("../../assets/images/caminhar-logo.png")}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentInner}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <Text style={styles.label}>DISTÂNCIA PERCORRIDA</Text>

            <Text style={styles.distance}>
              {formatNumber(meters / 1000, 2)}
              <Text style={styles.unit}> km</Text>
            </Text>

            <View style={styles.statsRow}>
              <View style={styles.stat}>
                <Ionicons name="time-outline" size={24} color={BLUE} />

                <Text style={styles.statValue}>{formatTime(seconds)}</Text>

                <Text style={styles.statLabel}>Tempo</Text>
              </View>

              <View style={styles.stat}>
                <Ionicons name="speedometer-outline" size={24} color={BLUE} />

                <Text style={styles.statValue}>
                  {formatNumber(speed, 1)} km/h
                </Text>

                <Text style={styles.statLabel}>Velocidade média</Text>
              </View>
            </View>

            <View style={styles.gpsIndicator}>
              <Ionicons
                name={gpsDisplay.icon}
                size={18}
                color={gpsDisplay.color}
              />
              <Text style={[styles.gpsIndicatorText, { color: gpsDisplay.color }]}>
                {gpsDisplay.label}
              </Text>
              {gpsAccuracy != null && (gpsQuality === "good" || gpsQuality === "weak") && (
                <Text style={styles.gpsAccuracy}>
                  ±{Math.round(gpsAccuracy)} m
                </Text>
              )}
            </View>
            <Text style={styles.gpsMessage}>{gpsMessage}</Text>

            {status !== "running" && status !== "paused" && (
              <>
                <View style={styles.activityRow}>
                  <Pressable
                    disabled={status === "starting"}
                    onPress={() => setActivityType("Caminhada")}
                    style={[
                      styles.activityChoice,
                      activityType === "Caminhada" && styles.activitySelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.activityText,
                        activityType === "Caminhada" &&
                          styles.activityTextSelected,
                      ]}
                    >
                      Caminhada
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={status === "starting"}
                    onPress={() => setActivityType("Corrida")}
                    style={[
                      styles.activityChoice,
                      activityType === "Corrida" && styles.activitySelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.activityText,
                        activityType === "Corrida" &&
                          styles.activityTextSelected,
                      ]}
                    >
                      Corrida
                    </Text>
                  </Pressable>
                </View>

                <Pressable
                  disabled={status === "starting"}
                  style={[
                    styles.startButton,
                    status === "starting" && styles.disabled,
                  ]}
                  onPress={() => void startActivity()}
                >
                  <Ionicons name="play" size={21} color="#FFFFFF" />

                  <Text style={styles.buttonText}>
                    {status === "starting"
                      ? "CONECTANDO GPS..."
                      : `INICIAR ${activityType.toUpperCase()}`}
                  </Text>
                </Pressable>
              </>
            )}

            {isActive && (
              <View style={styles.actionRow}>
                <Pressable
                  style={[styles.actionButton, styles.pauseButton]}
                  onPress={togglePause}
                >
                  <Ionicons
                    name={status === "paused" ? "play" : "pause"}
                    size={20}
                    color="#FFFFFF"
                  />

                  <Text style={styles.buttonText}>
                    {status === "paused" ? "CONTINUAR" : "PAUSAR"}
                  </Text>
                </Pressable>

                <Pressable
                  style={[styles.actionButton, styles.finishButton]}
                  onPress={confirmFinish}
                >
                  <Ionicons name="stop" size={18} color="#FFFFFF" />

                  <Text style={styles.buttonText}>FINALIZAR</Text>
                </Pressable>
              </View>
            )}
          </View>
        </ScrollView>
      </View>

      <CustomAlert
        visible={alertData.visible}
        title={alertData.title}
        message={alertData.message}
        type={alertData.type}
        onClose={closeAlert}
        onConfirm={() => {
          closeAlert();
          void finishActivity();
        }}
      />
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 70,
    paddingBottom: 90,
  },

  header: {
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },

  logo: {
    width: "100%",
    height: 130,
  },

  content: {
    flex: 1,
  },

  contentInner: {
    flexGrow: 1,
    justifyContent: "flex-end",
    paddingBottom: 30,
  },

  card: {
    backgroundColor: "rgba(12, 24, 38, 0.50)",
    borderRadius: 24,
    padding: 20,
  },

  label: {
    color: "#FFFFFF",
    fontFamily: "Poppins_600SemiBold",
    textAlign: "center",
    fontSize: 13,
  },

  distance: {
    color: "#FFFFFF",
    fontFamily: "Poppins_700Bold",
    fontSize: 43,
    textAlign: "center",
    marginTop: 8,
  },

  unit: {
    fontSize: 21,
  },

  statsRow: {
    flexDirection: "row",
    marginTop: 14,
  },

  stat: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },

  statValue: {
    color: "#FFFFFF",
    fontFamily: "Poppins_600SemiBold",
    fontSize: 17,
  },

  statLabel: {
    color: "#FFFFFF",
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
  },

  gpsIndicator: {
    flexDirection: "row",
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(184,221,244,0.30)",
    backgroundColor: "rgba(12,24,38,0.45)",
    marginTop: 14,
  },

  gpsIndicatorText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
  },

  gpsAccuracy: {
    color: "#E5EAF0",
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
  },

  gpsMessage: {
    color: "#FFFFFF",
    fontFamily: "Poppins_500Medium",
    fontSize: 11,
    textAlign: "center",
    marginTop: 12,
    marginBottom: 12,
  },

  activityRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },

  activityChoice: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.45)",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(18,59,104,0.30)",
  },

  activitySelected: {
    backgroundColor: "rgba(18,59,104,0.85)",
  },

  activityText: {
    color: "#FFFFFF",
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
  },

  activityTextSelected: {
    color: "#FFFFFF",
  },

  startButton: {
    backgroundColor: GREEN,
    borderRadius: 16,
    paddingVertical: 15,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },

  disabled: {
    opacity: 0.6,
  },

  actionRow: {
    flexDirection: "row",
    gap: 10,
  },

  actionButton: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 5,
  },

  pauseButton: {
    backgroundColor: "#376A98",
  },

  finishButton: {
    backgroundColor: "#B54A4A",
  },

  buttonText: {
    color: "#FFFFFF",
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
  },
});
