import React from 'react';
import { GraduationCap, ShieldCheck, Database, Server } from 'lucide-react';

export const Footer = () => {
  return (
    <footer className="bg-slate-900 text-slate-400 text-xs py-12 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          <div className="space-y-3">
            <div className="flex items-center space-x-2 text-white font-bold text-base">
              <GraduationCap className="w-5 h-5 text-indigo-400" />
              <span>Elite Junior College</span>
            </div>
            <p className="text-slate-400 leading-relaxed">
              Official centralized online portal for 1st Year & 2nd Year Intermediate Education. Built for students, parents, faculty, and administrative leadership.
            </p>
          </div>

          <div>
            <h4 className="text-white font-semibold text-sm mb-3">Academic Branches</h4>
            <ul className="space-y-1.5 text-slate-400">
              <li>MPC (Maths, Physics, Chemistry)</li>
              <li>BiPC (Biology, Physics, Chemistry)</li>
              <li>MA (Modern Arts & Humanities)</li>
              <li>Custom Streams Supported</li>
            </ul>
          </div>

          <div>
            <h4 className="text-white font-semibold text-sm mb-3">Production Architecture</h4>
            <div className="space-y-2 text-slate-400">
              <div className="flex items-center space-x-2">
                <Server className="w-3.5 h-3.5 text-indigo-400" />
                <span>Express API on Render</span>
              </div>
              <div className="flex items-center space-x-2">
                <Database className="w-3.5 h-3.5 text-emerald-400" />
                <span>Supabase PostgreSQL Pool</span>
              </div>
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                <span>JWT & Role-Based Security</span>
              </div>
            </div>
          </div>

          <div>
            <h4 className="text-white font-semibold text-sm mb-3">Portal Direct Access</h4>
            <ul className="space-y-1.5 text-slate-400">
              <li><a href="/login?role=principal" className="hover:text-indigo-400">Principal / Admin Login</a></li>
              <li><a href="/login?role=faculty" className="hover:text-indigo-400">Faculty Workspace</a></li>
              <li><a href="/login?role=student" className="hover:text-indigo-400">Student Portal</a></li>
              <li><a href="/login?role=parent" className="hover:text-indigo-400">Parent Child Tracker</a></li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between text-slate-500 text-center sm:text-left gap-4">
          <p>© {new Date().getFullYear()} College Management & Student Portal System. All rights reserved.</p>
          <p>Stage 01 Architecture Baseline • Render + Vercel + Supabase</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
