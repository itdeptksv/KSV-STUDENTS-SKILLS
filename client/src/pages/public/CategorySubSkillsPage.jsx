import { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { useParams, Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import PublicLayout from '../../components/layouts/PublicLayout';
import { PageLoader } from '../../components/common/Spinner';
import SkillIcon from '../../components/common/SkillIcon';
import Breadcrumbs from '../../components/common/Breadcrumbs';
import { findSkillArea, SKILL_AREAS_CONFIG } from '../../config/skillsTaxonomy';
import { classroomPerformances, competitionPerformances, assessments as assessmentsApi, skills as skillsApi } from '../../services';
import { useAuth } from '../../context/AuthContext';
import { ArrowLeft, ArrowRight, Award, ClipboardList, CheckCircle2, AlertCircle, Eye, Star, ShieldCheck, Users } from 'lucide-react';

export default function CategorySubSkillsPage() {
  const { areaId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  // Get studentId from query params (when accessed from student profile)
  const studentId = searchParams.get('studentId');

  const [area, setArea] = useState(null);
  const [counts, setCounts] = useState({});
  const [studentAssessments, setStudentAssessments] = useState({});
  const [loading, setLoading] = useState(true);

  // Animation states
  const [pageLoaded, setPageLoaded] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const cardRefs = useRef([]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setArea(null);

    const normalizeName = (name) => String(name || '')
      .replace(/\s+/g, ' ')
      .replace(/\s*\(\s*/g, ' (')
      .replace(/\s*\)/g, ')')
      .trim()
      .toLowerCase();

    const loadData = async () => {
      try {
        const [areasRes, subSkillsRes] = await Promise.all([
          skillsApi.listAreas(),
          skillsApi.listSubSkills({ skillArea: areaId }),
        ]);
        const areasList = areasRes.data?.data || [];
        const configuredArea = findSkillArea(areaId);
        const areaRecord = areasList.find((item) => item._id === areaId || item.slug === areaId)
          || areasList.find((item) => configuredArea && normalizeName(item.name) === normalizeName(configuredArea.name))
          || null;
        const config = SKILL_AREAS_CONFIG.find((item) =>
          (areaRecord && normalizeName(item.name) === normalizeName(areaRecord.name))
          || item._id === areaId
        ) || configuredArea;

        if (!areaRecord && !config) return;

        const savedSubSkills = subSkillsRes.data?.data || [];
        const foundArea = {
          ...(config || {}),
          ...(areaRecord || {}),
          _id: areaRecord?._id || config?._id,
          subSkills: areaRecord ? savedSubSkills : (config?.subSkills || savedSubSkills),
        };
        if (cancelled) return;
        setArea(foundArea);

        if (studentId) {
          const assessmentsRes = await assessmentsApi.list({
            student: studentId,
            skillArea: foundArea._id,
            status: 'approved',
            limit: 100,
          }).catch(() => ({ data: { data: [] } }));
          const assessmentMap = {};
          (assessmentsRes.data?.data || []).forEach((assessment) => {
            const subId = assessment.subSkill?._id || assessment.subSkill;
            if (subId && (!assessmentMap[subId] || new Date(assessment.assessmentDate) > new Date(assessmentMap[subId].assessmentDate))) {
              assessmentMap[subId] = assessment;
            }
          });
          if (!cancelled) setStudentAssessments(assessmentMap);
        } else {
          const [crpRes, cmpRes] = await Promise.all([
            classroomPerformances.list({ skillArea: foundArea._id }).catch(() => ({ data: { data: [] } })),
            competitionPerformances.list({ skillArea: foundArea._id }).catch(() => ({ data: { data: [] } })),
          ]);
          const crpList = crpRes.data?.data || [];
          const cmpList = cmpRes.data?.data || [];
          const subCounts = {};
          foundArea.subSkills.forEach((sub) => {
            const classCount = crpList.filter((record) => record.subSkill?._id === sub._id || record.subSkill === sub._id).length;
            const compCount = cmpList.filter((record) => record.subSkill?._id === sub._id || record.subSkill === sub._id).length;
            subCounts[sub._id] = { classroom: classCount, competition: compCount, total: classCount + compCount };
          });
          if (!cancelled) setCounts(subCounts);
        }
      } catch {
        const fallbackArea = findSkillArea(areaId);
        if (!cancelled) setArea(fallbackArea);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadData();
    return () => { cancelled = true; };
  }, [areaId, studentId]);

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

  // Scroll reveal IntersectionObserver
  useEffect(() => {
    if (reduceMotion || !area) return;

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

    cardRefs.current.forEach((ref) => {
      if (ref) observer.observe(ref);
    });

    return () => observer.disconnect();
  }, [area?.subSkills?.length, reduceMotion]);

  const getDelayClass = (index, maxDelay = 12) => {
    const delay = Math.min(index, maxDelay);
    return `delay-${delay}`;
  };

  // Navigation helpers
  const navigateToSubSkill = useCallback((subSkillId) => {
    if (studentId) {
      navigate(`/skills/${area._id}/${subSkillId}?studentId=${studentId}`, {
        state: location.state?.profileParent ? { profileParent: location.state.profileParent } : undefined,
      });
    } else {
      navigate(`/skills/${area._id}/${subSkillId}`);
    }
  }, [navigate, area, studentId, location.state]);

  const navigateBack = useCallback(() => {
    if (studentId) {
      navigate(`/profile/student/${studentId}?tab=skills`, {
        state: location.state?.profileParent ? { profileParent: location.state.profileParent } : undefined,
      });
    } else {
      navigate('/skills');
    }
  }, [navigate, studentId, location.state]);

  if (loading) {
    return (
      <PublicLayout>
        <div className="py-20">
          <PageLoader />
        </div>
      </PublicLayout>
    );
  }

  if (user?.role === 'skill_teacher' && user?.assignedSkillAreas?.length > 0 && !user.assignedSkillAreas.includes(areaId)) {
    const assignedArea = findSkillArea(user.assignedSkillAreas[0]);
    return (
      <PublicLayout>
        <div className="max-w-3xl mx-auto px-4 py-16 text-center">
          <div className="inline-flex p-3 rounded-full bg-amber-100 text-amber-700 mb-4 badge-pop">
            <AlertCircle size={32} />
          </div>
          <h2 className="text-2xl font-bold text-slate-800 mb-2">Assigned Skill Area Only</h2>
          <p className="text-slate-600 mb-6 max-w-lg mx-auto">
            You are logged in as a Skills Teacher. You have permission to view and track only your assigned skill area: <strong>{assignedArea?.name || 'Assigned Skill Area'}</strong>.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link
              to={studentId ? `/profile/student/${studentId}?tab=skills` : '/skills'}
              className="px-5 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors shadow-xs btn-press"
            >
              {studentId ? 'Back to Student Profile' : 'Back to My Skills'}
            </Link>
            {assignedArea && (
              <Link
                to={studentId ? `/skills/${assignedArea._id}?studentId=${studentId}` : `/skills/${assignedArea._id}`}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors shadow-xs btn-press"
              >
                Go to {assignedArea.name}
              </Link>
            )}
          </div>
        </div>
      </PublicLayout>
    );
  }

  if (user?.role === 'class_teacher' && user?.assignedClasses?.length > 0) {
    // Class teachers can access all skill areas but see only their assigned classes' data
    // No restriction on skill area access, just data filtering (handled by services)
  }

  if (!area) {
    return (
      <PublicLayout>
        <div className="max-w-4xl mx-auto px-4 py-16 text-center">
          <h2 className="text-2xl font-bold text-slate-800 mb-4">Skill Area Not Found</h2>
          <p className="text-slate-600 mb-6">The requested skill area could not be located.</p>
          <Link
            to={studentId ? `/profile/student/${studentId}?tab=skills` : '/skills'}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 transition-colors btn-press"
          >
            <ArrowLeft size={16} /> Back to All Skill Areas
          </Link>
        </div>
      </PublicLayout>
    );
  }

  // Determine if we're in student context
  const isStudentView = !!studentId;

  return (
    <PublicLayout>
      <div className="bg-slate-50 min-h-screen py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Breadcrumb Navigation */}
          <Breadcrumbs
            items={[
              { label: 'Skill Areas', to: studentId ? `/profile/student/${studentId}?tab=skills` : '/skills' },
              { label: area.name },
            ]}
          />

          {/* Top Bar with Back Button */}
          <div className="mb-6">
            <button
              onClick={navigateBack}
              className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-600 transition-colors bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-xs btn-press"
            >
              <ArrowLeft size={16} />
              <span>{studentId ? 'Back to Student Profile' : 'Back to Skill Areas'}</span>
            </button>
          </div>

          {/* Hero Header for the Selected Skill Area */}
          <div
            className={`bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 shadow-sm mb-10 relative overflow-hidden ${pageLoaded ? 'animate-entrance-slide' : ''} ${getDelayClass(0)}`}
            style={{ opacity: pageLoaded ? 1 : 0 }}
          >
            <div
              className="absolute top-0 left-0 bottom-0 w-2"
              style={{ backgroundColor: 'var(--color-primary-light)' }}
            />
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 pl-2">
              <div className="flex items-center gap-4">
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center text-white shadow-md flex-shrink-0 badge-pop"
                  style={{ backgroundColor: 'var(--color-primary-light)' }}
                >
                  <SkillIcon iconName={area.icon} emoji={area.emoji} size={32} />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-mono font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                      Category #{area.order}
                    </span>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 badge-pop">
                      {area.subSkills.length} Sub-Skills
                    </span>
                    {isStudentView && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 badge-pop">
                        Student View
                      </span>
                    )}
                    {user?.role === 'class_teacher' && user?.assignedClasses?.length > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                        <Users size={12} />
                        <span>Class Teacher View</span>
                      </span>
                    )}
                    {user?.role === 'skill_teacher' && user?.assignedSkillAreas?.length > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                        <ShieldCheck size={12} />
                        <span>Skills Teacher View</span>
                      </span>
                    )}
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                    {area.name}
                  </h1>
                  <p className="mt-1 text-sm sm:text-base text-slate-600 max-w-2xl">
                    {area.description}
                  </p>
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end gap-2 text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-200 hover-lift">
                {isStudentView ? (
                  <>
                    <span className="font-semibold text-slate-700">Student Assessment View</span>
                    <span>Click sub-skills to view assessment details</span>
                  </>
                ) : (
                  <>
                    <span className="font-semibold text-slate-700">Sub-Skill Tracking</span>
                    <span>Classroom & Competition</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Sub-Skills Section Title */}
          <div
            className={`mb-6 flex items-center justify-between ${pageLoaded ? 'animate-entrance-slide' : ''} ${getDelayClass(1)}`}
            style={{ opacity: pageLoaded ? 1 : 0 }}
          >
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Sub-Skills under {area.name}
              </h2>
              <p className="text-sm text-slate-500">
                {isStudentView 
                  ? 'Click any sub-skill to view the student\'s assessment details including level, term, academic year, and teacher comments.'
                  : 'Click any sub-skill below to view records, record classroom observations, or log competition awards.'}
              </p>
            </div>
          </div>

          {/* Sub-Skills Cards Grid */}
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 ${pageLoaded ? 'animate-entrance-fade' : ''} ${getDelayClass(2)}`}
            style={{ opacity: pageLoaded ? 1 : 0 }}
          >
            {area.subSkills.map((sub, idx) => {
              const subCount = counts[sub._id] || { classroom: 0, competition: 0, total: 0 };
              const studentAssessment = studentAssessments[sub._id];
              const isAssessed = !!studentAssessment;
              const isStrong = isAssessed && (studentAssessment.level || 0) >= 3;

              return (
                <div
                  ref={(el) => { cardRefs.current[idx] = el; }}
                  key={sub._id}
                  onClick={() => navigateToSubSkill(sub._id)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigateToSubSkill(sub._id); } }}
                  tabIndex={0}
                  role="button"
                  aria-label={isStudentView ? `View assessment for ${sub.name}` : `Track performance for ${sub.name}`}
                  className={`
                    group bg-white rounded-2xl border border-slate-200/90 hover:border-blue-400 p-6 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col justify-between cursor-pointer
                    card-hover
                    ${reduceMotion ? '' : 'scroll-reveal'}
                    ${isStudentView && isAssessed ? 'bg-emerald-50/30 border-emerald-200' : ''}
                    ${isStudentView && isStrong ? 'bg-amber-50/30 border-amber-200' : ''}
                  `}
                >
                  <div>
                    {/* Top row */}
                    <div className="flex items-center justify-between mb-3">
                      <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 font-bold text-xs flex items-center justify-center font-mono badge-pop">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-medium text-slate-400">
                        {area.name}
                      </span>
                    </div>

                    {/* Sub-skill title */}
                    <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                      {sub.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {isStudentView ? 'Student skill assessment' : 'Standardized competency assessment & tracking'}
                    </p>

                    {/* Stats pills / Assessment info */}
                    <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                      {isStudentView ? (
                        <>
                          <div className="flex items-center gap-1.5 p-2 rounded-lg bg-white text-slate-600 border border-slate-100 badge-pop">
                            <span className="font-medium">Level:</span>
                            <span className={`font-bold ${isAssessed ? 'text-emerald-600' : 'text-slate-400'}`}>
                              {isAssessed ? `L${studentAssessment.level}` : 'Not assessed'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 p-2 rounded-lg bg-white text-slate-600 border border-slate-100 badge-pop">
                            <span className="font-medium">Status:</span>
                            <span className={`font-bold ${isStrong ? 'text-amber-600' : isAssessed ? 'text-blue-600' : 'text-slate-400'}`}>
                              {isStrong ? 'Strong' : isAssessed ? 'Assessed' : 'Not assessed'}
                            </span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex items-center gap-1.5 p-2 rounded-lg bg-slate-50 text-slate-600 border border-slate-100 badge-pop">
                            <ClipboardList size={14} className="text-blue-500" />
                            <span>Class: <strong>{subCount.classroom}</strong></span>
                          </div>
                          <div className="flex items-center gap-1.5 p-2 rounded-lg bg-slate-50 text-slate-600 border border-slate-100 badge-pop">
                            <Award size={14} className="text-amber-500" />
                            <span>Comp: <strong>{subCount.competition}</strong></span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Action Link */}
                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                    {isStudentView ? (
                      <>
                        {isAssessed ? (
                          <span className="text-xs text-slate-400 flex items-center gap-1">
                            <CheckCircle2 size={13} className="text-emerald-500" />
                            {isStrong && <Star size={13} className="text-amber-500" />}
                            {isStrong ? 'Strong (Level 3+)' : 'Assessed'}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400 flex items-center gap-1">
                            <AlertCircle size={13} className="text-slate-400" />
                            Not yet assessed
                          </span>
                        )}
                        <Link
                          to={isStudentView ? `/skills/${area._id}/${sub._id}?studentId=${studentId}` : `/skills/${area._id}/${sub._id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-700 group-hover:translate-x-1 transition-all btn-press"
                        >
                          <span>{isStudentView ? 'View Assessment' : 'Track Performance'}</span>
                          <ArrowRight size={15} />
                        </Link>
                      </>
                    ) : (
                      <>
                        <span className="text-xs text-slate-400 flex items-center gap-1">
                          <CheckCircle2 size={13} className="text-emerald-500" />
                          Active Sub-Skill
                        </span>
                        <Link
                          to={`/skills/${area._id}/${sub._id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-700 group-hover:translate-x-1 transition-all btn-press"
                        >
                          <span>Track Performance</span>
                          <ArrowRight size={15} />
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
