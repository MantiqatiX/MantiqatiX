import React, { useState } from 'react';
import { Smartphone, Download } from 'lucide-react';
import { InstallAppModal } from './InstallAppModal';

interface InstallAppButtonProps {
  className?: string;
  variant?: 'navbar' | 'dashboard' | 'floating';
}

export const InstallAppButton: React.FC<InstallAppButtonProps> = ({ className = '', variant = 'navbar' }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsModalOpen(true)}
        data-testid="install-app-trigger-btn"
        className={
          className ||
          (variant === 'dashboard'
            ? 'bg-slate-800 hover:bg-slate-700 text-emerald-300 font-bold text-xs px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer border border-emerald-500/30 shadow-xs'
            : 'text-emerald-400 hover:text-emerald-300 font-bold text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer bg-emerald-950/40 px-2.5 py-0.5 rounded-md border border-emerald-500/30')
        }
        title="تثبيت التطبيق على الموبايل أو الآيفون بأيقونة MantiqatiX الرسمية"
      >
        <img
          src="/assets/aistudio/9db84106-5e82-4728-8045-566110fcff3a_506a1bed.png"
          alt="MantiqatiX Install Icon"
          className="w-4 h-4 object-contain shrink-0"
        />
        <span>تثبيت البرنامج</span>
      </button>

      <InstallAppModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </>
  );
};
