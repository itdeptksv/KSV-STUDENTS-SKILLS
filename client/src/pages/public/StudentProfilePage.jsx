import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { students as studentsApi, assessments as assessmentsApi, submissions as submissionsApi, classroomPerformances, competitionPerformances, skills as skillsApi } from '../../services';
import Button from '../../components/common/Button';
import { X, Award, FileText, Calendar, User, BookOpen, Trophy, Download, Eye, Star, GraduationCap, Briefcase, ArrowRight, MousePointer, CheckCircle2, AlertCircle, Layers } from 'lucide-react';
import Modal from '../../components/common/Modal';
import EmptyState from '../../components/common/EmptyState';
import StudentAvatar from '../../components/students/StudentAvatar';
import { SKILL_AREAS_CONFIG, ALL_SUB_SKILLS_CONFIG } from '../../config/skillsTaxonomy';
import { formatDate, LEVEL_LABELS, LEVEL_COLORS } from '../../utils/helpers';
import toast from 'react-hot-toast';
import { generateStudentPdf } from '../../utils/generateStudentPdf';

const NA = '—';
const LEVEL_BADGES = {
  Beginner: 'bg-slate-100 text-slate-700 border-slate-300',
  Developing: 'bg-amber-100 text-amber-800 border-amber-300',
  Proficient: 'bg-blue-100 text-blue-800 border-blue-300',
  Advanced: 'bg-emerald-100 text-emerald-800 border-emerald-300',
};

const downloadFullProfile = async (student, assessments, submissions, classroomRecords, competitionRecords, skillAreas) => {
  if (!student) return;
  try {
    toast.loading('Generating PDF report…', { id: 'pdf-gen' });
    await generateStudentPdf(student, assessments, submissions, classroomRecords, competitionRecords, skillAreas);
    toast.success('PDF report downloaded', { id: 'pdf-gen' });
  } catch (err) {
    console.error('PDF generation failed:', err);
    toast.error('Could not generate PDF. Please try again.', { id: 'pdf-gen' });
  }
};

