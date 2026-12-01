import { Outlet, Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Home, Plus, PlusCircle, User, LogOut, Settings, MessageSquare, MessagesSquare, Inbox, Zap, Heart, Sparkles, Award, ShieldCheck, MoreVertical, BookOpen, Lock } from 'lucide-react';
import AccessGuard from './AccessGuard';
import { useAuth } from '../context/AuthContext';
import { Button } from './ui/button';
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import NotificationCenter from './NotificationCenter';
import MobileQuickMenu from './MobileQuickMenu';
import InstallPrompt from './InstallPrompt';
import { Logo } from './ui/Logo';
import { triggerHaptic } from '../lib/haptics';
import { avatarTone, initials } from '../lib/avatar';
import { cn } from '../lib/utils';
import { getDesktopSocialTab, type DesktopSocialTab } from '../lib/navigation';
import { getTutoringPermission } from '../lib/tutoring-permission';
import { m, PAGE_ENTER, SPRING } from '../lib/motion';
import { useIsMobile } from '@/hooks/use-mobile';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from './ui/dropdown-menu';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarInset,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarProvider,
    SidebarRail,
    SidebarSeparator,
    SidebarTrigger,
    useSidebar,
} from './ui/sidebar';

/* App-Shell: Sidebar ab md, Bottom-Navigation darunter. Die Shell selbst
   scrollt nicht; nur der Inhaltsbereich scrollt, damit Chat/Composer eine
   stabile Höhe behalten. Safe-Areas werden oben und unten berücksichtigt. */
export default function Layout() {
    return (
        <SidebarProvider className="h-dvh min-h-0 overflow-hidden bg-background font-sans text-foreground">
            <AppShell />
        </SidebarProvider>
    );
}

