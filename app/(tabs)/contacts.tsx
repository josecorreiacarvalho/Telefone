import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { getPermissionsAsync, requestPermissionsAsync } from "expo-contacts";
import { loadContacts as readAgenda, initials } from "../../lib/contacts";
import { colors, fonts } from "../../lib/theme";

// Compara o mesmo telefone brasileiro com +55 ou com prefixo de operadora
// (por exemplo, 01531... e +55 31...). Não altera o número usado na chamada.
function phoneKey(value: string): string {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("0055") && [14, 15].includes(digits.length)) {
    digits = digits.slice(4);
  } else if (digits.startsWith("55") && [12, 13].includes(digits.length)) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0") && [13, 14].includes(digits.length)) {
    digits = digits.slice(3);
  }
  return digits;
}

type ContactRow = {
  id: string;
  name: string;
  number: string;
  image: string | null;
};

function ContactAvatar({ item }: { item: ContactRow }) {
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <View style={styles.avatar}>
      {item.image && !imageFailed ? (
        <Image
          source={{ uri: item.image }}
          style={styles.avatarImage}
          contentFit="cover"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <Text style={styles.initials}>{initials(item.name)}</Text>
      )}
    </View>
  );
}

export default function ContactsScreen() {
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const loadContacts = useCallback(async (isActive: () => boolean = () => true) => {
    if (!isActive()) return;
    setLoading(true);
    setLoadError(false);

    try {
      const currentPermission = await getPermissionsAsync();
      const permission = currentPermission.granted
        ? currentPermission
        : await requestPermissionsAsync();

      if (!isActive()) return;

      if (!permission.granted) {
        setPermissionDenied(true);
        setContacts([]);
        return;
      }

      setPermissionDenied(false);
      // Usa a mesma leitura de agenda que já funciona em Favoritos.
      const agenda = await readAgenda(isActive);
      // Agrupa telefones equivalentes de um mesmo nome, mesmo quando
      // existem registros duplicados na agenda do Android.
      const unique = new Map<string, ContactRow>();
      for (const contact of agenda) {
        for (const phone of contact.phones) {
          const number = phone.number.trim();
          if (!number) continue;
          const key = `${contact.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("pt-BR")}::${phoneKey(number)}`;
          const existing = unique.get(key);
          if (!existing) {
            unique.set(key, {
              id: `${contact.id}-${unique.size}`,
              name: contact.name,
              number,
              image: contact.image,
            });
          } else {
            // Mantém a foto disponível e prefere o número internacional legível.
            if (!existing.image && contact.image) existing.image = contact.image;
            if (!existing.number.trim().startsWith("+") && number.startsWith("+")) {
              existing.number = number;
            }
          }
        }
      }
      const items = [...unique.values()];

      if (!isActive()) return;
      items.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
      setContacts(items);
    } catch (error) {
      console.error("Erro ao carregar contatos:", error);
      if (!isActive()) return;
      setContacts([]);
      setLoadError(true);
    } finally {
      if (isActive()) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadContacts(() => active);
      return () => {
        active = false;
      };
    }, [loadContacts]),
  );

  const filtered = useMemo(() => {
    const search = query.trim().toLocaleLowerCase("pt-BR");
    if (!search) return contacts;
    return contacts.filter(
      (item) =>
        item.name.toLocaleLowerCase("pt-BR").includes(search) ||
        item.number.includes(search),
    );
  }, [contacts, query]);

  const openDialer = (number: string) => {
    router.push({ pathname: "/keypad", params: { number } });
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>TELEFONE</Text>
        <Text style={styles.title}>Contatos</Text>
        <Text style={styles.subtitle}>Seus contatos, sempre por perto.</Text>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={21} color={colors.accent} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Pesquisar nome ou número"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            autoCorrect={false}
            accessibilityLabel="Pesquisar contatos"
          />
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} size="large" />
          <Text style={styles.body}>Carregando contatos…</Text>
        </View>
      ) : permissionDenied ? (
        <View style={styles.center}>
          <View style={styles.messageCard}>
            <Ionicons name="people-outline" size={34} color={colors.accent} />
            <Text style={styles.messageTitle}>Acesso aos contatos</Text>
            <Text style={styles.messageBody}>
              Autorize o acesso aos contatos para mostrar sua agenda.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void loadContacts()}
              style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            >
              <Text style={styles.actionText}>Autorizar contatos</Text>
            </Pressable>
            <Pressable onPress={() => void Linking.openSettings()}>
              <Text style={styles.link}>Abrir configurações do Android</Text>
            </Pressable>
          </View>
        </View>
      ) : loadError ? (
        <View style={styles.center}>
          <View style={styles.messageCard}>
            <Ionicons name="alert-circle-outline" size={34} color={colors.accent} />
            <Text style={styles.messageTitle}>Não foi possível carregar os contatos</Text>
            <Text style={styles.messageBody}>
              Não conseguimos ler a agenda do celular. Tente novamente.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void loadContacts()}
              style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            >
              <Ionicons name="refresh-outline" size={19} color="#FFFFFF" />
              <Text style={styles.actionText}>Tentar novamente</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.body}>
                {query
                  ? "Nenhum contato encontrado."
                  : "Nenhum contato com telefone encontrado."}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.contactCard}>
              <ContactAvatar item={item} />
              <View style={styles.contactInfo}>
                <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.body} numberOfLines={1}>{item.number}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Ligar para ${item.name}`}
                onPress={() => openDialer(item.number)}
                style={({ pressed }) => [styles.callButton, pressed && styles.pressed]}
              >
                <Ionicons name="call-outline" size={22} color="#FFFFFF" />
              </Pressable>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "transparent" },
  header: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 16,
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
    marginTop: 6,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 17,
    paddingHorizontal: 14,
    marginTop: 20,
    minHeight: 50,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 15,
    paddingVertical: 8,
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 10,
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    flexGrow: 1,
  },
  contactCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "rgba(186,230,253,0.13)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: { width: "100%", height: "100%" },
  initials: {
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 17,
  },
  contactInfo: { flex: 1, minWidth: 0 },
  name: { color: colors.text, fontFamily: fonts.semibold, fontSize: 15 },
  body: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 21,
  },
  callButton: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: "#547E9D",
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    padding: 26,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    flexGrow: 1,
  },
  messageCard: {
    width: "100%",
    maxWidth: 440,
    padding: 24,
    gap: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "rgba(35, 53, 71, 0.92)",
    alignItems: "center",
  },
  messageTitle: {
    color: "#FFFFFF",
    fontFamily: fonts.semibold,
    fontSize: 18,
    textAlign: "center",
  },
  messageBody: {
    color: "#D3DFEA",
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: "#547E9D",
  },
  actionText: { color: "#FFFFFF", fontFamily: fonts.medium },
  link: { color: "#BAE6FD", fontFamily: fonts.medium, padding: 8 },
  pressed: { opacity: 0.75 },
});
