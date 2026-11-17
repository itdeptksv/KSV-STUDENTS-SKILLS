import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { students as studentsApi, assessments as assessmentsApi, submissions as submissionsApi, classroomPerformances, competitionPerformances, skills as skillsApi } from '../../services';
import Button from '../../components/common/Button';
import { X, Award, FileText, Image as ImageIcon, Calendar, User, BookOpen, Trophy, Download, ChevronRight, Eye, Star, GraduationCap, Briefcase } from 'lucide-react';
import Modal from '../../components/common/Modal';
import EmptyState from '../../components/common/EmptyState';
import StudentAvatar from '../../components/students/StudentAvatar';
import { SKILL_AREAS_CONFIG, ALL_SUB_SKILLS_CONFIG, findSkillArea, findSubSkill } from '../../config/skillsTaxonomy';
import { formatDate, LEVEL_LABELS, LEVEL_COLORS } from '../../utils/helpers';

const LEVEL_BADGES = {
  Beginner: 'bg-slate-100 text-slate-700 border-slate-300',
  Developing: 'bg-amber-100 text-amber-800 border-amber-300',
  Proficient: 'bg-blue-100 text-blue-800 border-blue-300',
  Advanced: 'bg-emerald-100 text-emerald-800 border-emerald-300',
};

