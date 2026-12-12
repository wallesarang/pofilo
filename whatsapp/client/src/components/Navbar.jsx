import React from 'react';
import { LogOut } from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab, onOpenAuth, user, onSignOut }) {
  return (
    <nav className="fixed top-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-b border-[#E5E5E5] px-4 sm:px-6 flex items-center justify-between">
      {/* Brand */}
      <button
        onClick={() => setActiveTab('home')}
        className="text-[18px] font-semibold text-[#1A1916] tracking-tight hover:opacity-75 transition-opacity"
      >
        Whape
      </button>

      {/* Nav links */}
      <div className="flex items-center space-x-6 sm:space-x-8">
        <button
          onClick={() => setActiveTab('templates')}
          className={`text-[13px] transition-colors cursor-pointer ${activeTab === 'templates' ? 'text-[#1A1916] font-medium' : 'text-[#6B6860] hover:text-[#1A1916]'
            }`}
        >
          Templates
        </button>

        <button
          onClick={() => {
            setActiveTab('home');
            setTimeout(() => {
              document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
            }, 50);
          }}
          className="text-[13px] text-[#6B6860] hover:text-[#1A1916] font-normal transition-colors"
        >
          Pricing
        </button>

        <button
          onClick={() => {
            setActiveTab('home');
            setTimeout(() => {
              document.getElementById('upcoming')?.scrollIntoView({ behavior: 'smooth' });
            }, 50);
          }}
          className="text-[13px] text-[#6B6860] hover:text-[#1A1916] font-normal transition-colors"
        >
          Upcoming
        </button>

        <button
          onClick={() => setActiveTab('docs')}
          className={`text-[13px] transition-colors ${activeTab === 'docs' ? 'text-[#1A1916] font-medium' : 'text-[#6B6860] hover:text-[#1A1916]'
            }`}
        >
          Docs
        </button>

        <button
          onClick={() => setActiveTab('blog')}
          className={`text-[13px] transition-colors ${activeTab === 'blog' ? 'text-[#1A1916] font-medium' : 'text-[#6B6860] hover:text-[#1A1916]'
            }`}
        >
          Blog
        </button>

        {/* Auth CTA: Shows Sign In when logged out, or Workspace when logged in */}
        {user ? (
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setActiveTab('workspace')}
              className="text-[13px] font-medium text-[#1A1916] bg-[#F5F5F5] hover:bg-[#EBEBEB] border border-[#E5E5E5] px-3.5 py-1.5 rounded-md transition-colors"
            >
              Workspace
            </button>
            <button
              onClick={onSignOut}
              title="Sign out"
              className="text-xs text-[#B0AEA8] hover:text-[#1A1916] transition-colors p-1"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            onClick={() => onOpenAuth('login')}
            className="text-[13px] font-medium text-[#1A1916] bg-transparent hover:bg-[#F5F5F5] border border-[#E5E5E5] hover:border-[#B0AEA8] px-4 py-1.5 rounded-md transition-all shadow-xs"
          >
            Sign in
          </button>
        )}
      </div>
    </nav>
  );
}
