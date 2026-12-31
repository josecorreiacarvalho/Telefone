import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Linking,
  PermissionsAndroid,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import {
  placePhoneCall,
  phoneHistory,
  type CallCursor,
  type CallEntry,
} from "../../modules/phone-history";
import {
  describeCall,
  formatCallDuration,
  mergeCallPages,
} from "../../lib/callHistory";
import { dialNumber } from "../../lib/contactActions";
import { colors, fonts } from "../../lib/theme";

import CustomAlert, {
  type AlertData,
  type AlertButton,
} from "../../components/CustomAlert";

const permission = PermissionsAndroid.PERMISSIONS.READ_CALL_LOG;
const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export default function RecentScreen() {
  const [alert, setAlert] = useState<AlertData | null>(null);
  const showAlert = (title: string, message: string, buttons?: AlertButton[]) =>
    setAlert({ title, message, buttons });
  const [rows, setRows] = useState<CallEntry[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [next, setNext] = useState<CallCursor | null>(null);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(!!phoneHistory);
  const [paging, setPaging] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const generation = useRef(0);
  const dialLock = useRef(false);
  const permissionLock = useRef(false);

  const load = useCallback(async (cursor: CallCursor | null = null) => {
    if (!phoneHistory) return;
    const token = ++generation.current;
    const valid = () => token === generation.current;
    if (cursor) setPaging(true);
    else setBusy(true);
    setError(null);
    try {
      const granted = await PermissionsAndroid.check(permission);
      if (!valid()) return;
      setAllowed(granted);
      if (!granted) {
        setRows([]);
        setNext(null);
        return;
      }
      const result = await phoneHistory.getPage(
        cursor?.date ?? null,
        cursor?.id ?? null,
      );
      if (!valid()) return;
      setRows((current) => mergeCallPages(cursor ? current : [], result.items));
      setNext(result.next);
    } catch {
      if (valid()) {
        if (!cursor) {
          setRows([]);
          setNext(null);
        }
        setError(
          "Não foi possível ler o histórico. Confira a permissão e tente novamente.",
        );
      }
    } finally {
      if (valid()) {
        setBusy(false);
        setPaging(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "active" && !permissionLock.current) void load();
      });
      return () => {
        generation.current++;
        sub.remove();
      };
    }, [load]),
  );

  const authorize = async () => {
    if (permissionLock.current) return;
    permissionLock.current = true;
    setRequesting(true);
    try {
      const result = await PermissionsAndroid.request(permission, {
        title: "Histórico de chamadas",
        message:
          "O Telefone precisa ler o histórico do Android para mostrar suas chamadas recentes.",
        buttonPositive: "Continuar",
        buttonNegative: "Agora não",
      });
      setBlocked(result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN);
      await load();
    } catch {
      showAlert(
        "Histórico",
        "Não foi possível solicitar a permissão nesta instalação.",
      );
    } finally {
      permissionLock.current = false;
      setRequesting(false);
    }
  };
  const openSettings = () => {
    void Linking.openSettings().catch(() =>
      showAlert(
        "Permissões",
        "Abra as configurações do app Telefone no Android.",
      ),
    );
  };
  const dial = async (number: string) => {
    if (dialLock.current) return;
    dialLock.current = true;
    try {
      await placePhoneCall(number);
    } catch {
      showAlert("Ligar", "Não foi possível abrir o discador.");
    } finally {
      dialLock.current = false;
    }
  };
  const toggleSelection = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  };

  const startSelection = (id: string) => {
    if (requesting) return;
    setSelectionMode(true);
    setSelectedIds([id]);
  };

  const cancelSelection = () => {
    setSelectionMode(false);
    setSelectedIds([]);
  };

  const selectAll = () => {
    setSelectedIds((current) =>
      rows.every((item) => current.includes(item.id))
        ? []
        : rows.map((item) => item.id),
    );
  };

  const confirmDeleteSelected = () => {
    if (!selectedIds.length || requesting) return;

    const ids = [...selectedIds];

    showAlert(
      "Excluir chamadas?",
      `Deseja excluir ${ids.length} chamada(s) selecionada(s) do histórico?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: () => void deleteSelected(ids),
        },
      ],
    );
  };

  const deleteSelected = async (ids: string[]) => {
    if (!phoneHistory || permissionLock.current) return;

    permissionLock.current = true;
    setRequesting(true);

    try {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.WRITE_CALL_LOG,
      );

      if (result !== PermissionsAndroid.RESULTS.GRANTED) {
        showAlert(
          "Histórico",
          "O Android não autorizou a exclusão de chamadas.",
        );
        return;
      }

      for (const id of ids) {
        await phoneHistory.deleteCalls(id);
      }

      cancelSelection();
    } catch {
      showAlert(
        "Histórico",
        "Não foi possível concluir a exclusão das chamadas.",
      );
    } finally {
      await load();
      permissionLock.current = false;
      setRequesting(false);
    }
  };

  const confirmDelete = (id: string | null) => {
    showAlert(
      id === null ? "Limpar histórico?" : "Excluir chamada?",
      id === null
        ? "Todas as chamadas do histórico do Android serão excluídas."
        : "Esta chamada será excluída do histórico do Android.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: () => void deleteCalls(id),
        },
      ],
    );
  };

  const deleteCalls = async (id: string | null) => {
    if (!phoneHistory || permissionLock.current) return;
    permissionLock.current = true;
    setRequesting(true);
    try {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.WRITE_CALL_LOG,
      );
      if (result !== PermissionsAndroid.RESULTS.GRANTED) {
        showAlert(
          "Histórico",
          "O Android não autorizou a exclusão de chamadas.",
        );
        return;
      }
      await phoneHistory.deleteCalls(id);
      await load();
    } catch {
      showAlert(
        "Histórico",
        "Não foi possível excluir do histórico do Android.",
      );
    } finally {
      permissionLock.current = false;
      setRequesting(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text style={styles.eyebrow}>TELEFONE</Text>
            <Text style={styles.title}>Recentes</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Atualizar histórico"
            disabled={!phoneHistory || busy || paging || requesting}
            onPress={() => void load()}
            style={[
              styles.iconButton,
              (!phoneHistory || busy || paging || requesting) &&
                styles.disabled,
            ]}
          >
            {busy ? (
              <ActivityIndicator color={colors.accent} />
            ) : (
              <Ionicons
                name="refresh-outline"
                size={22}
                color={colors.accent}
              />
            )}
          </Pressable>
        </View>
        {allowed && rows.length > 0 && selectionMode && (
            <View style={styles.row}>
              <Pressable
                disabled={requesting}
                onPress={cancelSelection}
                style={styles.iconButton}
              >
                <Ionicons
                  name="close-outline"
                  size={24}
                  color={colors.accent}
                />
              </Pressable>

              <Text style={[styles.actionText, styles.flex]}>
                {selectedIds.length} selecionados
              </Text>

              <Pressable
                accessibilityLabel="Selecionar todos os registros carregados"
                disabled={requesting}
                onPress={selectAll}
                style={styles.iconButton}
              >
                <Ionicons
                  name="checkbox-outline"
                  size={23}
                  color={colors.accent}
                />
              </Pressable>

              <Pressable
                accessibilityLabel="Excluir chamadas selecionadas"
                disabled={!selectedIds.length || requesting}
                onPress={confirmDeleteSelected}
                style={[
                  styles.iconButton,
                  (!selectedIds.length || requesting) && styles.disabled,
                ]}
              >
                <Ionicons name="trash-outline" size={23} color="#FF4545" />
              </Pressable>
            </View>
        )}
        <Text style={styles.subtitle}>
          Suas chamadas feitas, recebidas e perdidas.
        </Text>
      </View>
      {!phoneHistory ? (
        <View style={styles.notice}>
          <Ionicons name="time-outline" size={38} color={colors.accent} />
          <Text style={styles.name}>Histórico de chamadas</Text>
          <Text style={styles.body}>
            Instale o APK de teste do Telefone para acessar o histórico do
            Android.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/keypad")}
            style={styles.action}
          >
            <Text style={styles.actionText}>Abrir teclado</Text>
          </Pressable>
        </View>
      ) : allowed === false ? (
        <View style={styles.notice}>
          <Ionicons
            name="shield-checkmark-outline"
            size={38}
            color={colors.accent}
          />
          <Text style={styles.name}>Acesso ao histórico</Text>
          <Text style={styles.body}>
            Autorize o acesso para mostrar suas chamadas. Se a opção não
            aparecer nas permissões, o Android pode ter restringido o acesso
            nesta instalação.
          </Text>
          {!blocked && (
            <Pressable
              accessibilityRole="button"
              disabled={requesting}
              onPress={() => void authorize()}
              style={[styles.action, requesting && styles.disabled]}
            >
              <Text style={styles.actionText}>
                {requesting ? "Aguarde…" : "Autorizar histórico"}
              </Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={openSettings}
            style={styles.secondary}
          >
            <Text style={styles.actionText}>Permissões no Android</Text>
          </Pressable>
        </View>
      ) : busy && !rows.length ? (
        <View style={styles.empty}>
          <ActivityIndicator color={colors.accent} size="large" />
          <Text style={styles.body}>Carregando chamadas…</Text>
        </View>
      ) : (
        <FlatList
          data={rows}
          extraData={{ selectionMode, selectedIds, requesting }}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshing={busy}
          onRefresh={() => void load()}
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={7}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="time-outline" size={38} color={colors.accent} />
              <Text style={styles.body}>
                {error || "Nenhuma chamada registrada."}
              </Text>
              {error && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void load()}
                  style={styles.action}
                >
                  <Text style={styles.actionText}>Tentar novamente</Text>
                </Pressable>
              )}
            </View>
          }
          ListFooterComponent={
            next ? (
              <View style={styles.footer}>
                {error && <Text style={styles.body}>{error}</Text>}
                <Pressable
                  accessibilityRole="button"
                  disabled={busy || paging}
                  onPress={() => void load(next)}
                  style={[styles.action, (busy || paging) && styles.disabled]}
                >
                  <Text style={styles.actionText}>
                    {paging ? "Carregando…" : "Carregar mais"}
                  </Text>
                </Pressable>
              </View>
            ) : undefined
          }
          renderItem={({ item }) => {
            const number = item.number ? dialNumber(item.number) : null;
            const title =
              item.name?.trim() ||
              item.number ||
              (item.presentation === 2
                ? "Número privado"
                : "Número desconhecido");
            const missed = item.type === 3;
            const callColor =
              missed || item.type === 5
                ? "#F87171"
                : item.type === 1
                  ? "#86EFAC"
                  : colors.accent;
            const callIcon =
              missed || item.type === 5
                ? "phone-missed"
                : item.type === 2
                  ? "phone-outgoing"
                  : item.type === 1
                    ? "phone-incoming"
                    : "phone";
            const duration = formatCallDuration(item.duration);
            const date =
              Number.isFinite(item.date) && item.date > 0
                ? dateFormat.format(item.date)
                : "Data indisponível";
            return (
              <Pressable
                disabled={requesting}
                delayLongPress={450}
                onLongPress={() => {
                  if (!selectionMode) startSelection(item.id);
                }}
                onPress={() => {
                  if (selectionMode) toggleSelection(item.id);
                }}
                style={[
                  styles.callCard,
                  selectionMode &&
                    selectedIds.includes(item.id) && {
                      borderColor: colors.accent,
                    },
                ]}
              >
                <View style={styles.callIcon}>
                  <MaterialCommunityIcons
                    name={callIcon}
                    size={23}
                    color={callColor}
                  />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.name} numberOfLines={2}>
                    {title}
                  </Text>
                  {!!item.operadora?.trim() && (
                    <Text style={styles.operadora}>
                      {item.operadora.trim()}
                    </Text>
                  )}
                  {item.name && item.number && item.name !== item.number && (
                    <Text style={styles.body}>{item.number}</Text>
                  )}
                  <Text style={[styles.meta, { color: callColor }]}>
                    {item.type === 1
                      ? "Chamada recebida"
                      : item.type === 2
                        ? "Chamada feita"
                        : item.type === 3
                          ? "Chamada perdida"
                          : describeCall(item.type)}
                  </Text>
                  <Text style={styles.dateMeta}>{date}</Text>
                  <View style={styles.durationRow}>
                    <Ionicons
                      name="time-outline"
                      size={13}
                      color={colors.accent}
                    />
                    <Text style={styles.durationText}>
                      {duration ||
                        (missed || item.type === 5
                          ? "Não atendida"
                          : item.duration === 0
                            ? "0 s"
                            : "Indisponível")}
                    </Text>
                  </View>
                </View>
                {selectionMode ? (
                  <Ionicons
                    name={
                      selectedIds.includes(item.id)
                        ? "checkbox"
                        : "square-outline"
                    }
                    size={26}
                    color={
                      selectedIds.includes(item.id)
                        ? colors.accent
                        : colors.muted
                    }
                  />
                ) : (
                  <View style={styles.callActions}>
                    {number && (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Ligar para ${title}`}
                        onPress={() => void dial(number)}
                        style={styles.iconButton}
                      >
                        <Ionicons
                          name="call-outline"
                          size={21}
                          color={colors.accent}
                        />
                      </Pressable>
                    )}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Excluir chamada de ${title}`}
                      disabled={requesting}
                      onPress={() => confirmDelete(item.id)}
                      style={[styles.iconButton, requesting && styles.disabled]}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={21}
                        color="#FF4545"
                      />
                    </Pressable>
                  </View>
                )}
              </Pressable>
            );
          }}
        />
      )}
      <CustomAlert alert={alert} onClose={() => setAlert(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "transparent",
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  header: {
    padding: 20,
    paddingHorizontal: 12,
    paddingTop: 0,
    paddingBottom: 5,
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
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
    lineHeight: 15,
    marginTop: 3,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  notice: {
    margin: 20,
    marginTop: 4,
    padding: 20,
    gap: 14,
    width: "90%",
    maxWidth: 560,
    alignSelf: "center",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  list: {
    paddingHorizontal: 12,
    paddingBottom: 90,
    gap: 6,
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
  },
  callCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 9,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  callIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "rgba(186,230,253,0.13)",
    alignItems: "center",
    justifyContent: "center",
  },
  name: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 15,
  },
  body: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 21,
  },
  meta: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    marginTop: 5,
    lineHeight: 17,
  },
  dateMeta: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 17,
  },
  durationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 3,
  },
  durationText: {
    flexShrink: 1,
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  callActions: {
    flexDirection: "column",
    alignItems: "center",
    alignSelf: "stretch",
    justifyContent: "space-between",
    gap: 14,
  },
  empty: {
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  action: {
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: "#547E9D",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
  },
secondary: {
  minHeight: 20,
  justifyContent: "center",
  alignItems: "center",
  padding: 0,
  marginTop: -8,
  marginBottom: -4,
},
  actionText: {
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 13,
  },
  disabled: {
    opacity: 0.5,
  },
  footer: {
    gap: 10,
    paddingTop: 6,
  },
  operadora: {
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 17,
  },
});
