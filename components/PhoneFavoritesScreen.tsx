import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  getPermissionsAsync,
  requestPermissionsAsync,
  type ContactsPermissionResponse,
} from "expo-contacts";
import { colors, fonts } from "../lib/theme";
import CustomAlert, { type AlertData } from "./CustomAlert";
import { placePhoneCall } from "../modules/phone-history";
import {
  initials,
  loadContacts,
  matchesContact,
  setContactFavorite,
  type ContactItem,
} from "../lib/contacts";

import {
  dialNumber,
  internationalNumber,
  suggestWhatsAppNumber,
} from "../lib/contactActions";

// Posições mantidas somente durante a execução do aplicativo.
const scrollPositions = { contacts: 0, favorites: 0 };

function Avatar({ contact }: { contact: ContactItem }) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <View style={styles.avatar}>
      {contact.image && failed !== contact.image ? (
        <Image
          source={{ uri: contact.image }}
          style={styles.avatarImage}
          contentFit="cover"
          onError={() => setFailed(contact.image)}
        />
      ) : (
        <Text style={styles.initials}>{initials(contact.name)}</Text>
      )}
    </View>
  );
}

export function PhoneFavoritesScreen({
  favoritesOnly = true,
}: {
  favoritesOnly?: boolean;
}) {
  const scrollKey = favoritesOnly ? "favorites" : "contacts";
  const listRef = useRef<FlatList<ContactItem>>(null);
  const pendingOffset = useRef<number | null>(
    favoritesOnly ? scrollPositions[scrollKey] : 0,
  );
  const viewportHeight = useRef(0);
  const contentHeight = useRef(0);
  const restoreScroll = () => {
    const offset = pendingOffset.current;
    if (
      offset === null ||
      !listRef.current ||
      viewportHeight.current <= 0 ||
      contentHeight.current <= 0
    )
      return;
    const maxOffset = Math.max(
      0,
      contentHeight.current - viewportHeight.current,
    );
    if (offset > maxOffset && busy) return;
    const target = Math.min(offset, maxOffset);
    pendingOffset.current = null;
    listRef.current.scrollToOffset({ offset: target, animated: false });
    scrollPositions[scrollKey] = target;
  };
  const [alert, setAlert] = useState<AlertData | null>(null);
  const showAlert = (title: string, message: string) =>
    setAlert({ title, message });
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [permission, setPermission] =
    useState<ContactsPermissionResponse | null>(null);
  const [busy, setBusy] = useState(true);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [revision, setRevision] = useState(0);
  const lastRevision = useRef(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected =
    contacts.find((contact) => contact.id === selectedId) ?? null;
  const [savingFavorite, setSavingFavorite] = useState(false);
  const favoriteLock = useRef(false);
  const mutationEpoch = useRef(0);
  const [waNumber, setWaNumber] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const openingLock = useRef(false);

  // Contatos sempre retorna ao início ao receber foco.
  // Favoritos mantém o comportamento anterior.
  useFocusEffect(
    useCallback(() => {
      if (favoritesOnly) return;
      scrollPositions.contacts = 0;
      pendingOffset.current = 0;
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
      const frame = requestAnimationFrame(() => {
        listRef.current?.scrollToOffset({ offset: 0, animated: false });
      });
      return () => cancelAnimationFrame(frame);
    }, [favoritesOnly]),
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const manualRefresh = revision !== lastRevision.current;
      lastRevision.current = revision;
      let ticket = revision;
      const read = async () => {
        if (favoriteLock.current) return;
        const current = ++ticket;
        const epoch = mutationEpoch.current;
        const valid = () =>
          active && current === ticket && epoch === mutationEpoch.current;
        try {
          if (Platform.OS === "web")
            throw new Error("Abra no celular para acessar seus contatos.");
          const access = await getPermissionsAsync();
          if (!valid()) return;
          setPermission(access);
          setError(null);
          // Não ativa o indicador de atualização a cada troca de aba.
          if (manualRefresh) setBusy(true);
          if (!access.granted) {
            setContacts([]);
            setSelectedId(null);
            setWaNumber(null);
            return;
          }
          const result = await loadContacts(valid);
          if (valid()) setContacts(result);
        } catch (reason) {
          if (valid()) {
            setContacts([]);
            setError(
              reason instanceof Error
                ? reason.message
                : "Não foi possível carregar seus contatos. Tente novamente.",
            );
          }
        } finally {
          if (active && current === ticket) setBusy(false);
        }
      };
      void read();
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "active") void read();
      });
      return () => {
        active = false;
        ticket++;
        sub.remove();
      };
    }, [revision]),
  );

  const authorize = async () => {
    if (asking) return;
    setAsking(true);
    try {
      await requestPermissionsAsync();
      setRevision((value) => value + 1);
    } catch {
      showAlert(
        "Contatos",
        "Não foi possível solicitar acesso. Tente novamente.",
      );
    } finally {
      setAsking(false);
    }
  };
  const openSettings = () => {
    void Linking.openSettings().catch(() =>
      showAlert(
        "Contatos",
        "Abra as configurações do Android e confira a permissão de Contatos para este aplicativo.",
      ),
    );
  };
  const filtered = useMemo(
    () =>
      contacts.filter(
        (contact) =>
          (!favoritesOnly || contact.favorite) &&
          matchesContact(contact, query),
      ),
    [contacts, query, favoritesOnly],
  );
  const denied = permission !== null && !permission.granted;
  useEffect(() => {
    if (!busy && !query.trim()) restoreScroll();
  }, [busy, filtered.length, query]);

  const closeContact = () => {
    setSelectedId(null);
    setWaNumber(null);
  };
  const toggleFavorite = async () => {
    if (!selected || favoriteLock.current || busy) return;
    if (Platform.OS !== "android") {
      showAlert(
        "Favoritos",
        "A marcação de favoritos nesta versão está disponível no Android.",
      );
      return;
    }
    const id = selected.id;
    const next = !selected.favorite;
    favoriteLock.current = true;
    mutationEpoch.current++;
    setSavingFavorite(true);
    try {
      await setContactFavorite(id, next);
      setContacts((current) =>
        current.map((contact) =>
          contact.id === id ? { ...contact, favorite: next } : contact,
        ),
      );
    } catch {
      showAlert(
        "Favoritos",
        "Não foi possível salvar o favorito. Confira a permissão de Contatos. Alguns contatos de contas ou diretórios podem ser somente leitura.",
      );
    } finally {
      favoriteLock.current = false;
      setSavingFavorite(false);
    }
  };
  const call = async (phone: string) => {
    if (openingLock.current) return;
    const number = dialNumber(phone);
    if (!number) {
      showAlert(
        "Ligar",
        "Não foi possível reconhecer este número. Confira o telefone cadastrado, incluindo o DDD.",
      );
      return;
    }
    openingLock.current = true;
    setOpening(true);
    try {
      await placePhoneCall(number);
      closeContact();
    } catch {
      showAlert(
        "Ligar",
        "Não foi possível iniciar a ligação. Confira se o Telefone está definido como discador padrão.",
      );
    } finally {
      openingLock.current = false;
      setOpening(false);
    }
  };
  const openWhatsApp = async () => {
    if (openingLock.current || waNumber === null) return;
    const number = internationalNumber(waNumber);
    if (!number) {
      showAlert(
        "WhatsApp",
        "Digite o número completo com +, código do país e DDD. Exemplo: +55 28 99999-1234.",
      );
      return;
    }
    openingLock.current = true;
    setOpening(true);
    try {
      try {
        await Linking.openURL(`whatsapp://send?phone=${number}`);
      } catch {
        await Linking.openURL(`https://wa.me/${number}`);
      }
      setWaNumber(null);
    } catch {
      showAlert(
        "WhatsApp",
        "Não foi possível abrir a conversa. Confira se o WhatsApp está instalado e se o número possui uma conta.",
      );
    } finally {
      openingLock.current = false;
      setOpening(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <View
        style={[
          styles.header,
          !favoritesOnly && {
            paddingBottom: 8,
            paddingHorizontal: 12,
          },
        ]}
      >
        <View style={styles.heading}>
          <View style={styles.headingText}>
            <Text style={styles.eyebrow}>TELEFONE</Text>
            <Text style={styles.title}>
              {favoritesOnly ? "Favoritos" : "Contatos"}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              favoritesOnly ? "Atualizar favoritos" : "Atualizar contatos"
            }
            disabled={busy || asking || savingFavorite}
            onPress={() => setRevision((value) => value + 1)}
            style={[
              styles.iconButton,
              (busy || asking || savingFavorite) && styles.disabled,
            ]}
          >
            {busy ? (
              <ActivityIndicator color={colors.accent} />
            ) : (
              <Ionicons
                name="refresh-outline"
                size={23}
                color={colors.accent}
              />
            )}
          </Pressable>
        </View>
        <Text style={styles.subtitle}>
          {favoritesOnly
            ? "Quem importa, sempre por perto."
            : "Sua agenda, mais próxima."}
        </Text>
        {permission?.granted && (
          <>
            <View style={styles.search}>
              <Ionicons name="search-outline" size={21} color={colors.muted} />
              <TextInput
                accessibilityLabel="Buscar por nome ou telefone"
                value={query}
                onChangeText={setQuery}
                placeholder="Buscar nome ou telefone"
                placeholderTextColor={colors.muted}
                style={styles.input}
                autoCorrect={false}
                autoCapitalize="none"
              />
              {!!query && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Limpar busca"
                  onPress={() => setQuery("")}
                  style={styles.clear}
                >
                  <Ionicons
                    name="close-circle"
                    size={21}
                    color={colors.muted}
                  />
                </Pressable>
              )}
            </View>
            <Text style={styles.count}>
              {busy
                ? "Carregando contatos…"
                : `${filtered.length} ${favoritesOnly ? (filtered.length === 1 ? "favorito" : "favoritos") : filtered.length === 1 ? "contato" : "contatos"}${query.trim() ? " na busca" : ""}`}
            </Text>
          </>
        )}
      </View>

      {error ? (
        <View style={styles.notice}>
          <Ionicons
            name="alert-circle-outline"
            size={36}
            color={colors.accent}
          />
          <Text style={styles.noticeTitle}>Não foi possível carregar</Text>
          <Text style={styles.body}>{error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setRevision((value) => value + 1)}
            style={styles.action}
          >
            <Text style={styles.actionText}>Tentar novamente</Text>
          </Pressable>
        </View>
      ) : denied ? (
        <View style={styles.notice}>
          <Ionicons name="people-outline" size={40} color={colors.accent} />
          <Text style={styles.noticeTitle}>Sua agenda aqui</Text>
          <Text style={styles.body}>
            Autorize o acesso para mostrar os contatos salvos no celular.
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={asking}
            onPress={
              permission.canAskAgain ? () => void authorize() : openSettings
            }
            style={[styles.action, asking && styles.disabled]}
          >
            <Text style={styles.actionText}>
              {asking
                ? "Aguarde…"
                : permission.canAskAgain
                  ? "Autorizar acesso"
                  : "Abrir configurações"}
            </Text>
          </Pressable>
        </View>
      ) : busy && contacts.length === 0 ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.accent} size="large" />
          <Text style={styles.body}>Carregando sua agenda…</Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          onLayout={(event) => {
            viewportHeight.current = event.nativeEvent.layout.height;
            restoreScroll();
          }}
          onContentSizeChange={(_, height) => {
            contentHeight.current = height;
            restoreScroll();
          }}
          onScroll={(event) => {
            if (
              favoritesOnly &&
              pendingOffset.current === null &&
              !query.trim()
            ) {
              scrollPositions[scrollKey] = Math.max(
                0,
                event.nativeEvent.contentOffset.y,
              );
            }
          }}
          scrollEventThrottle={16}
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.list,
            !favoritesOnly && { paddingHorizontal: 12 },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={7}
          refreshing={busy}
          onRefresh={() => {
            setBusy(true);
            setRevision((value) => value + 1);
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="people-outline" size={38} color={colors.accent} />
              <Text style={styles.body}>
                {query.trim()
                  ? "Nenhum contato encontrado para essa busca."
                  : favoritesOnly
                    ? "Marque pessoas como favoritas no app Contatos e atualize esta lista."
                    : "Nenhum contato disponível nesta agenda."}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Ver ${item.name}`}
              onPress={() => {
                setSelectedId(item.id);
                setWaNumber(null);
              }}
              style={({ pressed }) => [
                styles.contact,
                pressed && styles.pressed,
              ]}
            >
              <Avatar contact={item} />
              <View style={styles.contactText}>
                <Text style={styles.name} numberOfLines={2}>
                  {item.name}
                </Text>
                <Text style={styles.phone} numberOfLines={1}>
                  {item.phones[0]?.number || "Sem telefone"}
                </Text>
              </View>
              <Ionicons
                name={item.favorite ? "star" : "chevron-forward"}
                size={19}
                color={item.favorite ? colors.accent : colors.muted}
              />
            </Pressable>
          )}
        />
      )}

      <Modal
        transparent
        visible={selected !== null}
        animationType="fade"
        onRequestClose={closeContact}
      >
        <View style={styles.overlay}>
          <SafeAreaView style={styles.modalSafe}>
            <View style={styles.panel}>
              <View style={styles.modalHeader}>
                <Text style={styles.noticeTitle}>Contato</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Fechar contato"
                  onPress={closeContact}
                  style={styles.clear}
                >
                  <Ionicons name="close" size={25} color={colors.text} />
                </Pressable>
              </View>
              <ScrollView
                contentContainerStyle={styles.details}
                keyboardShouldPersistTaps="handled"
              >
                {selected && (
                  <>
                    <Avatar key={selected.id} contact={selected} />
                    <Text selectable style={styles.detailName}>
                      {selected.name}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        selected.favorite
                          ? "Remover dos favoritos"
                          : "Favoritar contato"
                      }
                      accessibilityState={{
                        selected: selected.favorite,
                        disabled: savingFavorite || busy,
                      }}
                      disabled={savingFavorite || busy}
                      onPress={() => void toggleFavorite()}
                      style={[
                        styles.favoriteButton,
                        (savingFavorite || busy) && styles.disabled,
                      ]}
                    >
                      {savingFavorite ? (
                        <ActivityIndicator color={colors.accent} />
                      ) : (
                        <Ionicons
                          name={selected.favorite ? "star" : "star-outline"}
                          size={21}
                          color={colors.accent}
                        />
                      )}
                      <Text style={styles.actionText}>
                        {savingFavorite
                          ? "Salvando…"
                          : selected.favorite
                            ? "Remover dos favoritos"
                            : "Favoritar"}
                      </Text>
                    </Pressable>
                    {waNumber === null &&
                      (selected.phones.length ? (
                        selected.phones.map((phone, index) => (
                          <View
                            style={styles.phoneDetail}
                            key={`${phone.number}-${index}`}
                          >
                            <Text style={styles.phone}>{phone.label}</Text>
                            <Text selectable style={styles.number}>
                              {phone.number}
                            </Text>
                            <View style={styles.phoneActions}>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Ligar para ${phone.number}`}
                                disabled={opening}
                                onPress={() => void call(phone.number)}
                                style={[
                                  styles.phoneAction,
                                  opening && styles.disabled,
                                ]}
                              >
                                <Ionicons
                                  name="call-outline"
                                  size={20}
                                  color={colors.accent}
                                />
                                <Text style={styles.smallActionText}>
                                  Ligar
                                </Text>
                              </Pressable>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Abrir WhatsApp de ${phone.number}`}
                                disabled={opening}
                                onPress={() =>
                                  setWaNumber(
                                    suggestWhatsAppNumber(phone.number),
                                  )
                                }
                                style={[
                                  styles.phoneAction,
                                  opening && styles.disabled,
                                ]}
                              >
                                <Ionicons
                                  name="logo-whatsapp"
                                  size={20}
                                  color={colors.accent}
                                />
                                <Text style={styles.smallActionText}>
                                  WhatsApp
                                </Text>
                              </Pressable>
                            </View>
                          </View>
                        ))
                      ) : (
                        <Text style={styles.body}>
                          Este contato não tem telefone cadastrado.
                        </Text>
                      ))}
                    {waNumber !== null && (
                      <View style={styles.whatsAppBox}>
                        <Text style={styles.name}>
                          Confira o número do WhatsApp
                        </Text>
                        <Text style={styles.body}>
                          Inclua +, código do país e DDD. Para números
                          brasileiros com DDD, sugerimos +55. Confira antes de
                          abrir.
                        </Text>
                        <TextInput
                          accessibilityLabel="Número completo do WhatsApp com código do país"
                          value={waNumber}
                          onChangeText={setWaNumber}
                          keyboardType="phone-pad"
                          autoCorrect={false}
                          style={styles.whatsAppInput}
                          placeholder="+55 28 99999-1234"
                          placeholderTextColor={colors.muted}
                        />
                        <Pressable
                          accessibilityRole="button"
                          disabled={opening}
                          onPress={() => void openWhatsApp()}
                          style={[styles.action, opening && styles.disabled]}
                        >
                          <Text style={styles.actionText}>
                            {opening ? "Abrindo…" : "Abrir WhatsApp"}
                          </Text>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          disabled={opening}
                          onPress={() => setWaNumber(null)}
                          style={styles.clear}
                        >
                          <Text style={styles.smallActionText}>Cancelar</Text>
                        </Pressable>
                      </View>
                    )}
                  </>
                )}
              </ScrollView>
            </View>
          </SafeAreaView>
        </View>
      </Modal>
      <CustomAlert alert={alert} onClose={() => setAlert(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "transparent",
  },
header: {
    paddingHorizontal: 12,
    paddingTop: 22,
    paddingBottom: 12,
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
  },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headingText: {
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
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 14,
    paddingRight: 4,
    marginTop: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.card,
    gap: 8,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    paddingVertical: 10,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  clear: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  count: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    marginTop: 10,
  },
  list: {
    paddingHorizontal: 12,
    paddingBottom: 20,
    gap: 10,
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
  },
  contact: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  contactText: {
    flex: 1,
    minWidth: 0,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "rgba(186,230,253,0.15)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  initials: {
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 18,
  },
  name: {
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 14,
  },
  phone: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: 4,
  },
  body: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 22,
  },
  notice: {
    margin: 20,
    marginTop: 12,
    padding: 22,
    gap: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    width: "90%",
    maxWidth: 560,
    alignSelf: "center",
  },
  noticeTitle: {
    flexShrink: 1,
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 19,
  },
  action: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: "#547E9D",
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
  actionText: {
    color: "#FFFFFF",
    fontFamily: fonts.medium,
    fontSize: 13,
  },
  empty: {
    padding: 24,
    gap: 14,
    alignItems: "center",
  },
  loading: {
    padding: 28,
    gap: 14,
    alignItems: "center",
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.75,
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.28)",
    justifyContent: "center",
  },
  modalSafe: {
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    padding: 20,
    flexShrink: 1,
  },
  panel: {
    flexShrink: 1,
    maxHeight: "100%",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "rgba(53,73,88,0.86)",
    overflow: "hidden",
  },
  modalHeader: {
    paddingLeft: 20,
    paddingRight: 8,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  favoriteButton: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  phoneActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10,
  },
  phoneAction: {
    flex: 1,
    flexDirection: "row",
    gap: 7,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 46,
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  smallActionText: {
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  whatsAppBox: { gap: 12, paddingTop: 10 },
  whatsAppInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 15,
    backgroundColor: colors.card,
  },
  details: {
    padding: 20,
    paddingTop: 4,
    gap: 14,
  },
  detailName: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 21,
  },
  phoneDetail: {
    gap: 3,
    paddingVertical: 8,
  },
  number: {
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 17,
  },
});
