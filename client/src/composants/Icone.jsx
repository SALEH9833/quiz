import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpDown, BadgeCheck, ChartColumn, Check, ChevronDown, ChevronRight, Globe,
  CircleAlert, Download, GraduationCap, Eye, FileChartColumn, FileSpreadsheet, FileText, House, LayoutDashboard, List, ListChecks,
  LogOut, Medal, Pencil, Play, Plus, RotateCcw, Search, ShieldCheck, Tag, Timer, Trash2, Trophy, User, UserCog, Users, X, Zap,
} from 'lucide-react'

// Les icônes du site (Lucide) : une seule famille, un seul trait, partout
const ICONES = {
  recherche: Search,
  utilisateur: User,
  utilisateurs: Users,
  compte: UserCog,
  sortie: LogOut,
  trophee: Trophy,
  medaille: Medal,
  chrono: Timer,
  eclair: Zap,
  fleche: ArrowRight,
  retour: ArrowLeft,
  accueil: House,
  site: Globe,
  tableau: LayoutDashboard,
  quiz: ListChecks,
  plus: Plus,
  graphique: ChartColumn,
  etiquette: Tag,
  bouclier: ShieldCheck,
  examen: GraduationCap,
  surveille: Eye,
  verifie: BadgeCheck,
  juste: Check,
  faux: X,
  alerte: CircleAlert,
  liste: List,
  rapport: FileChartColumn,
  chevron: ChevronRight, Globe,
  bas: ChevronDown,
  tri: ArrowUpDown,
  triMonte: ArrowUp,
  triDescend: ArrowDown,
  telecharger: Download,
  excel: FileSpreadsheet,
  pdf: FileText,
  modifier: Pencil,
  supprimer: Trash2,
  jouer: Play,
  rejouer: RotateCcw,
}

export function Icone({ nom, taille = 20, className = '' }) {
  const Composant = ICONES[nom]
  return <Composant className={`icone ${className}`} size={taille} strokeWidth={2} aria-hidden="true" />
}
