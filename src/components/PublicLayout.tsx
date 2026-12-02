import React, { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, MessageCircle, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useThemeLang } from '../contexts/ThemeLangContext';
import { buildWaMeUrl } from '../shared/constants';
import type { PlatformSettings } from '../shared/types';

export function PublicLayout({ settings }: { settings: PlatformSettings }) {
  const { user, isAdmin } = useAuth();
  const { lang, setLang, t } = useThemeLang();
  const [mobileMenu, setMobileMenu] = useState(false);
  const hunterTarget = user && isAdmin ? '/hunter' : '/login';

  const waUrl = buildWaMeUrl(
    settings.whatsappE164 || '2290140068605',
    lang === 'en'
      ? 'Hello 3ADev Innovation, I would like to discuss a digital project.'
      : 'Bonjour 3ADev Innovation, je souhaite échanger au sujet d’un projet numérique.'
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#101114] text-[#F5F5F5]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#101114]/95 backdrop-blur border-b border-[#30323A]">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link
            to="/public"
            className="font-display font-bold text-base tracking-tight text-[#F5F5F5] whitespace-nowrap shrink-0"
          >
            3ADev Innovation
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#9297A1]">
            <NavLink
              to="/public/services"
              className={({ isActive }) =>
                `hover:text-[#F5F5F5] transition-colors whitespace-nowrap shrink-0 ${isActive ? 'text-[#F5F5F5]' : ''}`
              }
            >
              {t('Services', 'Services')}
            </NavLink>
            <NavLink
              to="/public/solutions"
              className={({ isActive }) =>
                `hover:text-[#F5F5F5] transition-colors whitespace-nowrap shrink-0 ${isActive ? 'text-[#F5F5F5]' : ''}`
              }
            >
              {t('Solutions', 'Solutions')}
            </NavLink>
            <NavLink
              to="/public/projects"
              className={({ isActive }) =>
                `hover:text-[#F5F5F5] transition-colors whitespace-nowrap shrink-0 ${isActive ? 'text-[#F5F5F5]' : ''}`
              }
            >
              {t('Réalisations', 'Projects')}
            </NavLink>
            <NavLink
              to="/public/about"
              className={({ isActive }) =>
                `hover:text-[#F5F5F5] transition-colors whitespace-nowrap shrink-0 ${isActive ? 'text-[#F5F5F5]' : ''}`
              }
            >
              {t('À propos', 'About')}
            </NavLink>
            <NavLink
              to="/public/contact"
              className={({ isActive }) =>
                `hover:text-[#F5F5F5] transition-colors whitespace-nowrap shrink-0 ${isActive ? 'text-[#F5F5F5]' : ''}`
              }
            >
              {t('Contact', 'Contact')}
            </NavLink>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={hunterTarget}
              className="hidden sm:inline-flex px-3 py-2 border border-[#30323A] hover:border-[#D92332] text-[#F5F5F5] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {t('Trouver des clients', 'Client Hunter')}
            </Link>
            <Link
              to="/public/request-project"
              className="hidden sm:inline-flex px-4 py-2 bg-[#D92332] hover:bg-[#B91F2C] text-white text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {t('Décrire mon projet', 'Describe My Project')}
            </Link>
            <button
              onClick={() => setMobileMenu(!mobileMenu)}
              className="md:hidden p-2 border border-[#30323A] rounded-md text-[#9297A1]"
              aria-label="Menu"
            >
              {mobileMenu ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <div className="md:hidden border-t border-[#30323A] bg-[#191B20] px-6 py-4 space-y-3 text-sm">
            <Link to="/public/services" onClick={() => setMobileMenu(false)} className="block text-[#F5F5F5]">
              {t('Services', 'Services')}
            </Link>
            <Link to="/public/solutions" onClick={() => setMobileMenu(false)} className="block text-[#F5F5F5]">
              {t('Solutions', 'Solutions')}
            </Link>
            <Link to="/public/projects" onClick={() => setMobileMenu(false)} className="block text-[#F5F5F5]">
              {t('Réalisations', 'Projects')}
            </Link>
            <Link to="/public/about" onClick={() => setMobileMenu(false)} className="block text-[#F5F5F5]">
              {t('À propos', 'About')}
            </Link>
            <Link to="/public/contact" onClick={() => setMobileMenu(false)} className="block text-[#F5F5F5]">
              {t('Contact', 'Contact')}
            </Link>
            <Link
              to={hunterTarget}
              onClick={() => setMobileMenu(false)}
              className="block text-[#D92332] font-medium"
            >
              {t('Trouver des clients (Espace Hunter)', 'Client Hunter Workspace')}
            </Link>
            <Link
              to="/public/request-project"
              onClick={() => setMobileMenu(false)}
              className="inline-block px-4 py-2 bg-[#D92332] text-white text-xs font-medium rounded-md"
            >
              {t('Décrire mon projet', 'Describe My Project')}
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-[#30323A] bg-[#191B20]">
        <div className="max-w-[1200px] mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8 text-sm">
          <div className="space-y-3 md:col-span-2">
            <div className="font-display font-bold text-base text-[#F5F5F5]">{settings.companyName}</div>
            <p className="text-[#9297A1] max-w-md">{settings.slogan}</p>
            <div className="flex items-center gap-3 text-xs text-[#9297A1]">
              <span>{settings.contactEmail}</span>
              <span aria-hidden="true">·</span>
              <span>WhatsApp : {settings.whatsappDisplay}</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-medium text-[#F5F5F5]">{t('Navigation', 'Navigation')}</div>
            <div className="space-y-1.5 text-[#9297A1]">
              <Link to="/public/services" className="block hover:text-[#F5F5F5]">
                {t('Catalogue des services', 'Service Catalog')}
              </Link>
              <Link to="/public/request-project" className="block hover:text-[#F5F5F5]">
                {t('Demander un devis', 'Request a Quote')}
              </Link>
              <Link to="/public/privacy" className="block hover:text-[#F5F5F5]">
                {t('Politique de confidentialité', 'Privacy Policy')}
              </Link>
              <Link to="/login" className="block hover:text-[#F5F5F5]">
                {t('Espace Administrateur', 'Admin Portal')}
              </Link>
            </div>
          </div>

          <div className="space-y-3">
            <div className="font-medium text-[#F5F5F5]">{t('Contact direct', 'Direct Contact')}</div>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#202228] hover:bg-[#30323A] border border-[#30323A] rounded-md text-xs font-medium text-[#F5F5F5] transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#D92332]" />
              <span>{t('Contacter sur WhatsApp', 'Contact on WhatsApp')}</span>
            </a>
            <div>
              <button
                onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')}
                className="text-xs font-mono text-[#9297A1] hover:text-[#F5F5F5]"
              >
                {lang === 'fr' ? 'Switch to English (EN)' : 'Passer en Français (FR)'}
              </button>
            </div>
          </div>
        </div>
        <div className="border-t border-[#30323A] py-4 px-6 text-center text-xs text-[#9297A1]">
          © {new Date().getFullYear()} {settings.companyName} — {settings.publicDomain}
        </div>
      </footer>
    </div>
  );
}
