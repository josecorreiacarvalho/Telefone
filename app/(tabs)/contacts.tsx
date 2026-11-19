import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import * as Contacts from "expo-contacts";
import { colors, fonts } from "../../lib/theme";

type ContactRow = { id: string; name: string; number: string };

export default function ContactsScreen() {
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const loadContacts = useCallback(async () => {
    setLoading(true);
    try {
      const permission = await Contacts.getPermissionsAsync();
      const status = permission.granted
        ? permission
        : await Contacts.requestPermissionsAsync();
      if (!status.granted) {
        setPermissionDenied(true);
        setContacts([]);
        return;
      }
      setPermissionDenied(false);
      const result = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.PhoneNumbers],
        pageSize: 0,
      });
      const items: ContactRow[] = [];
      for (const contact of result.data) {
        const numbers = contact.phoneNumbers ?? [];
        for (let i = 0; i < numbers.length; i++) {
          const number = numbers[i].number?.trim();
          if (number)
            items.push({
              id: `${contact.id}-${i}`,
              name: contact.name?.trim() || "Sem nome",
              number,
            });
        }
      }
      items.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
      setContacts(items);
    } catch {
      Alert.alert(
        "Contatos",
        "Não foi possível carregar os contatos do celular.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadContacts();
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
          <Ionicons name="people-outline" size={40} color={colors.accent} />
          <Text style={styles.body}>
            Autorize o acesso aos contatos para mostrar sua agenda.
          </Text>
          <Pressable style={styles.action} onPress={() => void loadContacts()}>
            <Text style={styles.actionText}>Autorizar contatos</Text>
          </Pressable>
          <Pressable onPress={() => void Linking.openSettings()}>
            <Text style={styles.link}>Abrir configurações do Android</Text>
          </Pressable>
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
              <View style={styles.avatar}>
                <Ionicons
                  name="person-outline"
                  size={23}
                  color={colors.accent}
                />
              </View>
              <View style={styles.contactInfo}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.body} numberOfLines={1}>
                  {item.number}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Ligar para ${item.name}`}
                onPress={() => openDialer(item.number)}
                style={styles.callButton}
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
  center: { padding: 26, alignItems: "center", gap: 14 },
  action: {
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: "#547E9D",
  },
  actionText: { color: "#FFFFFF", fontFamily: fonts.medium },
  link: { color: colors.accent, fontFamily: fonts.medium, padding: 8 },
});
