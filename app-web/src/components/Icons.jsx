import {
  Bell,
  Calendar,
  ChartColumn,
  Check,
  Clock,
  Home,
  Plus,
  Search,
  Settings,
  ShoppingCart,
  TrendingUp,
  Wallet,
  Wrench,
  Banknote,
  X,
} from 'lucide-react';

// Real icon library (Lucide) instead of hand-drawn paths — keeps the
// gear and every other glyph crisp and correct at all sizes.
export function IconHome(props) { return <Home {...props} />; }
export function IconSearch(props) { return <Search {...props} />; }
export function IconChart(props) { return <ChartColumn {...props} />; }
export function IconWallet(props) { return <Wallet {...props} />; }
export function IconSettings(props) { return <Settings {...props} />; }
export function IconPlus(props) { return <Plus {...props} />; }
export function IconCash(props) { return <Banknote {...props} />; }
export function IconTrending(props) { return <TrendingUp {...props} />; }
export function IconClock(props) { return <Clock {...props} />; }
export function IconConstruct(props) { return <Wrench {...props} />; }
export function IconCart(props) { return <ShoppingCart {...props} />; }
export function IconCalendar(props) { return <Calendar {...props} />; }
export function IconBell(props) { return <Bell {...props} />; }
export function IconClose(props) { return <X {...props} />; }
export function IconCheck(props) { return <Check {...props} />; }
