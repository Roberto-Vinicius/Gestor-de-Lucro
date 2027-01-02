/**
 * @file components/AppIcon.tsx
 * @description Ícones vetoriais Phosphor Icons (weight="bold" padrão) via react-native-svg.
 * Zero dependência de fontes .ttf externas: renderiza nítido na Web (Cloudflare/Vercel), Android e iOS.
 */

import type { Icon, IconWeight } from 'phosphor-react-native';
import { ArrowClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowClockwise';
import { ArrowLeftIcon } from 'phosphor-react-native/src/icons/ArrowLeft';
import { ArrowUpIcon } from 'phosphor-react-native/src/icons/ArrowUp';
import { ArrowUUpLeftIcon } from 'phosphor-react-native/src/icons/ArrowUUpLeft';
import { ArrowsClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowsClockwise';
import { ArrowsLeftRightIcon } from 'phosphor-react-native/src/icons/ArrowsLeftRight';
import { BagIcon } from 'phosphor-react-native/src/icons/Bag';
import { BagSimpleIcon } from 'phosphor-react-native/src/icons/BagSimple';
import { CalendarBlankIcon } from 'phosphor-react-native/src/icons/CalendarBlank';
import { CameraIcon } from 'phosphor-react-native/src/icons/Camera';
import { CaretDownIcon } from 'phosphor-react-native/src/icons/CaretDown';
import { CaretLeftIcon } from 'phosphor-react-native/src/icons/CaretLeft';
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
import { CaretUpIcon } from 'phosphor-react-native/src/icons/CaretUp';
import { ChartBarIcon } from 'phosphor-react-native/src/icons/ChartBar';
import { ChartPieSliceIcon } from 'phosphor-react-native/src/icons/ChartPieSlice';
import { CheckCircleIcon } from 'phosphor-react-native/src/icons/CheckCircle';
import { CheckSquareIcon } from 'phosphor-react-native/src/icons/CheckSquare';
import { CircleIcon } from 'phosphor-react-native/src/icons/Circle';
import { CircleHalfIcon } from 'phosphor-react-native/src/icons/CircleHalf';
import { ClockIcon } from 'phosphor-react-native/src/icons/Clock';
import { CloudArrowUpIcon } from 'phosphor-react-native/src/icons/CloudArrowUp';
import { CloudSlashIcon } from 'phosphor-react-native/src/icons/CloudSlash';
import { CopyIcon } from 'phosphor-react-native/src/icons/Copy';
import { CpuIcon } from 'phosphor-react-native/src/icons/Cpu';
import { CreditCardIcon } from 'phosphor-react-native/src/icons/CreditCard';
import { DeviceMobileIcon } from 'phosphor-react-native/src/icons/DeviceMobile';
import { DotsSixVerticalIcon } from 'phosphor-react-native/src/icons/DotsSixVertical';
import { DotsThreeIcon } from 'phosphor-react-native/src/icons/DotsThree';
import { DotsThreeCircleIcon } from 'phosphor-react-native/src/icons/DotsThreeCircle';
import { DownloadSimpleIcon } from 'phosphor-react-native/src/icons/DownloadSimple';
import { EnvelopeOpenIcon } from 'phosphor-react-native/src/icons/EnvelopeOpen';
import { EnvelopeSimpleIcon } from 'phosphor-react-native/src/icons/EnvelopeSimple';
import { EyeIcon } from 'phosphor-react-native/src/icons/Eye';
import { EyeSlashIcon } from 'phosphor-react-native/src/icons/EyeSlash';
import { FileTextIcon } from 'phosphor-react-native/src/icons/FileText';
import { FlagIcon } from 'phosphor-react-native/src/icons/Flag';
import { GearSixIcon } from 'phosphor-react-native/src/icons/GearSix';
import { GitBranchIcon } from 'phosphor-react-native/src/icons/GitBranch';
import { ImageIcon } from 'phosphor-react-native/src/icons/Image';
import { InfoIcon } from 'phosphor-react-native/src/icons/Info';
import { LightningIcon } from 'phosphor-react-native/src/icons/Lightning';
import { ListIcon } from 'phosphor-react-native/src/icons/List';
import { LockSimpleIcon } from 'phosphor-react-native/src/icons/LockSimple';
import { MagnifyingGlassIcon } from 'phosphor-react-native/src/icons/MagnifyingGlass';
import { MoneyIcon } from 'phosphor-react-native/src/icons/Money';
import { MoonIcon } from 'phosphor-react-native/src/icons/Moon';
import { PackageIcon } from 'phosphor-react-native/src/icons/Package';
import { PencilSimpleIcon } from 'phosphor-react-native/src/icons/PencilSimple';
import { PlusIcon } from 'phosphor-react-native/src/icons/Plus';
import { PlusCircleIcon } from 'phosphor-react-native/src/icons/PlusCircle';
import { PrinterIcon } from 'phosphor-react-native/src/icons/Printer';
import { QrCodeIcon } from 'phosphor-react-native/src/icons/QrCode';
import { ReceiptIcon } from 'phosphor-react-native/src/icons/Receipt';
import { ShareNetworkIcon } from 'phosphor-react-native/src/icons/ShareNetwork';
import { ShieldCheckIcon } from 'phosphor-react-native/src/icons/ShieldCheck';
import { ShoppingBagOpenIcon } from 'phosphor-react-native/src/icons/ShoppingBagOpen';
import { SignOutIcon } from 'phosphor-react-native/src/icons/SignOut';
import { SlidersHorizontalIcon } from 'phosphor-react-native/src/icons/SlidersHorizontal';
import { SquareIcon } from 'phosphor-react-native/src/icons/Square';
import { SquaresFourIcon } from 'phosphor-react-native/src/icons/SquaresFour';
import { StackIcon } from 'phosphor-react-native/src/icons/Stack';
import { StorefrontIcon } from 'phosphor-react-native/src/icons/Storefront';
import { SunIcon } from 'phosphor-react-native/src/icons/Sun';
import { TimerIcon } from 'phosphor-react-native/src/icons/Timer';
import { TrashIcon } from 'phosphor-react-native/src/icons/Trash';
import { TrendDownIcon } from 'phosphor-react-native/src/icons/TrendDown';
import { TrendUpIcon } from 'phosphor-react-native/src/icons/TrendUp';
import { WalletIcon } from 'phosphor-react-native/src/icons/Wallet';
import { WarningIcon } from 'phosphor-react-native/src/icons/Warning';
import { WarningCircleIcon } from 'phosphor-react-native/src/icons/WarningCircle';
import { WhatsappLogoIcon } from 'phosphor-react-native/src/icons/WhatsappLogo';
import { WrenchIcon } from 'phosphor-react-native/src/icons/Wrench';
import { XIcon } from 'phosphor-react-native/src/icons/X';
import { XCircleIcon } from 'phosphor-react-native/src/icons/XCircle';
import React from 'react';

const MAPA_ICONES = {
  add: PlusIcon,
  'add-circle-outline': PlusCircleIcon,
  'alert-circle': WarningCircleIcon,
  'alert-circle-outline': WarningCircleIcon,
  'arrow-back': ArrowLeftIcon,
  'arrow-up': ArrowUpIcon,
  'bag-add-outline': BagSimpleIcon,
  'bag-check-outline': ShoppingBagOpenIcon,
  'bag-outline': BagIcon,
  'bar-chart': ChartBarIcon,
  'bar-chart-outline': ChartBarIcon,
  'calendar-outline': CalendarBlankIcon,
  'camera-outline': CameraIcon,
  'card-outline': CreditCardIcon,
  'cash-outline': MoneyIcon,
  checkbox: CheckSquareIcon,
  'checkmark-circle': CheckCircleIcon,
  'checkmark-circle-outline': CheckCircleIcon,
  'chevron-back': CaretLeftIcon,
  'chevron-down': CaretDownIcon,
  'chevron-forward': CaretRightIcon,
  'chevron-up': CaretUpIcon,
  close: XIcon,
  'close-circle': XCircleIcon,
  'cloud-offline-outline': CloudSlashIcon,
  'cloud-upload-outline': CloudArrowUpIcon,
  'construct-outline': WrenchIcon,
  'contrast-outline': CircleHalfIcon,
  'copy-outline': CopyIcon,
  'create-outline': PencilSimpleIcon,
  cube: PackageIcon,
  'cube-outline': PackageIcon,
  'document-text-outline': FileTextIcon,
  'download-outline': DownloadSimpleIcon,
  'drag-handle': DotsSixVerticalIcon,
  'ellipse-outline': CircleIcon,
  'ellipsis-horizontal': DotsThreeIcon,
  'ellipsis-horizontal-circle-outline': DotsThreeCircleIcon,
  'eye-off-outline': EyeSlashIcon,
  'eye-outline': EyeIcon,
  'flag-outline': FlagIcon,
  'flash-outline': LightningIcon,
  'git-branch-outline': GitBranchIcon,
  grid: SquaresFourIcon,
  'grid-outline': SquaresFourIcon,
  'hardware-chip-outline': CpuIcon,
  'image-outline': ImageIcon,
  'information-circle-outline': InfoIcon,
  'layers-outline': StackIcon,
  'lock-closed-outline': LockSimpleIcon,
  'log-out-outline': SignOutIcon,
  'logo-whatsapp': WhatsappLogoIcon,
  'mail-open-outline': EnvelopeOpenIcon,
  'mail-outline': EnvelopeSimpleIcon,
  menu: ListIcon,
  'moon-outline': MoonIcon,
  'options-outline': SlidersHorizontalIcon,
  'phone-portrait-outline': DeviceMobileIcon,
  'pie-chart-outline': ChartPieSliceIcon,
  'print-outline': PrinterIcon,
  'qr-code-outline': QrCodeIcon,
  receipt: ReceiptIcon,
  'receipt-outline': ReceiptIcon,
  refresh: ArrowClockwiseIcon,
  'return-up-back-outline': ArrowUUpLeftIcon,
  'search-outline': MagnifyingGlassIcon,
  'settings-outline': GearSixIcon,
  'share-social-outline': ShareNetworkIcon,
  'shield-checkmark-outline': ShieldCheckIcon,
  'square-outline': SquareIcon,
  'storefront-outline': StorefrontIcon,
  'sunny-outline': SunIcon,
  'swap-horizontal-outline': ArrowsLeftRightIcon,
  'sync-outline': ArrowsClockwiseIcon,
  'time-outline': ClockIcon,
  'timer-outline': TimerIcon,
  'trash-outline': TrashIcon,
  'trending-down': TrendDownIcon,
  'trending-up': TrendUpIcon,
  'trending-up-outline': TrendUpIcon,
  'wallet-outline': WalletIcon,
  warning: WarningIcon,
} satisfies Record<string, Icon>;

export type NomeIcone = keyof typeof MAPA_ICONES;

export interface AppIconProps {
  name: NomeIcone;
  size?: number;
  color?: string;
  weight?: IconWeight;
}

export const AppIcon = React.memo(function AppIcon({
  name,
  size = 18,
  color = '#171717',
  weight = 'regular',
}: AppIconProps) {
  const Icone = MAPA_ICONES[name];
  if (!Icone) return null;
  return <Icone size={size} color={color} weight={weight} />;
});
