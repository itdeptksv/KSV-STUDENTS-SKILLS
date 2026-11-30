import { Link } from 'react-router-dom';
import { Award, BookOpen, Users, Trophy, Image, ArrowRight, Target, Lightbulb, Book, Brain, Languages, Heart, Clock, Monitor, Shield, HeartPulse, Dumbbell, Sparkles, Briefcase, Palette } from 'lucide-react';
import SchoolBrand from '../../components/common/SchoolBrand';

const SKILL_CATEGORIES = [
  { name: 'Academic', skills: ['reading', 'writing', 'numeracy', 'scientific thinking'], icon: Book, color: 'text-blue-600 bg-blue-50' },
  { name: 'Language Skills', skills: ['Listening', 'Speaking', 'Reading', 'Writing Skills'], icon: Languages, color: 'text-violet-600 bg-violet-50' },
  { name: 'Sports', skills: ['Coordination', 'Team Games', 'Athletics', 'Yoga', 'Self-Defence', 'Sportsmanship'], icon: Dumbbell, color: 'text-orange-600 bg-orange-50' },
  { name: 'Extracurricular', skills: ['Music', 'Dance', 'Drama', 'Art and Craft', 'Debate', 'Elocution', 'Quiz', 'Clubs', 'NCC/NSS/Scouts', 'Event Management'], icon: Sparkles, color: 'text-purple-600 bg-purple-50' },
  { name: 'Creative', skills: ['Imagination', 'Cultural Appreciation'], icon: Palette, color: 'text-fuchsia-600 bg-fuchsia-50' },
  { name: 'Digital', skills: ['Computer Literacy', 'Cyber Safety', 'Information Literacy', 'Coding'], icon: Monitor, color: 'text-sky-600 bg-sky-50' },
  { name: 'Thinking', skills: ['Critical Thinking', 'Creativity', 'Problem Solving', 'Decision Making', 'Reasoning'], icon: Brain, color: 'text-cyan-600 bg-cyan-50' },
  { name: 'Social and Emotional', skills: ['Teamwork', 'Empathy', 'Self-Confidence'], icon: Heart, color: 'text-pink-600 bg-pink-50' },
  { name: 'Life Skills', skills: ['Time Management', 'Self-Discipline', 'Goal Setting', 'Financial Literacy'], icon: Clock, color: 'text-amber-600 bg-amber-50' },
  { name: 'Health', skills: ['Hygiene', 'Nutrition', 'First Aid', 'Well-Being'], icon: HeartPulse, color: 'text-red-600 bg-red-50' },
  { name: 'Values', skills: ['honesty', 'respect', 'civic sense'], icon: Shield, color: 'text-emerald-600 bg-emerald-50' },
  { name: 'Vocational', skills: ['Gardening', 'Cooking', 'Handicrafts', 'Entrepreneurship Skills'], icon: Briefcase, color: 'text-teal-600 bg-teal-50' },
];

const HOW_IT_WORKS = [
  { step: '01', title: 'Observe', desc: 'Teachers watch students\' skills in class and in activities.' },
  { step: '02', title: 'Record', desc: 'Progress is entered regularly on the portal.' },
  { step: '03', title: 'Review', desc: 'Strengths and areas for improvement are highlighted.' },
  { step: '04', title: 'Grow', desc: 'Guidance and next steps help each student improve.' },
];

const WHO_BENEFITS = [
  { role: 'Students', desc: 'see their own progress and set goals.', icon: Award, color: 'text-blue-600 bg-blue-50' },
  { role: 'Teachers', desc: 'plan support that fits each learner.', icon: Users, color: 'text-teal-600 bg-teal-50' },
  { role: 'Parents', desc: 'stay informed and can help at home.', icon: Heart, color: 'text-pink-600 bg-pink-50' },
];

export default function AboutPage() {
  return (
    <div>
      {/* Hero */}
      <section className="bg-brand-gradient text-white py-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <SchoolBrand size="hero" align="center" className="mb-6" />
          <h1 className="text-4xl sm:text-5xl font-bold mb-4 leading-tight text-white">
            About Kanchi Skill Education
          </h1>
          <p className="text-lg text-white mb-8 max-w-2xl mx-auto">
            Kanchi Skill Education tracks and supports each student's all-round development. It records growth in academics and also in the life skills, values, sports and creative talents that shape a well-rounded person.
          </p>
        </div>
      </section>

      {/* Our Purpose */}
      <section className="py-16 px-4 bg-gradient-to-br from-primary via-[var(--color-glacier)] to-[#0d9488]">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-[#1E3A5F] mb-3">Our Purpose</h2>
            <p className="text-[#475569] max-w-2xl mx-auto">
              Every child has unique strengths. The portal helps teachers, students and parents see those strengths, notice where support is needed, and work together on steady progress. It follows the holistic development approach of NEP 2020.
            </p>
          </div>
        </div>
      </section>

      {/* Skills We Track */}
      <section className="py-16 px-4 bg-slate-50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-[#1E3A5F] mb-3">Skills We Track</h2>
            <p className="text-[#475569] max-w-2xl mx-auto">
              The portal covers 12 skill categories spanning academics, life skills, values, sports and creative talents.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {SKILL_CATEGORIES.map((cat) => (
              <div key={cat.name} className="bg-white rounded-xl p-6 border border-slate-200 hover:shadow-md transition-shadow">
                <div className="flex items-start gap-4">
                  <div className={`inline-flex p-3 rounded-xl ${cat.color}`}>
                    <cat.icon size={22} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-[#1E3A5F] mb-2">{cat.name}</h3>
                    <ul className="text-sm text-[#475569] space-y-1">
                      {cat.skills.map((skill) => (
                        <li key={skill} className="flex items-center gap-1.5">
                          <span className="text-teal-500">•</span>
                          <span>{skill}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-16 px-4 bg-gradient-to-br from-primary via-[var(--color-glacier)] to-[#0d9488]">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-[#1E3A5F] mb-3">How It Works</h2>
          </div>
          <div className="space-y-6">
            {HOW_IT_WORKS.map(({ step, title, desc }) => (
              <div key={step} className="flex gap-4 p-5 rounded-xl border border-slate-200 bg-slate-50/50">
                <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center font-bold text-lg">
                  {step}
                </div>
                <div>
                  <h3 className="font-semibold text-[#1E3A5F] mb-1">{title}</h3>
                  <p className="text-sm text-[#475569]">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Who Benefits */}
      <section className="py-16 px-4 bg-slate-50">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-[#1E3A5F] mb-3">Who Benefits</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {WHO_BENEFITS.map(({ role, desc, icon: Icon, color }) => (
              <div key={role} className="text-center p-6 rounded-xl border border-slate-200 bg-white hover:shadow-md transition-shadow">
                <div className={`inline-flex p-4 rounded-xl ${color} mb-4`}>
                  <Icon size={24} />
                </div>
                <h3 className="font-semibold text-[#1E3A5F] mb-2">{role}</h3>
                <p className="text-sm text-[#475569]">{role} {desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Vision */}
      <section className="py-16 px-4 bg-gradient-to-br from-primary via-[var(--color-glacier)] to-[#0d9488] text-white">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-4">Our Vision</h2>
          <p className="text-xl text-white mb-8">"Nurturing every child's potential, one skill at a time."</p>
          <Link to="/skills" className="bg-primary hover:bg-primary/90 text-white px-8 py-3 rounded-xl font-medium transition-colors inline-flex items-center gap-2">
            Explore Skills <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </div>
  );
}