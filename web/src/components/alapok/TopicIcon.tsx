import { BookOpen, Building2, FileText, Handshake, Landmark, MapPin, Plane, Scale, ScrollText, ShieldCheck, Users, Vote, Wallet, type LucideIcon } from "lucide-react";

// The Lucide icon names used in content/topics/index.json, mapped to the components (only these are bundled).
const ICONS: Record<string, LucideIcon> = {
  "scroll-text": ScrollText,
  landmark: Landmark,
  scale: Scale,
  vote: Vote,
  "building-2": Building2,
  users: Users,
  handshake: Handshake,
  wallet: Wallet,
  "file-text": FileText,
  "shield-check": ShieldCheck,
  plane: Plane,
  "map-pin": MapPin,
};

export function TopicIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? BookOpen;
  return <Icon className={className} aria-hidden />;
}