function AppShell() {
    const { signOut, isAdmin, isCoachAdmin, profile } = useAuth();
    const permission = getTutoringPermission(profile);
    const createAdLocked = Boolean(profile) && !permission.canOffer;
    const createAdHint = createAdLocked
        ? 'Angebote ab Klasse 10 oder als ausgebildeter Schülercoach ab Klasse 8'
        : 'Neue Anzeige';
    const { setOpenMobile, state: sidebarState } = useSidebar();
    const navigate = useNavigate();
    const location = useLocation();
    const isMobile = useIsMobile();
    const reduceMotion = useReducedMotion();
    const [unreadCount, setUnreadCount] = useState(0);
    const mainContentRef = useRef<HTMLDivElement>(null);

    const handleSignOut = async () => {
        triggerHaptic('medium');
        await signOut();
        navigate('/login');
    };

    const handleNavClick = () => {
        triggerHaptic('selection');
        // Auf Mobil schließt jede Navigation das Sidebar-Sheet.
        setOpenMobile(false);
    };

    const pathname = location.pathname.replace(/\/+$/, '') || '/';

    useEffect(() => {
        mainContentRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    }, [pathname]);
    const isSocialRoute = ['/social', '/requests', '/matches', '/matching', '/favorites', '/watchlist'].includes(pathname);
    const isChatRoute = pathname === '/chat' || pathname.startsWith('/chat/') || pathname === '/chats' || pathname.startsWith('/chats/');
    const isSvPanel = pathname.startsWith('/sv-panel');
    const currentTab = getDesktopSocialTab(pathname, location.search);

    const isTabActive = (tab: DesktopSocialTab) => isSocialRoute && currentTab === tab;
    const isPathActive = (path: string) => path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`);
    // The Chats entry owns the whole chat area: overview plus open conversations.
    const isChatsActive = isChatRoute;
    // Dark mode uses the neutral active surface; the base button would otherwise
    // show the olive --primary-soft pill in the SV/sidebar navigation.
    const activeNavClass = 'relative isolate dark:text-foreground dark:data-active:text-foreground dark:data-active:hover:text-foreground';
    // The pill may only use Motion layout projection while the sidebar is
    // expanded. A CSS width animation plus layout measurement makes the marker
    // chase a moving target; collapsed (and reduced-motion) renders stay static.
    const sidebarPillClass = 'pointer-events-none absolute inset-0 -z-10 rounded-full bg-primary-soft shadow-[inset_0_0_0_1px_rgb(250_204_21_/_0.28)] dark:bg-muted dark:shadow-none';
    const sidebarExpanded = sidebarState === 'expanded';
    const sidebarActiveIndicator = (active: boolean) => {
        if (!active) return null;
        if (sidebarExpanded && !reduceMotion) {
            return (
                <m.span
                    aria-hidden="true"
                    layoutId="sidebar-active-pill"
                    transition={SPRING.settle}
                    className={sidebarPillClass}
                />
            );
        }
        return <span aria-hidden="true" className={sidebarPillClass} />;
    };

    const mobileNavItems = [
        { to: '/', label: 'Entdecken', icon: Home },
        { to: '/social', label: 'Social', icon: MessageSquare },
        { to: '/create-ad', label: 'Neue Anzeige', icon: Plus, isAction: true },
        { to: '/chats', label: 'Chats', icon: MessagesSquare },
        { to: '/profile', label: 'Profil', icon: User }
    ];
    const createAdActive = isPathActive('/create-ad');
    const createAdAriaLabel = createAdLocked
        ? 'Neue Anzeige – Voraussetzungen ansehen'
        : 'Neue Anzeige';
    const isMobileNavActive = (to: string) => {
        if (to === '/') return pathname === '/';
        if (to === '/social') return isSocialRoute;
        if (to === '/chats') return isChatRoute;
        return isPathActive(to);
    };

    return (
        <>
            <Link
                to={pathname || '/'}
                onClick={event => {
                    event.preventDefault();
                    handleNavClick();
                    mainContentRef.current?.focus();
                }}
                className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-primary-foreground"
            >
                Zum Hauptinhalt springen
            </Link>

            <Sidebar
                variant="inset"
                collapsible="icon"
                className="[&_[data-sidebar=sidebar]]:border [&_[data-sidebar=sidebar]]:border-border/70 [&_[data-sidebar=sidebar]]:bg-card [&_[data-sidebar=sidebar]]:shadow-card"
            >
                <SidebarHeader className="gap-0 p-3 pr-14 md:pr-2 group-data-[collapsible=icon]:p-1">
                    <div className="flex min-w-0 items-center gap-1 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-1.5">
                        <NavLink
                            to="/welcome"
                            onClick={handleNavClick}
                            aria-label="Nachhilfebörse – Startseite"
                            className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full p-1 group-data-[collapsible=icon]:flex-none group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0"
                        >
                            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
                                <Logo size={23} aria-hidden="true" focusable="false" />
                            </span>
                            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
                                <p className="truncate text-[15px] font-bold leading-tight tracking-tight text-foreground">Nachhilfebörse</p>
                                <p className="mt-0.5 text-[13px] font-medium text-muted-foreground">FWG Köln</p>
                            </div>
                        </NavLink>
                        <SidebarTrigger className="hidden size-11 shrink-0 rounded-full text-muted-foreground hover:text-foreground md:inline-flex group-data-[collapsible=icon]:inline-flex" />
                    </div>
                </SidebarHeader>

                <SidebarSeparator />

                <SidebarContent>
                    <SidebarGroup>
                        <SidebarGroupLabel>Menü</SidebarGroupLabel>
                        <SidebarGroupContent>
                            <SidebarMenu>
                                <SidebarMenuItem>
                                    <SidebarMenuButton
                                        isActive={pathname === '/'}
                                        tooltip="Entdecken"
                                        aria-label="Entdecken"
                                        className={pathname === '/' ? activeNavClass : undefined}
                                        render={<NavLink to="/" end onClick={handleNavClick} />}
                                    >
                                        {sidebarActiveIndicator(pathname === '/')}
                                        <Home aria-hidden />
                                        <span className="group-data-[collapsible=icon]:hidden">Entdecken</span>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                                <SidebarMenuItem>
                                    <SidebarMenuButton
                                        isActive={isTabActive('requests')}
                                        tooltip="Anfragen"
                                        aria-label="Anfragen"
                                        className={isTabActive('requests') ? activeNavClass : undefined}
                                        render={<NavLink to="/requests" onClick={handleNavClick} />}
                                    >
                                        {sidebarActiveIndicator(isTabActive('requests'))}
                                        <Inbox aria-hidden />
                                        <span className="group-data-[collapsible=icon]:hidden">Anfragen</span>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                                <SidebarMenuItem>
                                    <SidebarMenuButton
                                        isActive={isChatsActive}
                                        tooltip="Chats"
                                        aria-label="Chats"
                                        className={isChatsActive ? activeNavClass : undefined}
                                        render={<Link to="/chats" aria-current={isChatsActive ? 'page' : undefined} onClick={handleNavClick} />}
                                    >
                                        {sidebarActiveIndicator(isChatsActive)}
                                        <MessagesSquare aria-hidden />
                                        <span className="group-data-[collapsible=icon]:hidden">Chats</span>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                                <SidebarMenuItem>
                                    <SidebarMenuButton
                                        isActive={isTabActive('matches')}
                                        tooltip="Vorschläge"
                                        aria-label="Vorschläge"
                                        className={isTabActive('matches') ? activeNavClass : undefined}
                                        render={<NavLink to="/matches" onClick={handleNavClick} />}
                                    >
                                        {sidebarActiveIndicator(isTabActive('matches'))}
                                        <Zap aria-hidden />
                                        <span className="group-data-[collapsible=icon]:hidden">Vorschläge</span>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                                <SidebarMenuItem>
                                    <SidebarMenuButton
                                        isActive={isTabActive('watchlist')}
                                        tooltip="Merkliste"
                                        aria-label="Merkliste"
                                        className={isTabActive('watchlist') ? activeNavClass : undefined}
                                        render={<NavLink to="/favorites" onClick={handleNavClick} />}
                                    >
                                        {sidebarActiveIndicator(isTabActive('watchlist'))}
                                        <Heart aria-hidden />
                                        <span className="group-data-[collapsible=icon]:hidden">Merkliste</span>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            </SidebarMenu>
                        </SidebarGroupContent>
                    </SidebarGroup>

                    <SidebarGroup>
                        <SidebarGroupLabel>Erstellen</SidebarGroupLabel>
                        <SidebarGroupContent>
                            <SidebarMenu>
                                <SidebarMenuItem>
                                    <SidebarMenuButton
                                        isActive={isPathActive('/create-ad')}
                                        tooltip={createAdHint}
                                        aria-label={createAdAriaLabel}
                                        className={cn(
                                            isPathActive('/create-ad') ? activeNavClass : undefined,
                                            createAdLocked && 'text-muted-foreground',
                                        )}
                                        render={<NavLink to="/create-ad" onClick={handleNavClick} />}
                                    >
                                        {sidebarActiveIndicator(isPathActive('/create-ad'))}
                                        {createAdLocked ? <Lock aria-hidden /> : <PlusCircle aria-hidden />}
                                        <span className="group-data-[collapsible=icon]:hidden">Neue Anzeige</span>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            </SidebarMenu>
                        </SidebarGroupContent>
                    </SidebarGroup>

                    <SidebarGroup>
                        <SidebarGroupLabel>Konto</SidebarGroupLabel>
                        <SidebarGroupContent>
                            <SidebarMenu>
                                <SidebarMenuItem>
                                    <SidebarMenuButton
                                        isActive={isPathActive('/profile')}
                                        tooltip="Profil"
                                        aria-label="Profil"
                                        className={isPathActive('/profile') ? activeNavClass : undefined}
                                        render={<NavLink to="/profile" onClick={handleNavClick} />}
                                    >
                                        {sidebarActiveIndicator(isPathActive('/profile'))}
                                        <User aria-hidden />
                                        <span className="group-data-[collapsible=icon]:hidden">Profil</span>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                                <SidebarMenuItem>
                                    <SidebarMenuButton
                                        isActive={isPathActive('/settings')}
                                        tooltip="Einstellungen"
                                        aria-label="Einstellungen"
                                        className={isPathActive('/settings') ? activeNavClass : undefined}
                                        render={<NavLink to="/settings" onClick={handleNavClick} />}
                                    >
                                        {sidebarActiveIndicator(isPathActive('/settings'))}
                                        <Settings aria-hidden />
                                        <span className="group-data-[collapsible=icon]:hidden">Einstellungen</span>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                                <SidebarMenuItem>
                                    <SidebarMenuButton
                                        tooltip="Dokumentation"
                                        aria-label="Dokumentation"
                                        render={<a href="/docs" onClick={handleNavClick} />}
                                    >
                                        <BookOpen aria-hidden />
                                        <span className="group-data-[collapsible=icon]:hidden">Dokumentation</span>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                                <SidebarMenuItem>
                                    <SidebarMenuButton
                                        isActive={isPathActive('/welcome')}
                                        tooltip="Willkommen"
                                        aria-label="Willkommen"
                                        className={isPathActive('/welcome') ? activeNavClass : undefined}
                                        render={<NavLink to="/welcome" onClick={handleNavClick} />}
                                    >
                                        {sidebarActiveIndicator(isPathActive('/welcome'))}
                                        <Sparkles aria-hidden />
                                        <span className="group-data-[collapsible=icon]:hidden">Willkommen</span>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            </SidebarMenu>
                        </SidebarGroupContent>
                    </SidebarGroup>

                    {isCoachAdmin && (
                        <SidebarGroup>
                            <SidebarGroupLabel>Coaching-AG</SidebarGroupLabel>
                            <SidebarGroupContent>
                                <SidebarMenu>
                                    <SidebarMenuItem>
                                        <SidebarMenuButton
                                            isActive={isPathActive('/coach-panel')}
                                            tooltip="Coaching Panel"
                                            aria-label="Coaching Panel"
                                            className={isPathActive('/coach-panel') ? activeNavClass : undefined}
                                            render={<NavLink to="/coach-panel" onClick={handleNavClick} />}
                                        >
                                            {sidebarActiveIndicator(isPathActive('/coach-panel'))}
                                            <Award aria-hidden />
                                            <span className="group-data-[collapsible=icon]:hidden">Coaching Panel</span>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                </SidebarMenu>
                            </SidebarGroupContent>
                        </SidebarGroup>
                    )}

                    {isAdmin && (
                        <SidebarGroup>
                            <SidebarGroupLabel>SV-Bereich</SidebarGroupLabel>
                            <SidebarGroupContent>
                                <SidebarMenu>
                                    <SidebarMenuItem>
                                        <SidebarMenuButton
                                            isActive={isSvPanel}
                                            tooltip="SV Panel"
                                            aria-label="SV Panel"
                                            className={isSvPanel ? activeNavClass : undefined}
                                            render={<NavLink to="/sv-panel" onClick={handleNavClick} />}
                                        >
                                            {sidebarActiveIndicator(isSvPanel)}
                                            <ShieldCheck aria-hidden />
                                            <span className="group-data-[collapsible=icon]:hidden">SV Panel</span>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                </SidebarMenu>
                            </SidebarGroupContent>
                        </SidebarGroup>
                    )}
                </SidebarContent>

                <SidebarFooter className="border-t border-border/70 p-3 group-data-[collapsible=icon]:p-2">
                    <div className="flex items-center gap-1 rounded-card bg-accent p-2 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0">
                        <NavLink
                            to="/profile"
                            onClick={handleNavClick}
                            className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-full p-0.5 transition-colors hover:bg-card/70 group-data-[collapsible=icon]:h-9 group-data-[collapsible=icon]:min-h-0 group-data-[collapsible=icon]:flex-none group-data-[collapsible=icon]:p-0"
                            title={profile?.display_name || 'Profil'}
                        >
                            {profile?.avatar_url ? (
                                <img
                                    src={profile.avatar_url}
                                    alt=""
                                    className="size-9 shrink-0 rounded-full object-cover"
                                />
                            ) : (
                                <span className={cn('grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold', avatarTone(profile?.display_name))}>
                                    {initials(profile?.display_name)}
                                </span>
                            )}
                            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
                                <p className="truncate text-[13px] font-semibold leading-tight text-foreground">{profile?.display_name || 'Profil'}</p>
                                <p className="truncate text-xs text-muted-foreground">{profile?.grade_level ? profile.grade_level : 'Profil'}</p>
                            </div>
                        </NavLink>
                        {!isMobile && (
                            <div className="group-data-[collapsible=icon]:hidden">
                                <NotificationCenter unreadCount={unreadCount} onCountChange={setUnreadCount} />
                            </div>
                        )}
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                render={
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="size-11 shrink-0 rounded-full group-data-[collapsible=icon]:hidden"
                                        aria-label="Konto-Menü"
                                    />
                                }
                            >
                                <MoreVertical aria-hidden />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" side="top" sideOffset={8} className="w-56">
                                <DropdownMenuGroup>
                                    <DropdownMenuLabel>{profile?.display_name || 'Konto'}</DropdownMenuLabel>
                                    <DropdownMenuItem render={<NavLink to="/profile" onClick={handleNavClick} />}>
                                        <User aria-hidden />
                                        Profil
                                    </DropdownMenuItem>
                                    <DropdownMenuItem render={<NavLink to="/settings" onClick={handleNavClick} />}>
                                        <Settings aria-hidden />
                                        Einstellungen
                                    </DropdownMenuItem>
                                </DropdownMenuGroup>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem variant="destructive" onClick={handleSignOut}>
                                    <LogOut aria-hidden />
                                    Abmelden
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </SidebarFooter>
                <SidebarRail />
            </Sidebar>

            <SidebarInset className="h-dvh min-h-0 overflow-hidden bg-transparent">
                {!isChatRoute && (
                    <div className="flex shrink-0 justify-end px-3 pb-1 pt-[max(0.5rem,calc(0.5rem+env(safe-area-inset-top,0px)))] md:hidden">
                        {isMobile && (
                            <MobileQuickMenu
                                unreadCount={unreadCount}
                                onCountChange={setUnreadCount}
                            />
                        )}
                    </div>
                )}
                <div
                    ref={mainContentRef}
                    tabIndex={-1}
                    aria-label="Hauptinhalt"
                    className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overflow-x-clip scroll-pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] focus:outline-none md:scroll-pb-0"
                >
                    <m.div
                        key={location.pathname}
                        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={reduceMotion ? { duration: 0 } : { opacity: PAGE_ENTER, y: SPRING.settle }}
                        className={cn(
                            'flex min-h-0 w-full flex-1 flex-col',
                            isChatRoute && 'bg-chat-header'
                        )}
                    >
                        <AccessGuard>
                            <Outlet />
                        </AccessGuard>
                    </m.div>
                    <div className="h-[calc(6.5rem+env(safe-area-inset-bottom,0px))] shrink-0 md:hidden" />
                </div>
            </SidebarInset>

            <nav
                aria-label="Hauptnavigation"
                className={cn(
                    // Floating glass bar: one inset on every edge (8px plus the
                    // bottom safe area), so the left gap can never look larger
                    // than the top gap.
                    'fixed inset-x-2 bottom-[max(0.5rem,calc(0.5rem+env(safe-area-inset-bottom,0px)))] z-50',
                    'grid h-[4.75rem] grid-cols-5 items-stretch overflow-hidden rounded-full border border-border/60 p-1.5 max-[399px]:p-1 md:hidden',
                    'bg-card/95 supports-[backdrop-filter]:bg-card/85 backdrop-blur-xl backdrop-saturate-150',
                    'shadow-[0_1px_0_0_rgb(255_255_255/0.7)_inset,0_-1px_0_0_rgb(24_24_27/0.04)_inset,0_18px_45px_-18px_rgb(16_24_40/0.45),0_4px_14px_-8px_rgb(16_24_40/0.18)]',
                    'dark:shadow-[0_1px_0_0_rgb(255_255_255/0.08)_inset,0_-1px_0_0_rgb(0_0_0/0.35)_inset,0_18px_45px_-18px_rgb(0_0_0/0.7),0_4px_14px_-8px_rgb(0_0_0/0.4)]',
                    // Top sheen and a faint bottom bounce keep the bar reading
                    // as a piece of glass instead of a flat card.
                    'before:pointer-events-none before:absolute before:inset-x-10 before:top-0 before:h-px before:bg-linear-to-r before:from-transparent before:via-white/80 before:to-transparent dark:before:via-white/20',
                    'after:pointer-events-none after:absolute after:inset-x-8 after:bottom-0 after:h-px after:bg-linear-to-r after:from-transparent after:via-foreground/5 after:to-transparent'
                )}
            >
                {mobileNavItems.map((item) => {
                    const Icon = item.icon;
                    if (item.isAction) {
                        return (
                            <Button
                                key={item.to}
                                variant="unstyled"
                                size="unstyled"
                                hapticStyle={false}
                                type="button"
                                onClick={() => {
                                    handleNavClick();
                                    navigate('/create-ad');
                                }}
                                className="group flex h-full w-full min-w-0 items-center justify-center px-0.5 max-[399px]:px-0"
                                title={createAdHint}
                                aria-label={createAdAriaLabel}
                                aria-current={createAdActive ? 'page' : undefined}
                            >
                                <span
                                    className={cn(
                                        'grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_1px_0_0_rgb(255_255_255/0.5)_inset,0_8px_18px_-8px_rgb(234_179_8/0.8)] transition-[background-color,box-shadow,transform] duration-150 ease-out hover:bg-primary-hover active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100',
                                        createAdLocked && 'bg-muted text-muted-foreground shadow-none hover:bg-muted',
                                        createAdActive && 'ring-2 ring-foreground/85 ring-offset-2 ring-offset-card'
                                    )}
                                >
                                    {createAdLocked
                                        ? <Lock size={20} strokeWidth={2.2} aria-hidden />
                                        : <Plus size={22} strokeWidth={2.4} aria-hidden />}
                                </span>
                            </Button>
                        );
                    }

                    const active = isMobileNavActive(item.to);
                    return (
                        <Link
                            key={item.to}
                            to={item.to}
                            onClick={handleNavClick}
                            className="group relative flex h-full w-full min-w-0 items-center justify-center px-0.5 max-[399px]:px-0"
                            title={item.label}
                            aria-current={active ? 'page' : undefined}
                        >
                            <span
                                className={cn(
                                    /* Der aktive Hintergrund liegt als eigenes,
                                       layoutId-verbundenes Element unter Icon und
                                       Label. So wandert nur die Fläche, nicht der
                                       Inhalt; bei reduzierter Bewegung bleibt sie
                                       statisch. */
                                    'relative isolate flex h-full w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-full text-xs font-medium transition-[color,background-color,transform,scale] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] group-active:scale-[0.96] motion-reduce:transition-none motion-reduce:group-active:scale-100',
                                    active
                                        ? 'text-primary-soft-foreground dark:text-foreground'
                                        : 'text-muted-foreground group-hover:bg-muted/50 group-hover:text-foreground'
                                )}
                            >
                                {active && (
                                    <m.span
                                        layoutId={reduceMotion ? undefined : 'mobile-nav-active'}
                                        initial={false}
                                        transition={reduceMotion ? { duration: 0 } : SPRING.settle}
                                        className={cn(
                                            'absolute inset-0 -z-10 rounded-full',
                                            // Liquid-glass fill: translucent yellow
                                            // bleeding into mint, with a crisp inner
                                            // highlight instead of a flat block.
                                            'bg-linear-to-br from-primary-soft/95 via-primary-soft/85 to-pastel-mint/75',
                                            'shadow-[inset_0_1px_0_0_rgb(255_255_255/0.9),inset_0_-1px_0_0_rgb(24_24_27/0.04),0_8px_20px_-14px_rgb(250_204_21/0.9)]',
                                            'dark:from-muted/95 dark:via-muted/85 dark:to-muted/75',
                                            'dark:shadow-[inset_0_1px_0_0_rgb(255_255_255/0.08)]'
                                        )}
                                        aria-hidden
                                    />
                                )}
                                <Icon size={20} strokeWidth={active ? 2.25 : 2} className="relative z-10" aria-hidden />
                                <span className="relative z-10 max-w-full truncate tracking-[-0.02em] max-[399px]:tracking-[-0.05em]">{item.label}</span>
                            </span>
                        </Link>
                    );
                })}
            </nav>

            <InstallPrompt />
        </>
    );
}