export default function StudentProfilePage() {
  const { user, loading: authLoading } = useAuth();
  const { studentId } = useParams();
  const navigate = useNavigate();

  const [student, setStudent] = useState(null);
  const [studentLoading, setStudentLoading] = useState(false);
  const [assessments, setAssessments] = useState([]);
  const [assessmentsLoading, setAssessmentsLoading] = useState(false);
  const [submissions, setSubmissions] = useState([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [classroomRecords, setClassroomRecords] = useState([]);
  const [classroomLoading, setClassroomLoading] = useState(false);
  const [competitionRecords, setCompetitionRecords] = useState([]);
  const [competitionLoading, setCompetitionLoading] = useState(false);
  const [skillAreas, setSkillAreas] = useState([]);
  const [skillAreasLoading, setSkillAreasLoading] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [activeTab, setActiveTab] = useState('details');

  // Fetch student basic info
  useEffect(() => {
    if (!studentId) return;
    setStudentLoading(true);
    studentsApi
      .get(studentId)
      .then((r) => setStudent(r.data.data || null))
      .catch(() => setStudent(null))
      .finally(() => setStudentLoading(false));
  }, [studentId]);

  // Fetch all student-related records in parallel
  useEffect(() => {
    if (!studentId) return;

    const loadAll = async () => {
      setAssessmentsLoading(true);
      setSubmissionsLoading(true);
      setClassroomLoading(true);
      setCompetitionLoading(true);
      setSkillAreasLoading(true);

      try {
        const [
          assessmentsRes,
          submissionsRes,
          classroomRes,
          competitionRes,
          skillAreasRes,
        ] = await Promise.all([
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
        setSkillAreas(skillAreasRes.data?.data && skillAreasRes.data.data.length > 0
          ? skillAreasRes.data.data
          : SKILL_AREAS_CONFIG);
      } catch (err) {
        console.error('Failed to load student profile data:', err);
      } finally {
        setAssessmentsLoading(false);
        setSubmissionsLoading(false);
        setClassroomLoading(false);
        setCompetitionLoading(false);
        setSkillAreasLoading(false);
      }
    };

    loadAll();
  }, [studentId]);

  if (authLoading) {
    return <div className="min-h-screen flex items-center justify-center p-6">Loading...</div>;
  }

  const goBack = () => {
    navigate('/profile', { replace: true });
  };

  if (studentLoading) {
    return <div className="min-h-screen flex items-center justify-center p-6">Loading profile...</div>;
  }

  if (!student) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="max-w-7xl mx-auto">
          <nav className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm mb-8 flex items-center justify-between">
            <h2 className="text-2xl font-bold text-[#1e3a5f]">Student Profile</h2>
            <Button variant="secondary" onClick={goBack}>
              <X size={16} /> Back
            </Button>
          </nav>
          <div className="text-center py-20">
            <StudentAvatar student={{}} size="2xl" showName={false} />
            <h3 className="text-xl font-bold text-slate-800 mt-4 mb-2">Student not found</h3>
            <p className="text-slate-500">The requested student profile could not be loaded.</p>
          </div>
        </div>
      </div>
    );
  }

  // Determine strong skills from assessments
  const getStrongSkills = () => {
    const strongSkillIds = new Set();
    assessments.forEach((a) => {
      if (a.level >= 3) { // Proficient or Advanced
        strongSkillIds.add(a.subSkill?._id || a.subSkill);
      }
    });
    return strongSkillIds;
  };

  const strongSkillIds = getStrongSkills();

  // Build skills data grouped by skill area
  const skillsByArea = skillAreas.map((area) => {
    const subSkills = area.subSkills || ALL_SUB_SKILLS_CONFIG.filter((s) => s.skillArea === area._id);
    const areaAssessments = assessments.filter((a) => {
      const areaId = a.skillArea?._id || a.skillArea;
      return areaId === area._id;
    });

    return {
      area,
      subSkills: subSkills.map((subSkill) => {
        const assessment = areaAssessments.find((a) => {
          const subSkillId = a.subSkill?._id || a.subSkill;
          return subSkillId === subSkill._id;
        });
        return {
          subSkill,
          assessment,
          isStrong: strongSkillIds.has(subSkill._id),
          level: assessment?.level || 0,
          levelLabel: assessment?.level ? LEVEL_LABELS[assessment.level] : 'Not Assessed',
          levelColor: assessment?.level ? LEVEL_COLORS[assessment.level] : 'bg-slate-100 text-slate-500 border-slate-200',
        };
      }),
      hasAssessments: areaAssessments.length > 0,
    };
  });

  const tabs = [
    { id: 'details', label: 'Student Details', icon: User },
    { id: 'skills', label: 'Skills', icon: Award },
    { id: 'academics', label: 'Academics & Work', icon: FileText },
    { id: 'classroom', label: 'Classroom Performance', icon: GraduationCap },
    { id: 'competitions', label: 'Competitions', icon: Trophy },
  ];

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header with Back button */}
        <nav className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm mb-8 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-[#1e3a5f]">Student Profile</h2>
          <Button variant="secondary" onClick={goBack} className="flex items-center gap-2">
            <X size={16} /> Back
          </Button>
        </nav>

        {/* Student Header Card */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm mb-8 overflow-hidden">
          <div className="bg-gradient-to-r from-teal-600 to-teal-800 p-6 md:p-8">
            <div className="flex flex-col md:flex-row md:items-center gap-6">
              <StudentAvatar student={student} size="2xl" showName={false} />
              <div className="flex-1 text-center md:text-left">
                <h1 className="text-3xl md:text-4xl font-bold text-white">{student.name}</h1>
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 mt-3 text-white/90">
                  {student.admissionNumber && (
                    <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-full text-sm">
                      <FileText size={14} /> Admission: {student.admissionNumber}
                    </span>
                  )}
                  {student.rollNumber && (
                    <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-full text-sm">
                      <User size={14} /> Roll No: {student.rollNumber}
                    </span>
                  )}
                  {student.class?.name && (
                    <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-full text-sm">
                      <BookOpen size={14} /> {student.class?.name} - {student.section || '—'}
                    </span>
                  )}
                  {student.academicYear?.label && (
                    <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-full text-sm">
                      <Calendar size={14} /> {student.academicYear?.label}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Guardian Info (if available) */}
          {(student.guardian?.name || student.guardian?.phone || student.guardian?.email) && (
            <div className="p-6 border-t border-slate-100 bg-slate-50/50">
              <h3 className="text-sm font-semibold text-slate-600 uppercase tracking-wider mb-3">Guardian Information</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                {student.guardian?.name && (
                  <div className="bg-white p-3 rounded-lg border border-slate-100">
                    <p className="text-slate-400 text-xs uppercase tracking-wider">Name</p>
                    <p className="font-medium text-slate-800">{student.guardian.name}</p>
                  </div>
                )}
                {student.guardian?.relation && (
                  <div className="bg-white p-3 rounded-lg border border-slate-100">
                    <p className="text-slate-400 text-xs uppercase tracking-wider">Relation</p>
                    <p className="font-medium text-slate-800">{student.guardian.relation}</p>
                  </div>
                )}
                {student.guardian?.phone && (
                  <div className="bg-white p-3 rounded-lg border border-slate-100">
                    <p className="text-slate-400 text-xs uppercase tracking-wider">Phone</p>
                    <p className="font-medium text-slate-800">{student.guardian.phone}</p>
                  </div>
                )}
                {student.guardian?.email && (
                  <div className="bg-white p-3 rounded-lg border border-slate-100">
                    <p className="text-slate-400 text-xs uppercase tracking-wider">Email</p>
                    <p className="font-medium text-slate-800">{student.guardian.email}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Tab Navigation */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden mb-8">
          <div className="border-b border-slate-100">
            <nav className="flex flex-wrap -mb-px" aria-label="Profile sections">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-5 py-4 text-sm font-semibold transition-all border-b-2 ${
                    activeTab === tab.id
                      ? 'border-teal-600 text-teal-600 bg-teal-50'
                      : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <tab.icon size={16} />
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          {/* Tab Content */}
          <div className="p-6 md:p-8">
            {/* STUDENT DETAILS TAB */}
            {activeTab === 'details' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <DetailCard title="Basic Information" icon={<User size={20} className="text-teal-600" />}>
                    <div className="space-y-3">
                      <DetailRow label="Full Name" value={student.name} />
                      <DetailRow label="Date of Birth" value={student.dateOfBirth ? formatDate(student.dateOfBirth) : '—'} />
                      <DetailRow label="Gender" value={student.gender ? student.gender.charAt(0).toUpperCase() + student.gender.slice(1) : '—'} />
                      <DetailRow label="Admission Number" value={student.admissionNumber || '—'} />
                      <DetailRow label="Roll Number" value={student.rollNumber || '—'} />
                      <DetailRow label="Status" value={
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${student.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                          {student.isActive ? 'Active' : 'Inactive'}
                        </span>
                      } />
                    </div>
                  </DetailCard>

                  <DetailCard title="Academic Details" icon={<BookOpen size={20} className="text-blue-600" />}>
                    <div className="space-y-3">
                      <DetailRow label="Class" value={student.class?.name || '—'} />
                      <DetailRow label="Section" value={student.section || '—'} />
                      <DetailRow label="Academic Year" value={student.academicYear?.label || '—'} />
                      {student.userAccount && (
                        <DetailRow label="User Account" value="Linked" />
                      )}
                    </div>
                  </DetailCard>

                  <DetailCard title="Consent & Meta" icon={<GraduationCap size={20} className="text-purple-600" />}>
                    <div className="space-y-3">
                      <DetailRow label="Public Gallery Consent" value={
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${student.consentPublicGallery ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'}`}>
                          {student.consentPublicGallery ? 'Granted' : 'Not Granted'}
                        </span>
                      } />
                      <DetailRow label="Public Results Consent" value={
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${student.consentPublicResults ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'}`}>
                          {student.consentPublicResults ? 'Granted' : 'Not Granted'}
                        </span>
                      } />
                      <DetailRow label="Created" value={student.createdAt ? formatDate(student.createdAt) : '—'} />
                      <DetailRow label="Last Updated" value={student.updatedAt ? formatDate(student.updatedAt) : '—'} />
                    </div>
                  </DetailCard>
                </div>
              </div>
            )}

            {/* SKILLS TAB */}
            {activeTab === 'skills' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-slate-800">All Skill Areas & Sub-Skills</h3>
                  <div className="flex items-center gap-4 text-sm text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-full bg-emerald-500" />
                      Strong (Level 3+)
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-full bg-slate-300" />
                      Not Assessed / Lower
                    </span>
                  </div>
                </div>

                {skillsByArea.map(({ area, subSkills, hasAssessments }) => (
                  <div key={area._id} className="bg-white rounded-xl border border-slate-200 p-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${area.bgColor}`}>
                          {area.emoji}
                        </div>
                        <div>
                          <h4 className="font-semibold text-slate-800">{area.name}</h4>
                          <p className="text-xs text-slate-500">{area.description}</p>
                        </div>
                      </div>
                      {hasAssessments && (
                        <span className="px-2 py-1 text-xs font-medium bg-emerald-50 text-emerald-700 rounded-full">
                          Assessed
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {subSkills.map(({ subSkill, assessment, isStrong, level, levelLabel, levelColor }) => (
                        <div
                          key={subSkill._id}
                          className={`p-4 rounded-xl border transition-all ${
                            isStrong ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200 hover:border-teal-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <h5 className={`font-semibold text-slate-800 ${isStrong ? 'text-emerald-700' : ''}`}>
                              {subSkill.name}
                              {isStrong && (
                                <span className="ml-2 px-1.5 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-700 rounded-full">
                                  Strong
                                </span>
                              )}
                            </h5>
                            {assessment && (
                              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${levelColor}`}>
                                L{level}
                              </span>
                            )}
                          </div>
                          {assessment ? (
                            <>
                              <p className="text-xs text-slate-500 mb-1">{levelLabel}</p>
                              <p className="text-xs text-slate-400">
                                {assessment.term?.name || '—'} · {assessment.academicYear?.label || '—'}
                              </p>
                              {assessment.remarks && (
                                <p className="text-xs text-slate-600 mt-2 italic">"{assessment.remarks}"</p>
                              )}
                            </>
                          ) : (
                            <p className="text-xs text-slate-400 italic">Not yet assessed</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                {skillsByArea.every(({ hasAssessments }) => !hasAssessments) && (
                  <EmptyState
                    icon={<Award size={48} className="text-slate-300" />}
                    title="No Skill Assessments Yet"
                    description="Skill assessments will appear here once teachers evaluate this student's skills across the 12 skill areas."
                  />
                )}
              </div>
            )}

            {/* ACADEMICS & WORK TAB */}
            {activeTab === 'academics' && (
              <div className="space-y-6">
                <h3 className="text-lg font-bold text-slate-800">Academic Submissions</h3>
                {submissionsLoading ? (
                  <div className="flex items-center justify-center min-h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600" /></div>
                ) : submissions.length === 0 ? (
                  <EmptyState
                    icon={<FileText size={48} className="text-slate-300" />}
                    title="No Academic Submissions"
                    description="Student work submissions uploaded by teachers will appear here."
                  />
                ) : (
                  <div className="space-y-4">
                    {submissions.map((sub) => (
                      <div key={sub._id} className="p-5 rounded-xl border border-slate-200 bg-white hover:border-teal-300 transition-all">
                        <div className="flex flex-col md:flex-row md:items-center gap-4">
                          <div className="w-24 h-24 md:w-32 md:h-32 flex-shrink-0 rounded-lg border border-slate-200 overflow-hidden bg-slate-50">
                            {sub.photoPath ? (
                              <img src={`/${sub.photoPath}`} alt="Work" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <ImageIcon size={32} className="text-slate-400" />
                              </div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="px-2 py-0.5 text-xs font-medium bg-teal-50 text-teal-700 rounded border border-teal-200">
                                {sub.class?.name || 'Class'}
                              </span>
                              <span className="text-xs text-slate-400 font-mono">
                                {formatDate(sub.createdAt)}
                              </span>
                            </div>
                            <p className="font-medium text-slate-800 truncate">
                              {sub.photoOriginalName || 'Student Work Submission'}
                            </p>
                            <p className="text-sm text-slate-500">
                              Uploaded by {sub.submittedBy?.name || 'Teacher'} ({sub.submittedBy?.role || '—'})
                            </p>
                          </div>
                          <Button variant="ghost" size="sm" onClick={() => setPreviewPhoto({ previewUrl: sub.photoPath ? `/${sub.photoPath}` : null, name: sub.photoOriginalName })}>
                            <Eye size={16} /> View
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* CLASSROOM PERFORMANCE TAB */}
            {activeTab === 'classroom' && (
              <div className="space-y-6">
                <h3 className="text-lg font-bold text-slate-800">Classroom Performance Records</h3>
                {classroomLoading ? (
                  <div className="flex items-center justify-center min-h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600" /></div>
                ) : classroomRecords.length === 0 ? (
                  <EmptyState
                    icon={<GraduationCap size={48} className="text-slate-300" />}
                    title="No Classroom Records"
                    description="Classroom performance observations recorded by teachers will appear here."
                  />
                ) : (
                  <div className="space-y-4">
                    {classroomRecords.map((rec) => (
                      <div key={rec._id} className="p-5 rounded-xl border border-slate-200 bg-white hover:border-blue-300 transition-all">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-100">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="px-2 py-0.5 text-xs font-medium bg-blue-50 text-blue-700 rounded border border-blue-200">
                                {rec.skillArea?.name || 'Academic'}
                              </span>
                              <span className="px-2 py-0.5 text-xs font-medium bg-slate-100 text-slate-600 rounded">
                                {rec.subSkill?.name || 'Sub-Skill'}
                              </span>
                            </div>
                            <h4 className="font-semibold text-slate-800">{rec.activityTitle || rec.title}</h4>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${LEVEL_BADGES[rec.performanceLevel || rec.level] || 'bg-slate-100 text-slate-700 border-slate-300'}`}>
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
                          <div className="bg-blue-50/60 p-3 rounded-lg border border-blue-100 mb-3 text-sm text-slate-700">
                            <span className="font-bold text-blue-900">Teacher Observation:</span> {rec.teacherObservation}
                          </div>
                        )}

                        {/* Photos */}
                        {rec.photos?.length > 0 && (
                          <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
                            {rec.photos.slice(0, 6).map((photo, idx) => (
                              <div key={idx} className="relative aspect-square rounded-lg border border-slate-200 overflow-hidden bg-slate-50">
                                <img
                                  src={photo.previewUrl || photo.dataUrl}
                                  alt={photo.name}
                                  onClick={() => setPreviewPhoto(photo)}
                                  className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform"
                                />
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Supporting Files */}
                        {rec.supportingFiles?.length > 0 && (
                          <div className="mt-3 space-y-2">
                            {rec.supportingFiles.map((doc, idx) => (
                              <div key={idx} className="flex items-center justify-between p-2 rounded-lg border border-slate-100 bg-slate-50">
                                <div className="flex items-center gap-2">
                                  <FileText size={16} className="text-blue-500" />
                                  <span className="text-sm font-medium text-slate-800 truncate max-w-xs">{doc.name}</span>
                                </div>
                                {doc.dataUrl && (
                                  <a href={doc.dataUrl} download={doc.name} className="text-xs font-medium text-blue-600 hover:underline">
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
              <div className="space-y-6">
                <h3 className="text-lg font-bold text-slate-800">Competition Records</h3>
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
                    {competitionRecords.map((comp) => (
                      <div key={comp._id} className="p-5 rounded-xl border border-slate-200 bg-white hover:border-amber-300 transition-all">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-100">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="px-2 py-0.5 text-xs font-medium bg-amber-50 text-amber-700 rounded border border-amber-200">
                                {comp.skillArea?.name || 'Skill Area'}
                              </span>
                              <span className="px-2 py-0.5 text-xs font-medium bg-slate-100 text-slate-600 rounded">
                                {comp.subSkill?.name || 'Sub-Skill'}
                              </span>
                              <span className="px-2 py-0.5 text-xs font-medium bg-slate-100 text-slate-600 rounded">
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
                            }`}>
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

                        {/* Photos */}
                        {comp.photos?.length > 0 && (
                          <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
                            {comp.photos.slice(0, 6).map((photo, idx) => (
                              <div key={idx} className="relative aspect-square rounded-lg border border-slate-200 overflow-hidden bg-slate-50">
                                <img
                                  src={photo.previewUrl || photo.dataUrl}
                                  alt={photo.name}
                                  onClick={() => setPreviewPhoto(photo)}
                                  className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform"
                                />
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Supporting Files */}
                        {comp.supportingFiles?.length > 0 && (
                          <div className="mt-3 space-y-2">
                            {comp.supportingFiles.map((doc, idx) => (
                              <div key={idx} className="flex items-center justify-between p-2 rounded-lg border border-slate-100 bg-slate-50">
                                <div className="flex items-center gap-2">
                                  <FileText size={16} className="text-amber-500" />
                                  <span className="text-sm font-medium text-slate-800 truncate max-w-xs">{doc.name}</span>
                                </div>
                                {doc.dataUrl && (
                                  <a href={doc.dataUrl} download={doc.name} className="text-xs font-medium text-amber-600 hover:underline">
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
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-sm text-slate-700">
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

// Helper Components
function DetailCard({ title, icon, children }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
        <div className="p-2 bg-teal-50 rounded-lg">{icon}</div>
        <h4 className="font-semibold text-slate-800">{title}</h4>
      </div>
      {children}
    </div>
  );
}

function DetailRow({ label, value }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
      <span className="text-xs font-medium text-slate-500 uppercase tracking-wider w-full sm:w-40">{label}</span>
      <span className="text-sm text-slate-800 font-medium">{value}</span>
    </div>
  );
}