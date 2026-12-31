import Link from 'next/link';
import { Mail, MapPin, Phone } from 'lucide-react';
import { Logo } from '@/components/Logo';

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

/**
 * Shared site footer used across the landing page and all public marketing pages
 * (/pricing, /blog, /universities, /for-tutors, etc.).
 */
export default function AppFooter() {
  return (
    <footer className="bg-slate-950 text-slate-200 border-t border-white/10">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <Logo variant="dark" />
            <p className="text-sm text-slate-400 leading-relaxed">
              Structured course materials, practice assessments, and tutoring for university students in Zambia.
            </p>
            <div className="flex items-center gap-3">
              <a
                href="mailto:kafiswegchimputu@gmail.com"
                aria-label="Email A+ Mentality"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-slate-300 hover:border-blue-400 hover:text-white transition"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href="https://wa.me/260772231300"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="A+ Mentality on WhatsApp"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-green-400 hover:border-green-400 hover:text-green-300 transition"
              >
                <WhatsAppIcon className="h-4 w-4" />
              </a>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Platform</h3>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li><Link href="/courses" className="hover:text-white transition">Browse courses</Link></li>
              <li><Link href="/universities" className="hover:text-white transition">Universities</Link></li>
              <li><Link href="/search" className="hover:text-white transition">Search</Link></li>
              <li><Link href="/pricing" className="hover:text-white transition">Pricing</Link></li>
              <li><Link href="/download" className="hover:text-white transition">Download App</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Community</h3>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li><Link href="/career-guidance" className="hover:text-white transition">Career Guidance</Link></li>
              <li><Link href="/mental-health" className="hover:text-white transition">Student Mental Health</Link></li>
              <li><Link href="/blog" className="hover:text-white transition">Blog &amp; News</Link></li>
              <li><Link href="/apply-as-tutor" className="hover:text-white transition">Become a Tutor</Link></li>
              <li><Link href="/about" className="hover:text-white transition">About Us</Link></li>
              <li>
                <a
                  href="https://chat.whatsapp.com/Jjlf7KhcJpDLwDBW7ylURp?s=cl&p=a&mlu=4&ilr=4"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition"
                >
                  WhatsApp Community
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Help &amp; Contact</h3>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-blue-400 shrink-0" aria-hidden="true" />
                <a href="mailto:kafiswegchimputu@gmail.com" className="hover:text-white transition break-all">
                  kafiswegchimputu@gmail.com
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-blue-400 shrink-0" aria-hidden="true" />
                <span>+260 954 953 610</span>
              </li>
              <li className="flex items-center gap-2">
                <WhatsAppIcon className="h-4 w-4 text-green-400 shrink-0" />
                <a
                  href="https://wa.me/260772231300"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-green-400 hover:text-green-300 transition"
                >
                  +260 772 231 300
                </a>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-blue-400 shrink-0" aria-hidden="true" />
                <span>Lusaka, Zambia</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-white/10 pt-6 flex flex-col items-center justify-between gap-4 text-xs text-slate-400 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} A+ Mentality Zambia. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/privacy-policy" className="hover:text-white transition">Privacy Policy</Link>
            <Link href="/terms-of-service" className="hover:text-white transition">Terms of Service</Link>
            <Link href="/refund-policy" className="hover:text-white transition">Refund Policy</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
