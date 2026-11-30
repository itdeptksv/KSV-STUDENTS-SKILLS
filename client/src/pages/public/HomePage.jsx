import { Link } from 'react-router-dom';
import { Award, BookOpen, Users, Trophy, Image, ArrowRight, Star, Target, Lightbulb } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { skills as skillsApi } from '../../services';
import { formatDate } from '../../utils/helpers';
import SchoolBrand from '../../components/common/SchoolBrand';

const SKILL_ICONS = ['📖', '✍️', '🎤', '👂', '🔢', '💻', '🎨', '🎵', '⚽', '🌟'];

export default function HomePage() {
  const [skillAreas, setSkillAreas] = useState([]);
  const skillAreasSectionRef = useRef(null);
  const [skillAreasVisible, setSkillAreasVisible] = useState(false);
  const featureCardsRef = useRef(null);
  const [featureCardsVisible, setFeatureCardsVisible] = useState(false);

  useEffect(() => {
    skillsApi.listAreas().then((r) => setSkillAreas(r.data.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    const section = skillAreasSectionRef.current;
    if (!section) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setSkillAreasVisible(true);
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setSkillAreasVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.15 });

    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const grid = featureCardsRef.current;
    if (!grid) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setFeatureCardsVisible(true);
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setFeatureCardsVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.15 });

    observer.observe(grid);
    return () => observer.disconnect();
  }, []);

  return (
    <div>
      {/* Hero */}
      <section
        className="relative text-white py-20 px-4 overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #1e3a5f 0%, #2a6496 40%, #0e7490 75%, #0d9488 100%)' }}
      >
        {/* Decorative wave blobs */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg className="absolute -top-24 -left-24 w-[480px] opacity-20" viewBox="0 0 480 480" fill="none">
            <ellipse cx="240" cy="240" rx="240" ry="200" fill="#74A9D8" />
          </svg>
          <svg className="absolute -bottom-16 -right-16 w-[400px] opacity-15" viewBox="0 0 400 400" fill="none">
            <ellipse cx="200" cy="200" rx="200" ry="160" fill="#0d9488" />
          </svg>
          <svg className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] opacity-10" viewBox="0 0 700 300" fill="none">
            <path d="M0 150 Q175 0 350 150 Q525 300 700 150" stroke="#74A9D8" strokeWidth="60" fill="none" />
          </svg>
        </div>

        <div className="relative max-w-4xl mx-auto text-center">
          {/* Logo with tight white pill */}
          <div className="flex justify-center mb-6">
            <div className="rounded-xl bg-white shadow-md" style={{ padding: '6px 10px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
              <SchoolBrand size="hero" align="left" />
            </div>
          </div>

          <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full px-4 py-1.5 text-sm mb-6">
            <Star size={14} className="text-yellow-300" />
            <span>Student Skills Development Portal</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold mb-4 leading-tight text-white">
            Discover & Develop<br />Every Student's Potential
          </h1>
          <p className="text-lg text-white/90 mb-8 max-w-2xl mx-auto">
            Kanchi Skill Education tracks, nurtures, and celebrates the diverse skills of every student — from academics to arts, sports to leadership.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Link to="/skills" className="bg-[#0f172a] hover:bg-[#162d4a] text-white px-6 py-3 rounded-xl font-medium transition-colors flex items-center gap-2 shadow-md">
              Explore Skills <ArrowRight size={16} />
            </Link>
            <Link to="/gallery" className="bg-transparent hover:bg-white/10 text-white px-6 py-3 rounded-xl font-medium transition-colors border border-white">
              View Gallery
            </Link>
          </div>
        </div>

        {/* Bottom wave */}
        <div aria-hidden="true" className="absolute bottom-0 left-0 w-full overflow-hidden leading-none">
          <svg viewBox="0 0 1440 56" preserveAspectRatio="none" className="w-full h-10 sm:h-14" fill="none">
            <path d="M0 56 C360 0 1080 0 1440 56 L1440 56 L0 56 Z" fill="white" fillOpacity="0.06" />
            <path d="M0 56 C480 20 960 20 1440 56 L1440 56 L0 56 Z" fill="white" fillOpacity="0.04" />
          </svg>
        </div>
      </section>

      {/* Vision */}
      <section
        className="py-16 px-4"
        style={{ background: 'linear-gradient(135deg, #1e3a5f 0%, #2a6496 40%, #0e7490 75%, #0d9488 100%)' }}
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-white mb-3">Our Vision</h2>
            <p className="text-white/80 max-w-2xl mx-auto">Empowering every student to discover their unique strengths and grow into confident, capable individuals.</p>
          </div>
          <div ref={featureCardsRef} className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { icon: Target, title: 'Track Progress', desc: 'Monitor skill development across all areas with structured assessments and visual progress reports.', iconCls: 'text-cyan-200 bg-white/10' },
              { icon: Award, title: 'Celebrate Achievement', desc: 'Recognize and reward student accomplishments through competitions, certificates, and gallery showcases.', iconCls: 'text-yellow-200 bg-white/10' },
              { icon: Lightbulb, title: 'Guide Growth', desc: "Provide teachers and parents with actionable insights to support each student's unique learning journey.", iconCls: 'text-emerald-200 bg-white/10' },
            ].map(({ icon: Icon, title, desc, iconCls }, index) => (
              <div
                key={title}
                className={`home-feature-card group text-center p-6 rounded-xl border border-white/15 bg-white/10 backdrop-blur-sm ${featureCardsVisible ? 'is-visible' : ''}`}
                style={{ '--feature-card-delay': `${index * 120}ms` }}
              >
                <div className={`home-feature-icon inline-flex p-4 rounded-xl ${iconCls} mb-4 transition-colors`}><Icon size={24} /></div>
                <h3 className="font-semibold text-white mb-2">{title}</h3>
                <p className="text-sm text-white/75">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Skill Areas */}
      <section ref={skillAreasSectionRef} className="py-16 px-4 bg-slate-50">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold text-[#1E3A5F]">Skill Areas</h2>
            <Link to="/skills" className="text-primary hover:text-primary/80 text-sm font-medium flex items-center gap-1">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          {skillAreas.length === 0 ? (
            <p className="text-slate-400 text-center py-8">Skill areas will appear here once configured.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {skillAreas.slice(0, 12).map((area, i) => (
                <div
                  key={area._id}
                  className={`home-skill-card bg-white rounded-xl p-4 text-center border border-slate-200 cursor-default ${skillAreasVisible ? 'is-visible' : ''}`}
                  style={{ '--skill-card-delay': `${i * 70}ms` }}
                >
                  <div className="home-skill-emoji text-3xl mb-2">{SKILL_ICONS[i] || '⭐'}</div>
                  <p className="text-sm font-medium text-[#475569]">{area.name}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 px-4 bg-gradient-to-br from-primary via-[var(--color-glacier)] to-[#0d9488] text-white">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to track your child's progress?</h2>
          <p className="text-white mb-8">Parents and students can log in to view skill reports, achievements, and more.</p>
          <Link to="/login" className="bg-primary hover:bg-primary/90 text-white px-8 py-3 rounded-xl font-medium transition-colors inline-flex items-center gap-2">
            Login to Portal <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </div>
  );
}
