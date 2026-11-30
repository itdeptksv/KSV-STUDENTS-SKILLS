import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import PublicLayout from '../../components/layouts/PublicLayout';
import { PageLoader } from '../../components/common/Spinner';
import SkillIcon from '../../components/common/SkillIcon';
import Breadcrumbs from '../../components/common/Breadcrumbs';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import BackButton from '../../components/common/BackButton';
import { SKILL_AREAS_CONFIG } from '../../config/skillsTaxonomy';
import {
  classes as classesApi,
  skills as skillsApi,
  assessments as assessmentsApi,
} from '../../services';
import { useAuth } from '../../context/AuthContext';
import { formatDate, LEVEL_LABELS } from '../../utils/helpers';
import {
  BookOpen,
  LayoutDashboard,
  ShieldCheck,
  Eye,
  FileText,
  ChevronDown,
  CheckCircle2,
  AlertCircle,
  Star,
  BarChart2,
  Layers,
  Download,
  ArrowRight,
} from 'lucide-react';

const NAVY = 'var(--color-primary)';
const NAVY_LIGHT = 'var(--color-primary-light)';

// Utility function for staggered animation delays
const getDelayClass = (index, maxDelay = 20) => {
  const delay = Math.min(index, maxDelay);
  return `delay-${delay}`;
};

