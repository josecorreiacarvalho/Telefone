import { PhoneFavoritesScreen } from "../../components/PhoneFavoritesScreen";

// Reutiliza a tela de contatos que já funciona em Favoritos.
// favoritesOnly=false mostra todos os contatos, uma vez por registro,
// com foto, detalhes, telefones, WhatsApp e opção de favoritar.
export default function ContactsScreen() {
  return <PhoneFavoritesScreen favoritesOnly={false} />;
}
