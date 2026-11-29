import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, MapPin, Phone, Mail, Clock, ShieldCheck } from 'lucide-react';
import { publicFooterConfig } from '../../config/navigation.config';

/**
 * Public Website Footer
 * Multi-column structured institutional footer with accreditation & contact cues.
 */
export const PublicFooter = () => {
  const { institution, quickLinks, academicStreams, studentResources, contact, legal } = publicFooterConfig;

  return (
    <footer className="bg-[#102A43] text-white border-t border-[#183B56]">
      {/* Main Footer Columns */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-10">
          {/* Col 1: Institutional Overview (2 spans) */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#183B56] flex items-center justify-center text-[#C49A45] border border-[#183B56]">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-base tracking-tight text-white">{institution.name}</h3>
                <p className="text-2xs font-semibold uppercase tracking-wider text-[#C49A45]">{institution.code}</p>
              </div>
            </div>

            <p className="text-xs text-[#8FBAD7] leading-relaxed max-w-sm">
              {institution.description}
            </p>

            <div className="flex items-center gap-2 pt-2 text-xs text-[#DCEAF3]">
              <ShieldCheck className="w-4 h-4 text-[#C49A45] flex-shrink-0" />
              <span>{institution.accreditation}</span>
            </div>
          </div>

          {/* Col 2: Academic Streams */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#C49A45] mb-4">
              Academic Streams
            </h4>
            <ul className="space-y-2.5 text-xs text-[#8FBAD7]">
              {academicStreams.map((link, idx) => (
                <li key={idx}>
                  <Link to={link.path} className="hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 3: Student Resources */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#C49A45] mb-4">
              Student Portals
            </h4>
            <ul className="space-y-2.5 text-xs text-[#8FBAD7]">
              {studentResources.map((link, idx) => (
                <li key={idx}>
                  <Link to={link.path} className="hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 4: Campus Contact Info */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#C49A45] mb-4">
              Campus Office
            </h4>
            <div className="space-y-2.5 text-xs text-[#8FBAD7]">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#C49A45] flex-shrink-0 mt-0.5" />
                <span className="leading-snug">{contact.address}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#C49A45] flex-shrink-0" />
                <span>{contact.phone}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#C49A45] flex-shrink-0" />
                <span>{contact.email}</span>
              </div>
              <div className="flex items-center gap-2 pt-1 text-2xs text-[#DCEAF3]">
                <Clock className="w-3.5 h-3.5 text-[#C49A45] flex-shrink-0" />
                <span>{contact.officeHours}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Footer: Copyright & Legal */}
      <div className="border-t border-[#183B56] bg-[#0C2034] py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs text-[#8FBAD7] gap-3">
          <p>{legal.copyright}</p>
          <div className="flex items-center space-x-6 text-2xs">
            {legal.links.map((link, idx) => (
              <Link key={idx} to={link.path} className="hover:text-white transition-colors">
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
};

export default PublicFooter;
