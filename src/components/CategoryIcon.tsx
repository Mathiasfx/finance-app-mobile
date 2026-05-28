import type { ComponentProps } from "react";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

const ICON_MAP: Record<string, IconName> = {
  ShoppingCart: "cart",
  DirectionsCar: "car",
  Fastfood: "food",
  Movie: "movie",
  FitnessCenter: "dumbbell",
  LocalHospital: "hospital-box",
  Home: "home",
  Flight: "airplane",
  SportsSoccer: "soccer",
  Restaurant: "silverware-fork-knife",
  Work: "briefcase",
  School: "school",
  ShoppingBag: "shopping",
  LocalGasStation: "gas-station",
  ElectricalServices: "flash",
  WaterDrop: "water",
  Wifi: "wifi",
  MedicalServices: "medical-bag",
  LocalPharmacy: "pill",
  TheaterComedy: "drama-masks",
  MusicNote: "music",
  Nightlight: "weather-night",
  SportsEsports: "controller-classic",
  AttachMoney: "cash",
  CreditCard: "credit-card",
  Receipt: "receipt",
  AccountBalance: "bank",
  Savings: "piggy-bank",
  AccountBalanceWallet: "wallet",
  Pets: "paw",
  ChildCare: "baby-carriage",
  Spa: "spa",
  Celebration: "party-popper",
  Cake: "cake-variant",
  PhoneAndroid: "cellphone",
  Laptop: "laptop",
  DevicesOther: "devices",
  Public: "earth",
  BeachAccess: "beach",
  Park: "tree",
  Hotel: "bed",
  Train: "train",
  DirectionsBus: "bus",
  LocalTaxi: "taxi",
  TwoWheeler: "motorbike",
  Brush: "brush",
  LibraryBooks: "book-open-variant",
  LocalLaundryService: "tumble-dryer",
  CleaningServices: "broom",
  Favorite: "heart",
  QuestionMark: "help-circle-outline",
};

export const CATEGORY_ICON_KEYS = Object.keys(ICON_MAP);

type Props = { name: string; size?: number; color?: string };

export function CategoryIcon({ name, size = 20, color = "#374151" }: Props) {
  const mui = ICON_MAP[name] ?? "tag";
  return <MaterialCommunityIcons name={mui} size={size} color={color} />;
}