export default function SkillsPage() {
  const { user: authUser } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Get studentId from query params (when accessed from student profile)
  const studentId = searchParams.get('studentId');

  const activeUser = authUser;

  // Data states
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);

  // Assessment records state
  const [assessmentsList, setAssessmentsList] = useState([]);
  const [availableClasses, setAvailableClasses] = useState([]);
  const [availableSkillAreas, setAvailableSkillAreas] = useState([]);

  // UI states
  const [activeFilter, setActiveFilter] = useState('all'); // all, assessed, strong, not-assessed
  const [expandedArea, setExpandedArea] = useState(null);
  const [viewRecord, setViewRecord] = useState(null);
  const [recordCategory, setRecordCategory] = useState('classroom');

  // Animation states
  const [pageLoaded, setPageLoaded] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [countersAnimated, setCountersAnimated] = useState(false);
  const areaCardRefs = useRef([]);

  // Navigation handlers
  const navigateToSkillArea = useCallback((areaId) => {
    if (studentId) {
      navigate(`/skills/${areaId}?studentId=${studentId}`);
    } else {
      navigate(`/skills/${areaId}`);
    }
  }, [navigate, studentId]);

  const navigateToSubSkill = useCallback((areaId, subSkillId) => {
    if (studentId) {
      navigate(`/skills/${areaId}/${subSkillId}?studentId=${studentId}`);
    } else {
      navigate(`/skills/${areaId}/${subSkillId}`);
    }
  }, [navigate, studentId]);

  // Load data
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      // Build assessment query - filter by studentId if provided
      const assessmentParams = { limit: 200 };
      if (studentId) {
        assessmentParams.student = studentId;
        assessmentParams.status = 'approved';
      }
      
      const [areasRes, subSkillsRes, clsRes, asRes] = await Promise.all([
        skillsApi.listAreas(),
        skillsApi.listSubSkills(),
        activeUser ? classesApi.list() : Promise.resolve({ data: { data: [] } }),
        activeUser ? assessmentsApi.list(assessmentParams) : Promise.resolve({ data: { data: [] } }),
      ]);

      const data = areasRes.data?.data || [];
      const subSkillsByArea = new Map();
      (subSkillsRes.data?.data || []).forEach((subSkill) => {
        const skillAreaId = subSkill.skillArea?._id || subSkill.skillArea;
        if (!skillAreaId) return;
        const list = subSkillsByArea.get(skillAreaId) || [];
        list.push(subSkill);
        subSkillsByArea.set(skillAreaId, list);
      });
      const merged = data.map((area, idx) => {
        const config = SKILL_AREAS_CONFIG.find((c) => c._id === area._id || c.name === area.name) || SKILL_AREAS_CONFIG[idx] || {};
        const savedSubSkills = subSkillsByArea.get(area._id);
        return {
          ...config,
          ...area,
          subSkills: savedSubSkills ?? config.subSkills ?? [],
          subSkillsCount: savedSubSkills?.length ?? config.subSkills?.length ?? area.subSkillsCount ?? 0,
        };
      });

      setAreas(merged);
      setAvailableSkillAreas(merged);
      setAvailableClasses(clsRes.data?.data || []);
      setAssessmentsList(asRes.data?.data || []);
    } catch {
      setAreas(SKILL_AREAS_CONFIG.map((a) => ({ ...a, subSkillsCount: a.subSkills.length })));
    } finally {
      setLoading(false);
    }
  }, [activeUser?._id, activeUser?.role, studentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
    if (!loading) {
      const timer = setTimeout(() => setPageLoaded(true), 50);
      return () => clearTimeout(timer);
    }
  }, [loading]);

  // Trigger counter animation after page load
  useEffect(() => {
    if (pageLoaded && !countersAnimated) {
      const timer = setTimeout(() => setCountersAnimated(true), 200);
      return () => clearTimeout(timer);
    }
  }, [pageLoaded, countersAnimated]);

  // Scroll reveal IntersectionObserver
  useEffect(() => {
    if (reduceMotion) return;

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

    areaCardRefs.current.forEach((ref) => {
      if (ref) observer.observe(ref);
    });

    return () => observer.disconnect();
  }, [areas.length, reduceMotion]);

  // Role Access Label Description & Permissions
  const roleAccessInfo = useMemo(() => {
    if (activeUser?.role === 'admin') {
      return {
        role: 'admin',
        title: 'School-Wide Student Skill Records',
        badge: 'Admin View',
        roleLabel: 'School Administrator',
        color: 'bg-blue-100 text-blue-800 border-blue-200',
        dashboardLabel: 'Admin Dashboard',
        text: 'All School Records — Full school-wide access across all classes, sections, skills, and teachers.',
        assignmentSummary: 'School-Wide Full Access',
      };
    }
    if (activeUser?.role === 'class_teacher') {
      const classNames = availableClasses.map((c) => c.name).join(', ') || 'Class 5';
      return {
        role: 'class_teacher',
        title: 'Assigned Class Student Skill Records',
        badge: 'Class Teacher View',
        roleLabel: 'Class Teacher',
        color: 'bg-teal-100 text-teal-800 border-teal-200',
        dashboardLabel: 'Class Teacher Dashboard',
        text: `Assigned Classes Only — Displaying only records for assigned classes and sections: ${classNames}.`,
        assignmentSummary: `Assigned Classes: ${classNames}`,
      };
    }
    if (activeUser?.role === 'skill_teacher') {
      const areaNames = availableSkillAreas.map((a) => a.name).join(', ') || 'Physical Education & Sports';
      return {
        role: 'skill_teacher',
        title: 'Assigned Skill Areas & Student Records',
        badge: 'Skills Teacher View',
        roleLabel: 'Skills Teacher',
        color: 'bg-purple-100 text-purple-800 border-purple-200',
        dashboardLabel: 'Skills Teacher Dashboard',
        text: `Assigned Skill Areas Only — Displaying only records for assigned skill areas and sub-skills: ${areaNames}.`,
        assignmentSummary: `Assigned Skills: ${areaNames}`,
      };
    }
    return null;
  }, [activeUser, availableClasses, availableSkillAreas]);

  // Compute assessment stats per skill area
  const areaStats = useMemo(() => {
    return areas.map((area) => {
      const subSkills = area.subSkills || [];
      const totalSubSkills = subSkills.length;
      
      // Find assessments for this skill area
      const areaAssessments = assessmentsList.filter((a) => 
        (a.skillArea?._id || a.skillArea) === area._id
      );

      // Get unique assessed sub-skills
      const assessedSubSkillIds = new Set(
        areaAssessments.map((a) => a.subSkill?._id || a.subSkill).filter(Boolean)
      );
      
      const assessedCount = assessedSubSkillIds.size;
      const notAssessedCount = totalSubSkills - assessedCount;
      
      // Strong skills (Level 3+)
      const strongAssessments = areaAssessments.filter((a) => (a.level || 0) >= 3);
      const strongSubSkillIds = new Set(
        strongAssessments.map((a) => a.subSkill?._id || a.subSkill).filter(Boolean)
      );
      const strongCount = strongSubSkillIds.size;

      // Progress percentage
      const progress = totalSubSkills > 0 ? Math.round((assessedCount / totalSubSkills) * 100) : 0;

      // Get latest assessment per sub-skill for detail view
      const latestAssessments = {};
      areaAssessments.forEach((a) => {
        const subId = a.subSkill?._id || a.subSkill;
        if (subId && (!latestAssessments[subId] || new Date(a.assessmentDate) > new Date(latestAssessments[subId].assessmentDate))) {
          latestAssessments[subId] = a;
        }
      });

      return {
        areaId: area._id,
        totalSubSkills,
        assessedCount,
        notAssessedCount,
        strongCount,
        progress,
        latestAssessments,
        subSkills,
      };
    });
  }, [areas, assessmentsList]);

  // Overall stats for overview
  const overallStats = useMemo(() => {
    const totalAreas = areas.length;
    const totalSubSkills = areaStats.reduce((sum, s) => sum + s.totalSubSkills, 0);
    const totalAssessed = areaStats.reduce((sum, s) => sum + s.assessedCount, 0);
    const totalStrong = areaStats.reduce((sum, s) => sum + s.strongCount, 0);
    const totalNotAssessed = areaStats.reduce((sum, s) => sum + s.notAssessedCount, 0);
    const overallProgress = totalSubSkills > 0 ? Math.round((totalAssessed / totalSubSkills) * 100) : 0;

    return {
      totalAreas,
      totalSubSkills,
      totalAssessed,
      totalStrong,
      totalNotAssessed,
      overallProgress,
    };
  }, [areaStats]);

  // Filter counts
  const filterCounts = useMemo(() => {
    let allCount = 0;
    let assessedCount = 0;
    let strongCount = 0;
    let notAssessedCount = 0;

    areaStats.forEach((stat) => {
      stat.subSkills.forEach((sub) => {
        allCount++;
        const assessment = stat.latestAssessments[sub._id];
        if (assessment) {
          assessedCount++;
          if ((assessment.level || 0) >= 3) strongCount++;
        } else {
          notAssessedCount++;
        }
      });
    });

    return { all: allCount, assessed: assessedCount, strong: strongCount, notAssessed: notAssessedCount };
  }, [areaStats]);

  // Filtered areas based on active filter
  const filteredAreas = useMemo(() => {
    if (activeFilter === 'all') return areaStats;
    
    return areaStats.filter((stat) => {
      if (activeFilter === 'assessed') return stat.assessedCount > 0;
      if (activeFilter === 'strong') return stat.strongCount > 0;
      if (activeFilter === 'not-assessed') return stat.notAssessedCount > 0;
      return true;
    });
  }, [areaStats, activeFilter]);

  const toggleArea = (areaId) => {
    setExpandedArea((prev) => (prev === areaId ? null : areaId));
  };

  const openView = (record, category) => {
    setViewRecord(record);
    setRecordCategory(category);
  };

  if (loading) {
    return (
      <PublicLayout>
        <div className="py-20">
          <PageLoader />
        </div>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="bg-slate-50 min-h-screen py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <BackButton
            fallbackTo={studentId ? `/profile/student/${studentId}?tab=skills` : '/home'}
          />
          <Breadcrumbs items={[{ label: 'Skill Areas' }]} />

          {/* Role-Based Authenticated Header Banner */}
          {activeUser && roleAccessInfo ? (
            <div
              className={`bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5 ${pageLoaded ? 'animate-entrance' : ''} ${getDelayClass(0)}`}
              style={{ opacity: pageLoaded ? 1 : 0 }}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${roleAccessInfo.color} badge-pop`}>
                      {roleAccessInfo.badge}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">Role-Based Skill Display</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-primary tracking-tight">
                    {roleAccessInfo.title}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-600">
                    {roleAccessInfo.text}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 shrink-0">
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors btn-press"
                    title={`Open ${roleAccessInfo.dashboardLabel}`}
                  >
                    <LayoutDashboard size={16} />
                    <span>Dashboard</span>
                  </Link>

                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 max-w-sm hover-lift">
                    <div className="flex items-start gap-2">
                      <ShieldCheck size={16} className="text-emerald-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-slate-800">
                          Scope: <span className="font-medium text-slate-600">{roleAccessInfo.assignmentSummary}</span>
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Display view. Use your Dashboard to upload, add, edit, and manage records.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Public Header Banner for Guests */
            <div
              className={`mb-6 text-center sm:text-left sm:flex sm:items-center sm:justify-between border-b border-slate-200 pb-8 ${pageLoaded ? 'animate-entrance-slide' : ''} ${getDelayClass(0)}`}
              style={{ opacity: pageLoaded ? 1 : 0 }}
            >
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 mb-3 badge-pop">
                  <BookOpen size={14} />
                  <span>Holistic Student Development Curriculum</span>
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold text-primary tracking-tight">
                  Skill Areas & Domains
                </h1>
                <p className="mt-2 text-base sm:text-lg text-slate-600 max-w-3xl">
                  Explore the 12 core skill development areas designed to foster academic excellence, life readiness, creative flair, and physical wellness.
                </p>
              </div>
              <div className="mt-4 sm:mt-0 flex items-center justify-center sm:justify-end">
                <span className="text-sm font-medium text-slate-500 bg-white px-4 py-2 rounded-xl border border-slate-200 shadow-sm hover-lift">
                  <strong className="text-blue-600 font-bold">12</strong> Core Domains · <strong className="text-blue-600 font-bold">53</strong> Sub-Skills
                </span>
              </div>
            </div>
          )}

          {/* Student Context Header (when viewing specific student) */}
          {studentId && !activeUser && (
            <div
              className={`mb-6 p-4 bg-white rounded-2xl border border-blue-200 shadow-sm ${pageLoaded ? 'animate-entrance' : ''} ${getDelayClass(0)}`}
              style={{ opacity: pageLoaded ? 1 : 0 }}
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-50 rounded-lg">
                  <BookOpen size={20} className="text-blue-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-800">Student Skill Profile View</p>
                  <p className="text-xs text-slate-500">Viewing assessment data for a specific student. Click any skill area or sub-skill to see detailed assessment information.</p>
                </div>
              </div>
            </div>
          )}

          {/* Page Heading & Introduction */}
          <div
            className={`${pageLoaded ? 'animate-entrance-slide' : ''} ${getDelayClass(1)}`}
            style={{ opacity: pageLoaded ? 1 : 0 }}
          >
            <div className="text-center sm:text-left max-w-4xl mx-auto sm:mx-0">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Student Skill Development Overview
              </h2>
              <p className="mt-3 text-base sm:text-lg text-slate-600 leading-relaxed">
                This page presents a comprehensive view of the student's development across academic, personal, creative, and practical skill domains.
                Each skill area contains multiple sub-skills that are assessed throughout the academic year. Use the filters below to focus on specific assessment states.
              </p>
            </div>
          </div>

          {/* Overview Stats Cards */}
          <div
            className={`${pageLoaded ? 'animate-entrance-fade' : ''} ${getDelayClass(2)} grid grid-cols-2 sm:grid-cols-4 gap-4`}
            style={{ opacity: pageLoaded ? 1 : 0 }}
            role="region"
            aria-label="Skill assessment overview"
          >
            <StatCardAnimated
              title="Skill Areas"
              value={overallStats.totalAreas}
              icon={Layers}
              color="blue"
              animated={countersAnimated}
              delay={0}
            />
            <StatCardAnimated
              title="Sub-Skills Assessed"
              value={overallStats.totalAssessed}
              icon={CheckCircle2}
              color="emerald"
              animated={countersAnimated}
              delay={1}
              total={overallStats.totalSubSkills}
            />
            <StatCardAnimated
              title="Strong (Level 3+)"
              value={overallStats.totalStrong}
              icon={Star}
              color="amber"
              animated={countersAnimated}
              delay={2}
            />
            <StatCardAnimated
              title="Not Yet Assessed"
              value={overallStats.totalNotAssessed}
              icon={AlertCircle}
              color="slate"
              animated={countersAnimated}
              delay={3}
            />
          </div>

          {/* Legend & Progress Bar */}
          <div
            className={`${pageLoaded ? 'animate-entrance-slide' : ''} ${getDelayClass(3)} bg-white rounded-2xl border border-slate-200 p-5 shadow-sm`}
            style={{ opacity: pageLoaded ? 1 : 0 }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4">
                <span className="text-sm font-semibold text-slate-700">Legend:</span>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-green-500" aria-hidden="true"></span>
                  <span className="text-sm text-slate-600">Strong (Level 3+)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-slate-300 border border-slate-400" aria-hidden="true"></span>
                  <span className="text-sm text-slate-600">Not Assessed / Lower</span>
                </div>
              </div>
              <div className="flex items-center gap-3 min-w-[280px]">
                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-600 to-blue-400 rounded-full animate-progress"
                    style={{
                      '--progress-width': `${overallStats.overallProgress}%`,
                      width: countersAnimated ? `${overallStats.overallProgress}%` : '0%',
                    }}
                    role="progressbar"
                    aria-valuenow={overallStats.overallProgress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Overall assessment progress"
                  ></div>
                </div>
                <span className="text-sm font-semibold text-slate-700 w-14 text-right">
                  {overallStats.overallProgress}%
                </span>
              </div>
            </div>
          </div>

          {/* Filter Tabs */}
          <div
            className={`${pageLoaded ? 'animate-entrance-slide' : ''} ${getDelayClass(4)}`}
            style={{ opacity: pageLoaded ? 1 : 0 }}
            role="tablist"
            aria-label="Filter skill areas by assessment status"
          >
            <div className="bg-white rounded-2xl border border-slate-200 p-2 shadow-sm flex flex-wrap gap-2">
              {[
                { id: 'all', label: 'All', icon: Layers, count: filterCounts.all },
                { id: 'assessed', label: 'Assessed', icon: CheckCircle2, count: filterCounts.assessed },
                { id: 'strong', label: 'Strong (Level 3+)', icon: Star, count: filterCounts.strong },
                { id: 'not-assessed', label: 'Not Assessed', icon: AlertCircle, count: filterCounts.notAssessed },
              ].map((filter, idx) => (
                <button
                  key={filter.id}
                  onClick={() => setActiveFilter(filter.id)}
                  role="tab"
                  aria-selected={activeFilter === filter.id}
                  aria-controls={`${filter.id}-panel`}
                  className={`
                    flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all
                    btn-press tab-active ${activeFilter === filter.id ? 'active-tab' : ''}
                    ${activeFilter === filter.id
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100'
                    }
                    animate-filter-tab
                    ${getDelayClass(idx + 5)}
                  `}
                  style={{ opacity: pageLoaded ? 1 : 0, animationDelay: `${(idx + 5) * 60}ms` }}
                >
                  <filter.icon size={16} />
                  <span>{filter.label}</span>
                  <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${
                    activeFilter === filter.id
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}>
                    {filter.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Skill Areas Grid */}
          <div
            className={`${pageLoaded ? 'animate-entrance-fade' : ''} ${getDelayClass(5)}`}
            style={{ opacity: pageLoaded ? 1 : 0 }}
          >
            {filteredAreas.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
                <AlertCircle className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-slate-700 mb-2">No skill areas match your filter</h3>
                <p className="text-slate-500">Try selecting a different filter to see more results.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6" role="list" aria-label="Skill areas">
                {filteredAreas.map((stat, index) => {
                  const area = areas.find((a) => a._id === stat.areaId) || {};
                  const isExpanded = expandedArea === stat.areaId;
                  
                  return (
                    <SkillAreaCard
                      key={stat.areaId}
                      ref={(el) => { areaCardRefs.current[index] = el; }}
                      area={area}
                      stat={stat}
                      isExpanded={isExpanded}
                      onToggle={() => toggleArea(stat.areaId)}
                      onViewSubSkill={(subSkill, assessment) => openView({ ...assessment, subSkill, skillArea: area }, 'assessment')}
                      onNavigateToArea={navigateToSkillArea}
                      onNavigateToSubSkill={navigateToSubSkill}
                      studentId={studentId}
                      reduceMotion={reduceMotion}
                      pageLoaded={pageLoaded}
                      delayIndex={index + 6}
                      navyColor={NAVY}
                      navyLightColor={NAVY_LIGHT}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* Read-Only Details Modal */}
          <Modal
            open={!!viewRecord}
            onClose={() => setViewRecord(null)}
            title={
              recordCategory === 'classroom'
                ? 'Classroom Performance Details'
                : recordCategory === 'assessment'
                ? 'Skill Assessment Details'
                : 'Competition Record Details'
            }
            className="modal-enter"
            overlayClassName="modal-overlay-enter"
          >
            {viewRecord && (
              <div className="space-y-4 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2 card-hover">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-slate-400 font-medium text-[11px]">STUDENT INFORMATION</p>
                      <p className="text-sm font-bold text-slate-900">{viewRecord.student?.name || viewRecord.subSkill?.name}</p>
                    </div>
                    <Badge variant="blue" className="badge-pop">
                      Adm: {viewRecord.student?.admissionNumber || viewRecord.subSkill?._id || '—'}
                    </Badge>
                  </div>
                  <p className="text-slate-600">
                    Class: <span className="font-semibold">{viewRecord.class?.name || viewRecord.student?.class?.name || '—'}</span>
                    {viewRecord.student?.section && ` | Section ${viewRecord.student.section}`}
                  </p>
                </div>

                {recordCategory === 'assessment' && (
                  <div className="space-y-3 animate-entrance-fade">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-slate-400 font-medium">Skill Area:</span>
                        <p className="font-bold text-slate-800">{viewRecord.skillArea?.name || '—'}</p>
                      </div>
                      <div>
                        <span className="text-slate-400 font-medium">Sub-Skill:</span>
                        <p className="font-bold text-slate-800">{viewRecord.subSkill?.name || '—'}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <span className="text-slate-400 font-medium">Rubric Level:</span>
                        <p className="font-bold text-purple-700">Level {viewRecord.level} ({LEVEL_LABELS[viewRecord.level]})</p>
                      </div>
                      <div>
                        <span className="text-slate-400 font-medium">Status:</span>
                        <p className="font-bold text-slate-800">{viewRecord.status}</p>
                      </div>
                      <div>
                        <span className="text-slate-400 font-medium">Date:</span>
                        <p className="font-semibold text-slate-700">{formatDate(viewRecord.assessmentDate)}</p>
                      </div>
                    </div>

                    {viewRecord.academicYear && (
                      <div>
                        <span className="text-slate-400 font-medium">Academic Year:</span>
                        <p className="font-semibold text-slate-700">{viewRecord.academicYear}</p>
                      </div>
                    )}
                    {viewRecord.term && (
                      <div>
                        <span className="text-slate-400 font-medium">Term:</span>
                        <p className="font-semibold text-slate-700">{viewRecord.term}</p>
                      </div>
                    )}

                    {viewRecord.remarks && (
                      <div>
                        <span className="text-slate-400 font-medium">Teacher Comments:</span>
                        <p className="text-slate-800 bg-slate-50 p-3 rounded-lg border border-slate-200 mt-1 whitespace-pre-wrap">
                          {viewRecord.remarks}
                        </p>
                      </div>
                    )}

                    {viewRecord.evidence?.length > 0 && (
                      <div>
                        <span className="text-slate-400 font-medium">Evidence & Attachments:</span>
                        <div className="mt-1 space-y-2">
                          {viewRecord.evidence.map((att, idx) => (
                            <div key={idx} className="p-2 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between gap-2 card-hover">
                              <div className="flex items-center gap-2 truncate">
                                <FileText size={15} className="text-teal-600 flex-shrink-0" />
                                <span className="font-medium text-slate-700 truncate">{att.name}</span>
                              </div>
                              {att.dataUrl && (
                                <a
                                  href={att.dataUrl}
                                  download={att.name}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-2 py-1 bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-100 flex items-center gap-1 font-medium text-[11px] btn-press"
                                >
                                  <Download size={12} />
                                  Download
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {recordCategory === 'classroom' && (
                  <div className="space-y-3 animate-entrance-fade">
                    <div>
                      <span className="text-slate-400 font-medium">Activity Title:</span>
                      <p className="text-sm font-bold text-slate-800">{viewRecord.title || viewRecord.activityTitle}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-slate-400 font-medium">Sub-Skill:</span>
                        <p className="font-semibold text-slate-700">{viewRecord.subSkill?.name}</p>
                      </div>
                      <div>
                        <span className="text-slate-400 font-medium">Level Assessed:</span>
                        <p className="font-semibold text-blue-700">{viewRecord.level || viewRecord.performanceLevel}</p>
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-400 font-medium">Date of Activity:</span>
                      <p className="font-semibold text-slate-700">{formatDate(viewRecord.activityDate || viewRecord.performanceDate)}</p>
                    </div>
                    {(viewRecord.observationNotes || viewRecord.teacherObservation) && (
                      <div>
                        <span className="text-slate-400 font-medium">Teacher Observation Notes:</span>
                        <p className="text-slate-800 bg-slate-50 p-2.5 rounded-lg border border-slate-200 mt-1 whitespace-pre-wrap">
                          {viewRecord.observationNotes || viewRecord.teacherObservation}
                        </p>
                      </div>
                    )}
                    {(viewRecord.attachments?.length > 0 || viewRecord.supportingFiles?.length > 0) && (
                      <div>
                        <span className="text-slate-400 font-medium">Evidence & Attachments:</span>
                        <div className="mt-1 space-y-2">
                          {(viewRecord.attachments || viewRecord.supportingFiles).map((att, idx) => (
                            <div key={idx} className="p-2 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between gap-2 card-hover">
                              <div className="flex items-center gap-2 truncate">
                                <FileText size={15} className="text-teal-600 flex-shrink-0" />
                                <span className="font-medium text-slate-700 truncate">{att.name}</span>
                              </div>
                              {att.dataUrl && (
                                <a
                                  href={att.dataUrl}
                                  download={att.name}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-2 py-1 bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-100 flex items-center gap-1 font-medium text-[11px] btn-press"
                                >
                                  <Download size={12} />
                                  Download
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {recordCategory === 'competition' && (
                  <div className="space-y-3 animate-entrance-fade">
                    <div>
                      <span className="text-slate-400 font-medium">Competition Name:</span>
                      <p className="text-sm font-bold text-slate-800">{viewRecord.competitionName}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-slate-400 font-medium">Competition Type:</span>
                        <p className="font-semibold text-slate-700">{viewRecord.competitionType}</p>
                      </div>
                      <div>
                        <span className="text-slate-400 font-medium">Achievement:</span>
                        <p className="font-bold text-amber-700">{viewRecord.achievement}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-slate-400 font-medium">Skill Area:</span>
                        <p className="font-semibold text-slate-700">{viewRecord.skillArea?.name || '—'}</p>
                      </div>
                      <div>
                        <span className="text-slate-400 font-medium">Competition Date:</span>
                        <p className="font-semibold text-slate-700">{formatDate(viewRecord.competitionDate)}</p>
                      </div>
                    </div>
                    {viewRecord.remarks && (
                      <div>
                        <span className="text-slate-400 font-medium">Remarks:</span>
                        <p className="text-slate-800 bg-slate-50 p-2.5 rounded-lg border border-slate-200 mt-1">
                          {viewRecord.remarks}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 flex justify-end">
                  <Button variant="secondary" onClick={() => setViewRecord(null)} className="btn-press">
                    Close
                  </Button>
                </div>
              </div>
            )}
          </Modal>
        </div>
      </div>
    </PublicLayout>
  );
}
 
// Sub-component for animated stat cards
function StatCardAnimated({ title, value, icon: Icon, color, animated, delay, total }) {
  const colors = {
    primary: 'bg-primary/10 text-primary',
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    yellow: 'bg-yellow-50 text-yellow-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600',
    teal: 'bg-teal-50 text-teal-600',
    purple: 'bg-purple-50 text-purple-600',
    slate: 'bg-slate-50 text-slate-600',
  };
 
  const displayValue = animated ? value : 0;
 
  return (
    <div className={`bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex items-center gap-4 hover-lift animate-counter ${getDelayClass(delay)}`} style={{ opacity: animated ? 1 : 0, animationDelay: `${delay * 60}ms` }}>
      {Icon && (
        <div className={`p-3 rounded-xl ${colors[color]} badge-pop`}>
          <Icon size={22} />
        </div>
      )}
      <div>
        <p className="text-sm text-slate-500">{title}</p>
        <p className="text-2xl font-bold text-slate-800 tabular-nums">
          {displayValue}
          {total && <span className="text-base font-normal text-slate-400 ml-1">/{total}</span>}
        </p>
      </div>
    </div>
  );
}
 
function SkillAreaCard({ area, stat, isExpanded, onToggle, onViewSubSkill, onNavigateToArea, onNavigateToSubSkill, studentId, reduceMotion, pageLoaded, delayIndex, navyColor, navyLightColor }) {
  const { subSkills, assessedCount, notAssessedCount, strongCount, progress, latestAssessments } = stat;
  const areaColor = navyLightColor;
  const canNavigate = !!onNavigateToArea && !!studentId;

  const getLevelBadge = (level) => {
    if (!level) return null;
    const labels = { 1: 'Beginner', 2: 'Developing', 3: 'Proficient', 4: 'Advanced' };
    const colorClasses = { 1: 'bg-red-100 text-red-700 border-red-200', 2: 'bg-yellow-100 text-yellow-700 border-yellow-200', 3: 'bg-blue-100 text-blue-700 border-blue-200', 4: 'bg-green-100 text-green-700 border-green-200' };
    const isStrong = level >= 3;
    return (
      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${colorClasses[level]} ${isStrong ? 'level-badge highlight' : 'level-badge'}`}>
        <span>L{level}</span>
        {isStrong && <Star className="w-3 h-3 text-amber-500" aria-hidden="true" />}
        <span>{labels[level]}</span>
      </span>
    );
  };

  const getNotAssessedBadge = () => (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
      <AlertCircle className="w-3 h-3" aria-hidden="true" />
      <span>Not yet assessed</span>
    </span>
  );

  const handleAreaClick = () => {
    if (canNavigate) {
      onNavigateToArea(area._id);
    }
  };

  const handleSubSkillClick = (subSkillId) => {
    if (onNavigateToSubSkill) {
      onNavigateToSubSkill(area._id, subSkillId);
    }
  };

  const canNavigateToSubSkill = !!onNavigateToSubSkill;

  return (
    <article
      className={`
        group bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden
        card-hover
        ${reduceMotion ? '' : 'scroll-reveal'}
        ${pageLoaded ? '' : 'opacity-0'}
        animate-stagger
        ${canNavigate ? 'cursor-pointer' : ''}
      `}
      style={{
        opacity: pageLoaded ? 1 : 0,
        animationDelay: `${delayIndex * 60}ms`,
      }}
      role="listitem"
      onClick={handleAreaClick}
      onKeyDown={(e) => { if (canNavigate && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); handleAreaClick(); } }}
      tabIndex={canNavigate ? 0 : undefined}
      aria-label={canNavigate ? `View ${area.name} sub-skills` : undefined}
    >
      {/* Top accent bar */}
      <div
        className="absolute top-0 left-0 right-0 h-1.5 transition-all duration-300 group-hover:h-2"
        style={{ backgroundColor: areaColor }}
      />

      {/* Main card content */}
      <div className="p-6">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center text-white shadow-sm transition-transform duration-300 group-hover:scale-110 badge-pop"
              style={{ backgroundColor: areaColor }}
            >
              <SkillIcon iconName={area.icon} emoji={area.emoji} size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900 group-hover:text-blue-600 transition-colors">{area.name}</h3>
              <p className="text-xs text-slate-400 font-mono mt-0.5">Area #{area.order}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {canNavigate && (
              <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors">
                <ArrowRight size={12} />
                View Sub-Skills
              </span>
            )}
            <button
              onClick={(e) => { e.stopPropagation(); onToggle(); }}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors btn-press"
              aria-expanded={isExpanded}
              aria-label={isExpanded ? `Collapse ${area.name}` : `Expand ${area.name}`}
            >
              <ChevronDown className={`w-5 h-5 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>

        {/* Description */}
        <p className="text-sm text-slate-500 leading-relaxed mb-4 line-clamp-2">{area.description}</p>

        {/* Progress & Stats */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500">Assessment Progress</span>
            <span className="text-xs font-semibold text-slate-700">{progress}%</span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full animate-progress"
              style={{
                background: `linear-gradient(90deg, ${areaColor}, ${navyColor})`,
                '--progress-width': `${progress}%`,
                width: pageLoaded ? `${progress}%` : '0%',
              }}
            ></div>
          </div>
          <div className="flex items-center gap-4 mt-3 text-xs">
            <span className="flex items-center gap-1.5 text-emerald-600">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span className="font-medium">{assessedCount}</span> assessed
            </span>
            <span className="flex items-center gap-1.5 text-amber-600">
              <Star className="w-3.5 h-3.5" />
              <span className="font-medium">{strongCount}</span> strong
            </span>
            <span className="flex items-center gap-1.5 text-slate-500">
              <AlertCircle className="w-3.5 h-3.5" />
              <span className="font-medium">{notAssessedCount}</span> not assessed
            </span>
          </div>
        </div>

        {/* Sub-skills list - always visible, expandable details */}
        <div className="border-t border-slate-100 pt-4">
          <ul className="space-y-2" role="list" aria-label={`${area.name} sub-skills`}>
            {subSkills.map((sub, subIdx) => {
              const assessment = latestAssessments[sub._id];
              const isAssessed = !!assessment;
              const isStrong = isAssessed && (assessment.level || 0) >= 3;

              return (
                <li
                  key={sub._id}
                  className={`
                    subskill-row p-3 rounded-xl bg-slate-50/50 border border-slate-100
                    flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3
                    ${isAssessed ? 'bg-emerald-50/30 border-emerald-100' : 'bg-slate-50/50'}
                    ${isStrong ? 'bg-amber-50/30 border-amber-100' : ''}
                    transition-all duration-300
                    ${canNavigateToSubSkill ? 'cursor-pointer hover:bg-slate-100' : ''}
                  `}
                  style={{
                    animationDelay: `${subIdx * 30}ms`,
                  }}
                  onClick={(e) => {
                    // Don't trigger navigation if clicking on the eye button or badge
                    if (!e.target.closest('button') && !e.target.closest('span[class*="bg-emerald"]') && !e.target.closest('span[class*="bg-amber"]') && !e.target.closest('span[class*="bg-slate-100"]')) {
                      handleSubSkillClick(sub._id);
                    }
                  }}
                  onKeyDown={(e) => { if (canNavigateToSubSkill && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); handleSubSkillClick(sub._id); } }}
                  tabIndex={canNavigateToSubSkill ? 0 : undefined}
                  aria-label={canNavigateToSubSkill ? `View records for ${sub.name}` : undefined}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="w-6 h-6 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-600 font-mono flex-shrink-0">
                      {sub.order}
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{sub.name}</p>
                      {assessment && assessment.remarks && (
                        <p className="text-xs text-slate-500 truncate mt-0.5 line-clamp-1" title={assessment.remarks}>
                          {assessment.remarks}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {isAssessed ? (
                      <>
                        {getLevelBadge(assessment.level)}
                        {!studentId && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onViewSubSkill(sub, assessment);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-primary hover:bg-slate-100 transition-colors btn-press"
                            aria-label={`View details for ${sub.name}`}
                            title="View assessment details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        )}
                      </>
                    ) : (
                      getNotAssessedBadge()
                    )}
                    {canNavigateToSubSkill && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSubSkillClick(sub._id);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
                        aria-label={`View records for ${sub.name}`}
                      >
                        <ArrowRight size={12} />
                        View Records
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Expandable assessment details */}
        {isExpanded && subSkills.some((sub) => latestAssessments[sub._id]) && (
          <div className="accordion-enter mt-4 pt-4 border-t border-slate-100 animate-entrance-fade">
            <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <BarChart2 className="w-4 h-4" />
              Assessment Details
            </h4>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {subSkills
                .filter((sub) => latestAssessments[sub._id])
                .map((sub, idx) => {
                  const assessment = latestAssessments[sub._id];
                  const isStrong = (assessment.level || 0) >= 3;

                  return (
                    <div
                      key={sub._id}
                      className={`
                        p-4 rounded-xl border transition-all duration-300
                        ${isStrong ? 'bg-amber-50 border-amber-200' : 'bg-blue-50 border-blue-200'}
                        level-badge ${isStrong ? 'highlight' : ''}
                        ${canNavigate ? 'cursor-pointer hover:shadow-md' : ''}
                      `}
                      style={{ animationDelay: `${idx * 40}ms` }}
                      onClick={(e) => {
                        if (canNavigate && !e.target.closest('a')) {
                          handleSubSkillClick(sub._id);
                        }
                      }}
                      onKeyDown={(e) => { if (canNavigate && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); handleSubSkillClick(sub._id); } }}
                      tabIndex={canNavigate ? 0 : undefined}
                      aria-label={canNavigate ? `View ${sub.name} assessment details` : undefined}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-2">
                        <div className="flex items-center gap-3">
                          <span className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-600 font-mono flex-shrink-0">
                            {sub.order}
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900">{sub.name}</p>
                            <p className="text-xs text-slate-500">
                              {assessment.academicYear ? `Year: ${assessment.academicYear.replace('year_', '').replace('_', '-')}` : ''}
                              {assessment.term && assessment.academicYear ? ' • ' : ''}
                              {assessment.term ? `Term: ${assessment.term.replace('term_', 'Term ')}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {getLevelBadge(assessment.level)}
                          {canNavigate && (
                            <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors">
                              <ArrowRight size={12} />
                              View Details
                            </span>
                          )}
                        </div>
                      </div>
                      
                      {assessment.remarks && (
                        <div className="bg-white/70 rounded-lg p-3 border border-slate-100">
                          <p className="text-sm text-slate-700 whitespace-pre-wrap">{assessment.remarks}</p>
                        </div>
                      )}

                      {assessment.evidence?.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {assessment.evidence.map((att, attIdx) => (
                            <a
                              key={attIdx}
                              href={att.dataUrl}
                              download={att.name}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors btn-press"
                            >
                              <FileText className="w-3.5 h-3.5 text-teal-600" />
                              <span className="truncate max-w-[150px]">{att.name}</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