export default function StudentProfilePage() {
  const { loading: authLoading } = useAuth();
  const { studentId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [student, setStudent] = useState(null);
  const [studentLoading, setStudentLoading] = useState(false);
  const [assessments, setAssessments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [classroomRecords, setClassroomRecords] = useState([]);
  const [classroomLoading, setClassroomLoading] = useState(false);
  const [competitionRecords, setCompetitionRecords] = useState([]);
  const [competitionLoading, setCompetitionLoading] = useState(false);
  const [skillAreas, setSkillAreas] = useState([]);
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [activeTab, setActiveTab] = useState(
    new URLSearchParams(location.search).get('tab') === 'skills' ? 'skills' : 'details'
  );

  useEffect(() => {
    setActiveTab(new URLSearchParams(location.search).get('tab') === 'skills' ? 'skills' : 'details');
  }, [location.search]);

  // Animation states
  const [pageLoaded, setPageLoaded] = useState(false);
  const [skillsTabLoaded, setSkillsTabLoaded] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const skillCardRefs = useRef([]);

  const goBack = () => {
    if (location.state?.profileParent) {
      navigate(location.state.profileParent, { replace: true });
      return;
    }

    const classId = student?.class?._id || student?.class;
    if (classId) {
      navigate(`/profile/class/${classId}/students`, { replace: true });
      return;
    }

    navigate('/profile', { replace: true });
  };

  useEffect(() => {
    if (!studentId) return;
    setPageLoaded(false);
    setSkillsTabLoaded(false);
    setStudent(null);
    setStudentLoading(true);
    studentsApi.get(studentId).then((r) => setStudent(r.data.data || null)).catch(() => setStudent(null)).finally(() => setStudentLoading(false));
  }, [studentId]);

  useEffect(() => {
    if (!studentId) return;
    const loadAll = async () => {
      try {
        const [assessmentsRes, submissionsRes, classroomRes, competitionRes, skillAreasRes] = await Promise.all([
          assessmentsApi.list({ student: studentId, status: 'approved', limit: 100 }).catch(() => ({ data: { data: [] } })),
          submissionsApi.list({ student: studentId, limit: 100 }).catch(() => ({ data: { data: [] } })),
          classroomPerformances.list({ student: studentId, limit: 100 }).catch(() => ({ data: { data: [] } })),
          competitionPerformances.list({ student: studentId, limit: 100 }).catch(() => ({ data: { data: [] } })),
          skillsApi.listAreas({ all: true }).catch(() => ({ data: { data: [] } })),
        ]);
        setAssessments(assessmentsRes.data.data || []);
        setSubmissions(submissionsRes.data.data || []);
        setClassroomRecords(classroomRes.data.data || []);
        setCompetitionRecords(competitionRes.data.data || []);
        setSkillAreas(skillAreasRes.data?.data && skillAreasRes.data.data.length > 0 ? skillAreasRes.data.data : SKILL_AREAS_CONFIG);
      } catch (err) { console.error('Failed to load student profile data:', err); }
    };
    loadAll();
  }, [studentId]);

  // Reduced motion detection
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduceMotion(mediaQuery.matches);
    const handler = (e) => setReduceMotion(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  // Page load animation trigger
  useEffect(() => {
    if (student) {
      if (reduceMotion) {
        setPageLoaded(true);
        return;
      }
      const timer = setTimeout(() => setPageLoaded(true), 50);
      return () => clearTimeout(timer);
    }
  }, [student, reduceMotion]);

  // Skills tab load animation
  useEffect(() => {
    if (activeTab === 'skills') {
      if (reduceMotion) {
        setSkillsTabLoaded(true);
        return;
      }
      const timer = setTimeout(() => setSkillsTabLoaded(true), 50);
      return () => clearTimeout(timer);
    } else {
      setSkillsTabLoaded(false);
    }
  }, [activeTab, studentId, reduceMotion]);

  // Scroll reveal IntersectionObserver for skill cards
  useEffect(() => {
    if (reduceMotion || !skillsTabLoaded) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -50px 0px' }
    );

    skillCardRefs.current.forEach((ref) => {
      if (ref) observer.observe(ref);
    });

    return () => observer.disconnect();
  }, [skillsTabLoaded, reduceMotion]);

  const getStrongSkills = useCallback(() => {
    const strongSkillIds = new Set();
    assessments.forEach((a) => { if (a.level >= 3) strongSkillIds.add(a.subSkill?._id || a.subSkill); });
    return strongSkillIds;
  }, [assessments]);

  const strongSkillIds = getStrongSkills();

  const skillsByArea = useMemo(() => {
    return skillAreas.map((area) => {
      const subSkills = area.subSkills || ALL_SUB_SKILLS_CONFIG.filter((s) => s.skillArea === area._id);
      const areaAssessments = assessments.filter((a) => (a.skillArea?._id || a.skillArea) === area._id);
      return {
        area,
        subSkills: subSkills.map((subSkill) => {
          const assessment = areaAssessments.find((a) => (a.subSkill?._id || a.subSkill) === subSkill._id);
          return { subSkill, assessment, isStrong: strongSkillIds.has(subSkill._id), level: assessment?.level || 0, levelLabel: assessment?.level ? LEVEL_LABELS[assessment.level] : 'Not Assessed', levelColor: assessment?.level ? LEVEL_COLORS[assessment.level] : 'bg-slate-100 text-slate-500 border-slate-200' };
        }),
        hasAssessments: areaAssessments.length > 0,
        assessedCount: areaAssessments.length,
        totalSubSkills: subSkills.length,
        strongCount: subSkills.filter((s) => strongSkillIds.has(s._id)).length,
      };
    });
  }, [skillAreas, assessments, strongSkillIds]);

  // Overall stats for Skills tab
  const overallStats = useMemo(() => {
    const totalSubSkills = skillsByArea.reduce((sum, s) => sum + s.totalSubSkills, 0);
    const totalAssessed = skillsByArea.reduce((sum, s) => sum + s.assessedCount, 0);
    const totalStrong = skillsByArea.reduce((sum, s) => sum + s.strongCount, 0);
    const totalNotAssessed = totalSubSkills - totalAssessed;
    return { totalSubSkills, totalAssessed, totalStrong, totalNotAssessed };
  }, [skillsByArea]);

  const tabs = [
    { id: 'details', label: 'Student Details', icon: User },
    { id: 'skills', label: 'Skills', icon: Award },
    { id: 'academics', label: 'Kanchi Reads & Work', icon: FileText },
    { id: 'classroom', label: 'Classroom Performance', icon: GraduationCap },
    { id: 'competitions', label: 'Competitions', icon: Trophy },
  ];

  if (authLoading || studentLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 to-slate-800">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-white text-lg font-medium">Loading profile...</p>
        </div>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 flex items-center justify-center">
        <div className="text-center">
          <StudentAvatar student={{}} size="2xl" showName={false} />
          <h3 className="text-xl font-bold text-slate-800 mt-4 mb-2">Student not found</h3>
          <p className="text-slate-500 mb-4">The requested student profile could not be loaded.</p>
          <Button variant="secondary" onClick={goBack}><X size={16} /> Back</Button>
        </div>
      </div>
    );
  }

  const getDelayClass = (index, maxDelay = 20) => {
    const delay = Math.min(index, maxDelay);
    return `delay-${delay}`;
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Hero Header Band */}
      <div className={`bg-gradient-to-r from-slate-900 via-slate-800 to-primary text-white px-6 py-8 shadow-xl ${pageLoaded ? 'animate-entrance-slide' : ''} ${getDelayClass(0)}`} style={{ opacity: pageLoaded ? 1 : 0 }}>
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-4">
            <button onClick={goBack} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 transition-colors btn-press" aria-label="Back">
              <X size={16} />
              <span>Back</span>
            </button>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Student Profile</h1>
              <p className="text-slate-300 text-sm mt-1">View and manage complete student information across all domains</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => downloadFullProfile(student, assessments, submissions, classroomRecords, competitionRecords, skillAreas)}
              className="flex items-center gap-2 px-4 py-2.5 bg-primary hover:bg-primary/90 text-white text-sm font-bold rounded-xl shadow-lg transition-all hover:shadow-xl hover:-translate-y-0.5 btn-press"
            >
              <Download size={16} /> Download Profile
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 md:px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Dark Navy Profile Sidebar */}
          <aside className="lg:col-span-1">
            <div className={`bg-gradient-to-b from-slate-900 to-slate-800 rounded-2xl shadow-xl text-white p-4 sticky top-6 ${pageLoaded ? 'animate-entrance-fade' : ''} ${getDelayClass(1)}`} style={{ opacity: pageLoaded ? 1 : 0 }}>
              <div className="flex flex-col items-center text-center mb-4">
                <div className="w-20 h-20 rounded-full ring-4 ring-primary/30 overflow-hidden mb-3 shadow-lg bg-slate-700">
                  <StudentAvatar student={student} size="xl" showName={false} />
                </div>
                <h2 className="text-xl font-bold">{student.name}</h2>
                <div className="flex flex-wrap justify-center gap-2 mt-2">
                  {student.admissionNumber && <span className="px-3 py-1 bg-primary/20 text-primary-light rounded-full text-xs font-medium">{student.admissionNumber}</span>}
                  {student.rollNumber && <span className="px-3 py-1 bg-white/10 text-slate-300 rounded-full text-xs font-medium">Roll: {student.rollNumber}</span>}
                </div>
              </div>

              <div className="space-y-2 text-sm">
                {[
                  { icon: BookOpen, label: 'Class', value: student.class?.name ? `${student.class.name} - ${student.section || NA}` : NA },
                  { icon: Calendar, label: 'Academic Year', value: student.academicYear?.label || NA },
                  { icon: User, label: 'Gender', value: student.gender ? student.gender.charAt(0).toUpperCase() + student.gender.slice(1) : NA },
                  { icon: Calendar, label: 'Date of Birth', value: student.dateOfBirth ? formatDate(student.dateOfBirth) : NA },
                  { icon: Award, label: 'Status', value: student.isActive ? 'Active' : 'Inactive', badge: student.isActive ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300' },
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center gap-3 p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors">
                    <item.icon size={16} className="text-primary-light flex-shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">{item.label}</p>
                      {item.badge ? (
                        <span key={item.value} className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium mt-0.5 animate-entrance-fade ${item.badge}`}>{item.value}</span>
                      ) : (
                        <p className="text-sm font-medium text-white truncate">{item.value}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Guardian Info */}
              {(student.guardian?.name || student.guardian?.phone || student.guardian?.email) && (
                <div className="mt-4 pt-4 border-t border-white/10">
                  <h3 className="text-xs uppercase tracking-wider text-slate-400 mb-3 font-semibold">Guardian Information</h3>
                  <div className="space-y-2 text-sm">
                    {student.guardian?.name && <p className="text-white font-medium">{student.guardian.name}</p>}
                    {student.guardian?.relation && <p className="text-slate-300 text-xs">{student.guardian.relation}</p>}
                    {student.guardian?.phone && <p className="text-slate-300 text-xs flex items-center gap-1.5"><Briefcase size={12} /> {student.guardian.phone}</p>}
                    {student.guardian?.email && <p className="text-slate-300 text-xs flex items-center gap-1.5"><FileText size={12} /> {student.guardian.email}</p>}
                  </div>
                </div>
              )}
            </div>
          </aside>

          {/* Main Content Area */}
          <main className="lg:col-span-3 space-y-6">
            {/* Tab Navigation */}
            <div className={`bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden ${pageLoaded ? 'animate-entrance-slide' : ''} ${getDelayClass(2)}`} style={{ opacity: pageLoaded ? 1 : 0 }}>
              <nav className="flex flex-wrap" aria-label="Profile sections">
                {tabs.map((tab, idx) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-5 py-4 text-sm font-semibold transition-all border-b-2 relative ${
                      activeTab === tab.id
                        ? 'border-primary text-primary bg-primary/5'
                        : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                    } tab-active ${activeTab === tab.id ? 'active-tab' : ''}`}
                    style={{ animationDelay: `${(idx + 1) * 60}ms` }}
                  >
                    <tab.icon size={16} />
                    {tab.label}
                  </button>
                ))}
              </nav>
            </div>

            {/* Tab Content */}
            <div className="space-y-6">
              {/* STUDENT DETAILS TAB */}
              {activeTab === 'details' && (
                <div className={`grid grid-cols-1 md:grid-cols-2 gap-6 ${pageLoaded ? 'animate-entrance-fade' : ''} ${getDelayClass(3)}`} style={{ opacity: pageLoaded ? 1 : 0 }}>
                  <DetailCard title="Basic Information" icon={<User size={20} className="text-primary" />}>
                    <div className="space-y-3">
                      <DetailRow label="Full Name" value={student.name} />
                      <DetailRow label="Date of Birth" value={student.dateOfBirth ? formatDate(student.dateOfBirth) : NA} />
                      <DetailRow label="Gender" value={student.gender ? student.gender.charAt(0).toUpperCase() + student.gender.slice(1) : NA} />
                      <DetailRow label="Admission Number" value={student.admissionNumber || NA} />
                      <DetailRow label="Roll Number" value={student.rollNumber || NA} />
                      <DetailRow label="Status" value={
                        <span key={student.isActive ? 'active' : 'inactive'} className={`px-2 py-0.5 rounded-full text-xs font-medium animate-entrance-fade ${student.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                          {student.isActive ? 'Active' : 'Inactive'}
                        </span>
                      } />
                    </div>
                  </DetailCard>

                  <DetailCard title="Academic Details" icon={<BookOpen size={20} className="text-blue-600" />}>
                    <div className="space-y-3">
                      <DetailRow label="Class" value={student.class?.name || NA} />
                      <DetailRow label="Section" value={student.section || NA} />
                      <DetailRow label="Academic Year" value={student.academicYear?.label || NA} />
                      {student.userAccount && <DetailRow label="User Account" value="Linked" />}
                      <DetailRow label="Created" value={student.createdAt ? formatDate(student.createdAt) : NA} />
                      <DetailRow label="Last Updated" value={student.updatedAt ? formatDate(student.updatedAt) : NA} />
                    </div>
                  </DetailCard>
                </div>
              )}

              {/* SKILLS TAB */}
              {activeTab === 'skills' && (
                <div className="space-y-4" role="region" aria-label="Skill development overview">
                  {/* Skills Tab Header with Introduction */}
                  <div className={`${skillsTabLoaded ? 'animate-entrance-slide' : ''} ${getDelayClass(0)}`} style={{ opacity: skillsTabLoaded ? 1 : 0 }}>
                    <h3 className="text-lg font-bold text-slate-800 mb-2">Skill Development Overview</h3>
                    <p className="text-slate-600 text-sm leading-relaxed">
                      This section presents the student's development across academic, personal, creative, and practical skill domains.
                      Each skill area contains multiple sub-skills assessed throughout the academic year.
                    </p>
                  </div>

                  {/* Legend & Stats */}
                  <div className={`${skillsTabLoaded ? 'animate-entrance-fade' : ''} ${getDelayClass(1)} bg-white rounded-2xl border border-slate-200 p-3 shadow-sm`} style={{ opacity: skillsTabLoaded ? 1 : 0 }}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex flex-wrap items-center gap-4">
                        <span className="text-sm font-semibold text-slate-700">Legend:</span>
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-full bg-emerald-500" aria-hidden="true"></span>
                          <span className="text-sm text-slate-600">Strong (Level 3+)</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-full bg-slate-300 border border-slate-400" aria-hidden="true"></span>
                          <span className="text-sm text-slate-600">Not Assessed / Lower</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 min-w-[280px] flex-wrap">
                        <StatBadge icon={Layers} label="Total Sub-Skills" value={overallStats.totalSubSkills} color="blue" />
                        <StatBadge icon={CheckCircle2} label="Assessed" value={overallStats.totalAssessed} color="emerald" />
                        <StatBadge icon={Star} label="Strong" value={overallStats.totalStrong} color="amber" />
                        <StatBadge icon={AlertCircle} label="Not Assessed" value={overallStats.totalNotAssessed} color="slate" />
                      </div>
                    </div>
                  </div>

                  {/* Skill Areas Grid */}
                  <div className={`${skillsTabLoaded ? 'animate-entrance-fade' : ''} ${getDelayClass(2)}`} style={{ opacity: skillsTabLoaded ? 1 : 0 }}>
                    {skillsByArea.length === 0 ? (
                      <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
                        <Award className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                        <h3 className="text-lg font-semibold text-slate-700 mb-2">No Skill Areas Available</h3>
                        <p className="text-slate-500">Skill areas will appear here once configured.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-2.5 items-stretch" role="list" aria-label="Skill areas">
                        {skillsByArea.map((stat, index) => {
                          const area = stat.area;
                          return (
                            <SkillAreaCard
                              key={area._id}
                              ref={(el) => { skillCardRefs.current[index] = el; }}
                              area={area}
                              stat={stat}
                              reduceMotion={reduceMotion}
                              skillsTabLoaded={skillsTabLoaded}
                              delayIndex={index + 3}
                              studentId={studentId}
                              navigate={navigate}
                              profileParent={location.state?.profileParent}
                            />
                          );
                        })}
                      </div>
                    )}

                    {skillsByArea.every((s) => s.assessedCount === 0) && (
                      <div className="mt-8 text-center py-12 bg-white rounded-2xl border-2 border-dashed border-slate-300">
                        <AlertCircle className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                        <h3 className="text-lg font-semibold text-slate-700 mb-2">No Skill Assessments Yet</h3>
                        <p className="text-slate-500 max-w-md mx-auto">
                          Skill assessments will appear here once teachers evaluate this student's skills across the 12 skill areas.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* KANCHI READS & WORK TAB */}
              {activeTab === 'academics' && (
                <div className={`${pageLoaded ? 'animate-entrance-fade' : ''} ${getDelayClass(3)}`} style={{ opacity: pageLoaded ? 1 : 0 }}>
                  <h3 className="text-lg font-bold text-slate-800 mb-4">Kanchi Reads & Work</h3>
                  {submissionsLoading ? (
                    <div className="flex items-center justify-center min-h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>
                  ) : submissions.length === 0 ? (
                    <EmptyState
                      icon={<FileText size={48} className="text-slate-300" />}
                      title="No Academic Submissions"
                      description="Student work submissions uploaded by teachers will appear here."
                    />
                  ) : (
                    <div className="space-y-4">
                      {submissions.map((sub, idx) => {
                        const files = sub.files && sub.files.length ? sub.files : [{
                          filePath: sub.filePath,
                          photoPath: sub.photoPath,
                          originalName: sub.originalName || sub.photoOriginalName,
                          mimeType: sub.mimeType,
                        }];
                        return (
                          <div key={sub._id} className={`p-5 rounded-2xl border border-slate-200 bg-white hover:border-primary transition-all shadow-sm hover:shadow-md card-hover ${getDelayClass(idx + 4)} scroll-reveal`} style={{ opacity: pageLoaded ? 1 : 0 }}>
                            <div className="flex flex-col md:flex-row md:items-center gap-4">
                              <div className="flex gap-2 md:flex-row flex-wrap">
                                {files.slice(0, 3).map((f, fIdx) => (
                                  <div key={fIdx} className="w-24 h-24 md:w-32 md:h-32 flex-shrink-0 rounded-lg border border-slate-200 overflow-hidden bg-slate-50 relative">
                                    {f.filePath || f.photoPath ? (
                                      <img src={`/${f.filePath || f.photoPath}`} alt={f.originalName || 'Work'} className="w-full h-full object-cover" />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center">
                                        <FileText size={32} className="text-slate-400" />
                                      </div>
                                    )}
                                  </div>
                                ))}
                                {files.length > 3 && (
                                  <div className="w-24 h-24 md:w-32 md:h-32 flex-shrink-0 rounded-lg border border-slate-200 flex items-center justify-center bg-slate-50 text-xs text-slate-500">
                                    +{files.length - 3}
                                  </div>
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="px-2 py-0.5 text-xs font-medium bg-primary/10 text-primary rounded border border-primary/20 badge-pop">
                                    {sub.class?.name || 'Class'}
                                  </span>
                                  <span className="text-xs text-slate-400 font-mono">
                                    {formatDate(sub.createdAt)}
                                  </span>
                                </div>
                                <p className="font-medium text-slate-800 truncate">
                                  {files[0]?.originalName || sub.photoOriginalName || 'Student Work Submission'}
                                  {files.length > 1 && <span className="text-sm text-slate-500 ml-2">(+{files.length - 1} more)</span>}
                                </p>
                                <p className="text-sm text-slate-500">
                                  Uploaded by {sub.submittedBy?.name || 'Teacher'} ({sub.submittedBy?.role || NA})
                                </p>
                              </div>
                              <Button variant="ghost" size="sm" onClick={() => setPreviewPhoto({ previewUrl: files[0]?.filePath || files[0]?.photoPath ? `/${files[0]?.filePath || files[0]?.photoPath}` : null, name: files[0]?.originalName || sub.photoOriginalName })} className="btn-press">
                                <Eye size={16} /> View
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* CLASSROOM PERFORMANCE TAB */}
              {activeTab === 'classroom' && (
                <div className={`${pageLoaded ? 'animate-entrance-fade' : ''} ${getDelayClass(3)}`} style={{ opacity: pageLoaded ? 1 : 0 }}>
                  <h3 className="text-lg font-bold text-slate-800 mb-4">Classroom Performance Records</h3>
                  {classroomLoading ? (
                    <div className="flex items-center justify-center min-h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" /></div>
                  ) : classroomRecords.length === 0 ? (
                    <EmptyState
                      icon={<GraduationCap size={48} className="text-slate-300" />}
                      title="No Classroom Records"
                      description="Classroom performance observations recorded by teachers will appear here."
                    />
                  ) : (
                    <div className="space-y-4">
                      {classroomRecords.map((rec, idx) => (
                        <div key={rec._id} className={`p-5 rounded-2xl border border-slate-200 bg-white hover:border-primary transition-all shadow-sm hover:shadow-md card-hover ${getDelayClass(idx + 4)} scroll-reveal`} style={{ opacity: pageLoaded ? 1 : 0 }}>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-100">
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <span className="px-2 py-0.5 text-xs font-medium bg-primary/10 text-primary rounded border border-primary/20 badge-pop">
                                  {rec.skillArea?.name || 'Academic'}
                                </span>
                                <span className="px-2 py-0.5 text-xs font-medium bg-slate-100 text-slate-600 rounded badge-pop">
                                  {rec.subSkill?.name || 'Sub-Skill'}
                                </span>
                              </div>
                              <h4 className="font-semibold text-slate-800">{rec.activityTitle || rec.title}</h4>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${LEVEL_BADGES[rec.performanceLevel || rec.level] || 'bg-slate-100 text-slate-700 border-slate-300'} badge-pop`}>
                                {rec.performanceLevel || rec.level}
                              </span>
                              <span className="text-xs text-slate-400 font-mono">
                                {rec.performanceDate || rec.activityDate}
                              </span>
                            </div>
                          </div>

                          {rec.performanceDescription && (
                            <p className="text-sm text-slate-600 mb-3">{rec.performanceDescription}</p>
                          )}

                          {rec.teacherObservation && (
                            <div className="bg-primary/5 p-3 rounded-lg border border-primary/10 mb-3 text-sm text-slate-700 animate-entrance-fade">
                              <span className="font-bold text-primary">Teacher Observation:</span> {rec.teacherObservation}
                            </div>
                          )}

                          {rec.photos?.length > 0 && (
                            <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
                              {rec.photos.slice(0, 6).map((photo, pIdx) => (
                                <div key={pIdx} className="relative aspect-square rounded-lg border border-slate-200 overflow-hidden bg-slate-50 hover:scale-105 transition-transform card-hover">
                                  <img
                                    src={photo.previewUrl || photo.dataUrl}
                                    alt={photo.name}
                                    onClick={() => setPreviewPhoto(photo)}
                                    className="w-full h-full object-cover cursor-pointer"
                                  />
                                </div>
                              ))}
                            </div>
                          )}

                          {rec.supportingFiles?.length > 0 && (
                            <div className="mt-3 space-y-2">
                              {rec.supportingFiles.map((doc, dIdx) => (
                                <div key={dIdx} className="flex items-center justify-between p-2 rounded-lg border border-slate-100 bg-slate-50 hover:bg-slate-100 transition-colors">
                                  <div className="flex items-center gap-2">
                                    <FileText size={16} className="text-primary" />
                                    <span className="text-sm font-medium text-slate-800 truncate max-w-xs">{doc.name}</span>
                                  </div>
                                  {doc.dataUrl && (
                                    <a href={doc.dataUrl} download={doc.name} className="text-xs font-medium text-primary hover:underline badge-pop">
                                      Download
                                    </a>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* COMPETITIONS TAB */}
              {activeTab === 'competitions' && (
                <div className={`${pageLoaded ? 'animate-entrance-fade' : ''} ${getDelayClass(3)}`} style={{ opacity: pageLoaded ? 1 : 0 }}>
                  <h3 className="text-lg font-bold text-slate-800 mb-4">Competition Records</h3>
                  {competitionLoading ? (
                    <div className="flex items-center justify-center min-h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600" /></div>
                  ) : competitionRecords.length === 0 ? (
                    <EmptyState
                      icon={<Trophy size={48} className="text-slate-300" />}
                      title="No Competition Records"
                      description="Competition achievements and participation records will appear here."
                    />
                  ) : (
                    <div className="space-y-4">
                      {competitionRecords.map((comp, idx) => (
                        <div key={comp._id} className={`p-5 rounded-2xl border border-slate-200 bg-white hover:border-primary transition-all shadow-sm hover:shadow-md card-hover ${getDelayClass(idx + 4)} scroll-reveal`} style={{ opacity: pageLoaded ? 1 : 0 }}>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-100">
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <span className="px-2 py-0.5 text-xs font-medium bg-amber-50 text-amber-700 rounded border border-amber-200 badge-pop">
                                  {comp.skillArea?.name || 'Skill Area'}
                                </span>
                                <span className="px-2 py-0.5 text-xs font-medium bg-slate-100 text-slate-600 rounded badge-pop">
                                  {comp.subSkill?.name || 'Sub-Skill'}
                                </span>
                                <span className="px-2 py-0.5 text-xs font-medium bg-slate-100 text-slate-600 rounded badge-pop">
                                  {comp.competitionType || 'Inter-Class'}
                                </span>
                              </div>
                              <h4 className="font-semibold text-slate-800">{comp.competitionName}</h4>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                                comp.participationStatus === 'Winner'
                                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                                  : 'bg-slate-100 text-slate-700 border-slate-300'
                              } badge-pop`}>
                                {comp.participationStatus === 'Winner' ? '🏆 Winner' : 'Participated'}
                              </span>
                              <span className="text-xs text-slate-400 font-mono">
                                {comp.competitionDate}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600 mb-3 bg-slate-50 p-3 rounded-lg border border-slate-100">
                            <div>
                              <span className="text-slate-400 block">Achievement / Rank:</span>
                              <strong className="text-slate-800">{comp.achievement}</strong>
                            </div>
                            {comp.awardDetails && (
                              <div>
                                <span className="text-slate-400 block">Award Details:</span>
                                <strong className="text-amber-800">{comp.awardDetails}</strong>
                              </div>
                            )}
                            {comp.organizer && (
                              <div>
                                <span className="text-slate-400 block">Organizer:</span>
                                <span className="text-slate-700">{comp.organizer}</span>
                              </div>
                            )}
                          </div>

                          {comp.description && (
                            <p className="text-sm text-slate-600 mb-4">{comp.description}</p>
                          )}

                          {comp.photos?.length > 0 && (
                            <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
                              {comp.photos.slice(0, 6).map((photo, pIdx) => (
                                <div key={pIdx} className="relative aspect-square rounded-lg border border-slate-200 overflow-hidden bg-slate-50 hover:scale-105 transition-transform card-hover">
                                  <img
                                    src={photo.previewUrl || photo.dataUrl}
                                    alt={photo.name}
                                    onClick={() => setPreviewPhoto(photo)}
                                    className="w-full h-full object-cover cursor-pointer"
                                  />
                                </div>
                              ))}
                            </div>
                          )}

                          {comp.supportingFiles?.length > 0 && (
                            <div className="mt-3 space-y-2">
                              {comp.supportingFiles.map((doc, dIdx) => (
                                <div key={dIdx} className="flex items-center justify-between p-2 rounded-lg border border-slate-100 bg-slate-50 hover:bg-slate-100 transition-colors">
                                  <div className="flex items-center gap-2">
                                    <FileText size={16} className="text-primary" />
                                    <span className="text-sm font-medium text-slate-800 truncate max-w-xs">{doc.name}</span>
                                  </div>
                                  {doc.dataUrl && (
                                    <a href={doc.dataUrl} download={doc.name} className="text-xs font-medium text-primary hover:underline badge-pop">
                                      Download
                                    </a>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </main>
        </div>
      </div>

      {/* Photo Preview Modal */}
      {previewPhoto && previewPhoto.previewUrl && (
        <Modal open={!!previewPhoto} onClose={() => setPreviewPhoto(null)} title={previewPhoto.name || 'Photo'} size="lg">
          <div className="space-y-4">
            <div className="max-h-[70vh] overflow-hidden rounded-xl bg-slate-900 flex items-center justify-center">
              <img src={previewPhoto.previewUrl} alt={previewPhoto.name} className="max-h-[70vh] w-auto object-contain" />
            </div>
            {previewPhoto.photoDescription || previewPhoto.description ? (
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-sm text-slate-700 animate-entrance-fade">
                <strong className="text-slate-500 block mb-1">Description:</strong>
                <p className="text-slate-800 leading-relaxed">{previewPhoto.photoDescription || previewPhoto.description}</p>
              </div>
            ) : null}
          </div>
        </Modal>
      )}
    </div>
  );
}

function DetailCard({ title, icon, children }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow card-hover">
      <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
        <div className="p-2 bg-primary/10 rounded-lg">{icon}</div>
        <h4 className="font-semibold text-slate-800">{title}</h4>
      </div>
      {children}
    </div>
  );
}

function DetailRow({ label, value }) {
  const valueKey = typeof value === 'string' || typeof value === 'number' ? value : label;
  const valueAnimation = typeof value === 'string' || typeof value === 'number' ? 'animate-entrance-fade' : '';

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
      <span className="text-xs font-medium text-slate-500 uppercase tracking-wider w-full sm:w-40">{label}</span>
      <span key={valueKey} className={`text-sm text-slate-800 font-medium ${valueAnimation}`}>{value}</span>
    </div>
  );
}

function StatBadge({ icon: Icon, label, value, color }) {
  const colorClasses = {
    blue: 'bg-blue-50 text-blue-700 border-blue-200',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    slate: 'bg-slate-50 text-slate-700 border-slate-200',
  };
  return (
    <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold ${colorClasses[color]} badge-pop`}>
      <Icon size={14} aria-hidden="true" />
      <div>
        <span className="block font-bold text-sm">{value}</span>
        <span className="text-[10px] uppercase tracking-wider opacity-75">{label}</span>
      </div>
    </div>
  );
}

function SkillAreaCard({ area, stat, reduceMotion, skillsTabLoaded, delayIndex, studentId, navigate, profileParent }) {
  const { subSkills, assessedCount, totalSubSkills, strongCount } = stat;
  const areaColor = area.color || '#74A9D8';
  const areaLightColor = area.bgColor || 'bg-blue-50';
  const progress = totalSubSkills > 0 ? Math.round((assessedCount / totalSubSkills) * 100) : 0;

  const handleAreaClick = () => {
    if (studentId) {
      navigate(`/skills/${area._id}?studentId=${studentId}`, {
        state: profileParent ? { profileParent } : undefined,
      });
    }
  };

  const handleSubSkillClick = (subSkillId) => {
    if (studentId) {
      navigate(`/skills/${area._id}/${subSkillId}?studentId=${studentId}`, {
        state: profileParent ? { profileParent } : undefined,
      });
    }
  };

  return (
    <article
      ref={(el) => { if (el) el.setAttribute('data-area-id', area._id); }}
      className={`
        group bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden w-full h-[520px] flex flex-col
        card-hover
        ${reduceMotion ? '' : 'scroll-reveal'}
        ${skillsTabLoaded ? '' : 'opacity-0'}
        animate-stagger
        cursor-pointer
      `}
      style={{
        opacity: skillsTabLoaded ? 1 : 0,
        animationDelay: `${delayIndex * 60}ms`,
      }}
      role="listitem"
      onClick={handleAreaClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleAreaClick(); } }}
      tabIndex={0}
      aria-label={`View ${area.name} sub-skills`}
    >
      {/* Colored left border */}
      <div className="absolute left-0 top-0 bottom-0 w-1.5" style={{ backgroundColor: areaColor }} />

      {/* Header */}
      <div className="p-2 relative flex-none">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className={`p-1 rounded-xl ${areaLightColor} flex-shrink-0`} style={{ backgroundColor: areaLightColor.replace('bg-', '').replace('-50', '-100') }}>
              {area.emoji ? (
                <span className="text-lg" role="img" aria-hidden="true">{area.emoji}</span>
              ) : (
                <Award size={22} className="text-blue-600" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-xs font-mono font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded badge-pop">
                  Category #{area.order}
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 badge-pop">
                  {totalSubSkills} Sub-Skills
                </span>
              </div>
              <h4 className="font-bold text-slate-900 group-hover:text-primary transition-colors">
                {area.name}
              </h4>
              <p className="mt-0 text-xs text-slate-500 max-w-xs leading-tight">
                {area.description}
              </p>
            </div>
          </div>

          {/* Progress indicator */}
          <div className="flex sm:flex-col items-center sm:items-end gap-1 text-xs text-slate-500 bg-slate-50 p-1.5 rounded-xl border border-slate-200 hover-lift">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-slate-700">{progress}%</span>
              <span className="text-slate-400">assessed</span>
            </div>
            <div className="w-32 h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full animate-progress"
                style={{
                  '--progress-width': `${progress}%`,
                  width: skillsTabLoaded ? `${progress}%` : '0%',
                }}
                role="progressbar"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${area.name} assessment progress`}
              ></div>
            </div>
          </div>
        </div>

        {/* View Sub-Skills action */}
        <div className="mt-1 pt-1 border-t border-slate-100 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-primary bg-primary/5 rounded-lg hover:bg-primary/10 transition-colors badge-pop">
            <ArrowRight size={12} />
            View Sub-Skills
          </span>
          {assessedCount > 0 && (
            <div className="flex items-center gap-2">
              {strongCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-emerald-50 text-emerald-700 rounded-full border border-emerald-200 badge-pop">
                  <Star size={12} className="text-amber-500" aria-hidden="true" />
                  <span>{strongCount} Strong</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-blue-50 text-blue-700 rounded-full border border-blue-200 badge-pop">
                <CheckCircle2 size={12} aria-hidden="true" />
                <span>{assessedCount} Assessed</span>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Sub-Skills Grid */}
      <div className="px-2 pt-0 pb-2 border-t border-slate-100 bg-slate-50/30 flex-1 min-h-0 overflow-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1 h-full overflow-y-auto pr-1" role="list" aria-label={`${area.name} sub-skills`}>
          {subSkills.map(({ subSkill, assessment, isStrong, level, levelLabel, levelColor }, subIdx) => (
            <div
              key={subSkill._id}
              className={`
                group p-1.5 rounded-xl border transition-all hover:shadow-sm cursor-pointer
                subskill-row
                ${isStrong ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200 hover:border-primary'}
                ${reduceMotion ? '' : 'scroll-reveal'}
              `}
              onClick={(e) => { e.stopPropagation(); handleSubSkillClick(subSkill._id); }}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); handleSubSkillClick(subSkill._id); } }}
              tabIndex={0}
              role="button"
              aria-label={`View ${subSkill.name} assessment details`}
              style={{ animationDelay: `${(subIdx + 1) * 30}ms` }}
            >
              <div className="flex items-start justify-between gap-2 mb-0.5">
                <h5 className={`font-semibold text-slate-800 ${isStrong ? 'text-emerald-700' : ''} flex-1`}>
                  {subSkill.name}
                  {isStrong && (
                    <span className="ml-2 px-1.5 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-700 rounded-full badge-pop">
                      Strong
                    </span>
                  )}
                </h5>
                {assessment && (
                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${levelColor} level-badge ${isStrong ? 'highlight' : ''}`}>
                    <span>L{level}</span>
                    {isStrong && <Star size={12} className="text-amber-500" aria-hidden="true" />}
                    <span>{levelLabel}</span>
                  </span>
                )}
              </div>
              {assessment ? (
                <>
                  <p className="text-xs text-slate-500 mb-0.5">{levelLabel}</p>
                  <p className="text-xs text-slate-400 mb-1">
                    {assessment.term?.name || NA} · {assessment.academicYear?.label || NA}
                  </p>
                  {assessment.remarks && (
                    <p className="text-xs text-slate-600 italic bg-slate-50 p-1 rounded-lg border border-slate-100">
                      "{assessment.remarks}"
                    </p>
                  )}
                </>
              ) : (
                <p className="text-xs text-slate-400 italic">Not yet assessed</p>
              )}
              <div className="mt-1 pt-1 border-t border-slate-200/50 flex items-center justify-between">
                <MousePointer className="w-4 h-4 text-slate-300 group-hover:text-primary transition-colors" aria-hidden="true" />
                <span className="text-xs text-slate-400 group-hover:text-primary transition-colors">Click for details</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}