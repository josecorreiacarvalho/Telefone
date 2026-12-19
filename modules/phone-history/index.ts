import { requireOptionalNativeModule } from "expo";
import { Linking, Platform } from "react-native";

export type CallEntry = {
  id: string;
  number: string | null;
  name: string | null;
  date: number;
  duration: number;
  type: number;
  presentation: number;
  operadora?: string | null;
};

export type CallCursor = {
  date: number;
  id: string;
};

type HistoryModule = {
  placeCallIfDefault?: (number: string) => Promise<boolean>;

  requestDefaultDialer?: () => Promise<void>;

  canDrawOverlays?: () => Promise<boolean>;

  requestOverlayPermission?: () => Promise<void>;

  deleteCalls(id: string | null): Promise<number>;

  getPage(
    date: number | null,
    id: string | null,
  ): Promise<{
    items: CallEntry[];
    next: CallCursor | null;
  }>;
};

export const phoneHistory =
  Platform.OS === "android"
    ? requireOptionalNativeModule<HistoryModule>("PhoneHistory")
    : null;

export async function placePhoneCall(number: string): Promise<void> {
  if (Platform.OS === "android" && phoneHistory?.placeCallIfDefault) {
    const started = await phoneHistory.placeCallIfDefault(number);

    if (started) return;

    throw new Error(
      "O Android não reconheceu este aplicativo como discador padrão.",
    );
  }

  await Linking.openURL(`tel:${number}`);
}
