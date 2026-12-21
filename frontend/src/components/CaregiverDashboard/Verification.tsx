import React, { useEffect, useState } from 'react';
import {
  Shield,
  ShieldCheck,
  FileText,
  Lock,
  AlertCircle,
  CheckCircle2,
  Clock,
  UploadCloud,
  Check,
  ExternalLink,
  Loader2,
  XCircle,
} from 'lucide-react';
import { useAuth, type VerificationStepId, type VerificationStepStatus } from '../../hooks/useAuth';
import { uploadDocumentToCloudinary } from '../../utils/cloudinary';

interface StepConfig {
  id: VerificationStepId;
  name: string;
  title: string;
  subtitle: string;
  refLabel: string;
  refPlaceholder: string;
  uploadHint: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STEP_CONFIGS: StepConfig[] = [
  {
    id: 'identity',
    name: 'Identity Check',
    title: 'Identity Check',
    subtitle: 'Upload your Sri Lankan National Identity Card (NIC) or Passport for identity verification.',
    refLabel: 'NIC / Passport Number',
    refPlaceholder: 'e.g. 199512345678 or 951234567V',
    uploadHint: 'Upload a clear front/back photo or PDF of your NIC or Passport.',
    icon: FileText,
  },
  {
    id: 'background',
    name: 'Background Check',
    title: 'Criminal Background Check',
    subtitle: 'Submit your Police Clearance Certificate or Grama Niladhari character certificate.',
    refLabel: 'Clearance Certificate Reference No.',
    refPlaceholder: 'e.g. PCC-2026-04819',
    uploadHint: 'Upload a clear scan or PDF of your Police Clearance or character certificate.',
    icon: Shield,
  },
  {
    id: 'rn',
    name: 'RN/LPN License',
    title: 'Professional License & Credentials',
    subtitle: 'Provide your Sri Lanka Nursing Council (SLNC) registration or caregiver training certificate.',
    refLabel: 'SLNC / License Registration No.',
    refPlaceholder: 'e.g. SLNC-RN-24591',
    uploadHint: 'Upload your nursing license, NVQ Caregiver certificate, or relevant diploma.',
    icon: Lock,
  },
  {
    id: 'cpr',
    name: 'CPR / First Aid',
    title: 'CPR / First Aid Certification',
    subtitle: 'Upload a valid BLS, CPR, or First Aid certification.',
    refLabel: 'Certificate ID / Issuing Organization',
    refPlaceholder: 'e.g. Red Cross SL - FA-9932',
    uploadHint: 'Upload a clear photo or PDF of your current CPR/First Aid certification.',
    icon: AlertCircle,
  },
];

export const CaregiverVerification: React.FC = () => {
  const { user, token, refreshProfile } = useAuth();
  const [activeStep, setActiveStep] = useState<VerificationStepId>('identity');

  const [refInputs, setRefInputs] = useState<Record<VerificationStepId, string>>({
    identity: '',
    background: '',
    rn: '',
    cpr: '',
  });
  const [selectedFiles, setSelectedFiles] = useState<Record<VerificationStepId, File | null>>({
    identity: null,
    background: null,
    rn: null,
    cpr: null,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const verificationSteps = user?.verificationSteps;

  useEffect(() => {
    if (!verificationSteps) return;
    setRefInputs((prev) => ({
      identity: prev.identity || verificationSteps.identity?.referenceNumber || '',
      background: prev.background || verificationSteps.background?.referenceNumber || '',
      rn: prev.rn || verificationSteps.rn?.referenceNumber || '',
      cpr: prev.cpr || verificationSteps.cpr?.referenceNumber || '',
    }));
  }, [verificationSteps]);

  const getStepStatus = (stepId: VerificationStepId): VerificationStepStatus => {
    return verificationSteps?.[stepId]?.status || 'required';
  };

  const completedCount = STEP_CONFIGS.filter((s) => getStepStatus(s.id) === 'completed').length;
  const currentConfig = STEP_CONFIGS.find((s) => s.id === activeStep) || STEP_CONFIGS[0];
  const currentStepData = verificationSteps?.[activeStep];
  const currentStatus = getStepStatus(activeStep);

  const handleSubmitStep = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const file = selectedFiles[activeStep];
    const refNumber = refInputs[activeStep].trim();
    const existingUrl = currentStepData?.documentUrl || '';

    if (!file && !existingUrl && !refNumber) {
      setFeedback({
        type: 'error',
        text: 'Please enter your reference number or select a document to upload.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      let documentUrl = existingUrl;
      let documentName = currentStepData?.documentName || '';

      if (file) {
        documentUrl = await uploadDocumentToCloudinary(file);
        documentName = file.name;
      }

      const authToken = token || localStorage.getItem('careconnect_token');
      const res = await fetch('/api/auth/verification/submit', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          stepId: activeStep,
          documentUrl,
          documentName,
          referenceNumber: refNumber,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to submit verification step.');
      }

      setSelectedFiles((prev) => ({ ...prev, [activeStep]: null }));
      await refreshProfile();
      setFeedback({
        type: 'success',
        text: `${currentConfig.name} submitted! An Admin or Staff member will review it shortly.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Submission failed. Please try again.';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStatusBadge = (status: VerificationStepStatus) => {
    if (status === 'completed') {
      return (
        <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
          <Check className="w-3 h-3" />
          <span>Verified</span>
        </span>
      );
    }
    if (status === 'pending') {
      return (
        <span className="bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
          <Clock className="w-3 h-3" />
          <span>Pending Review</span>
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
          <XCircle className="w-3 h-3" />
          <span>Action Required</span>
        </span>
      );
    }
    return (
      <span className="bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold px-2.5 py-0.5 rounded-full">
        Required
      </span>
    );
  };

  const showSubmissionForm = currentStatus === 'required' || currentStatus === 'rejected';

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Trust & Verification
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Submit all 4 required checks. An Administrator or Staff member must review and accept every step before your profile is published.
        </p>
      </div>

      {/* Hero Progress Banner */}
      <div className="bg-[#0A3D37] text-white rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm border border-[#08332E]">
        <div className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6 text-teal-300" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">
              {user?.status === 'Verified'
                ? 'Profile Fully Verified'
                : 'Profile Verification Status'}
            </h2>
            <p className="text-xs text-teal-100/75 mt-0.5">
              {user?.status === 'Verified'
                ? 'All 4 checks have been accepted. Your Verified Badge is active on your public profile.'
                : 'Complete and submit all 4 steps to earn the Verified Badge on your public profile.'}
            </p>
          </div>
        </div>

        <div className="text-left sm:text-right border-t sm:border-t-0 pt-3 sm:pt-0 border-white/10 shrink-0">
          <div className="text-2xl sm:text-3xl font-extrabold text-white">{completedCount}/4</div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-teal-300">
            STEPS VERIFIED
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-xs sm:text-sm font-medium flex items-center gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Left Column: Steps List */}
        <div className="md:col-span-5 space-y-2">
          {STEP_CONFIGS.map((step, index) => {
            const Icon = step.icon;
            const isSelected = activeStep === step.id;
            const status = getStepStatus(step.id);

            return (
              <button
                key={step.id}
                type="button"
                onClick={() => {
                  setActiveStep(step.id);
                  setFeedback(null);
                }}
                className={`w-full p-4 rounded-2xl flex items-center justify-between text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-white border-2 border-teal-500 shadow-sm text-teal-950 font-semibold'
                    : 'bg-white/60 hover:bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    className={`w-4.5 h-4.5 ${
                      isSelected ? 'text-[#0D9488]' : 'text-slate-400'
                    }`}
                  />
                  <div>
                    <span className="text-sm block">
                      {index + 1}. {step.name}
                    </span>
                    <span className="text-[11px] font-normal text-slate-400 capitalize">
                      {status === 'completed'
                        ? 'Verified'
                        : status === 'pending'
                        ? 'Pending Review'
                        : status === 'rejected'
                        ? 'Declined — Re-submit'
                        : 'Not Submitted'}
                    </span>
                  </div>
                </div>

                <div>
                  {status === 'completed' ? (
                    <CheckCircle2 className="w-4.5 h-4.5 text-emerald-500" />
                  ) : status === 'pending' ? (
                    <Clock className="w-4.5 h-4.5 text-amber-500" />
                  ) : status === 'rejected' ? (
                    <XCircle className="w-4.5 h-4.5 text-rose-500" />
                  ) : (
                    <span className="block w-2.5 h-2.5 rounded-full bg-blue-500" />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Column: Step Detail Card */}
        <div className="md:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-6 sm:p-7 space-y-6">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">{currentConfig.title}</h3>
              <p className="text-xs text-slate-500 mt-0.5">{currentConfig.subtitle}</p>
            </div>
            {renderStatusBadge(currentStatus)}
          </div>

          {/* Completed State */}
          {currentStatus === 'completed' && (
            <div className="border border-emerald-100 rounded-2xl p-6 text-center space-y-3 bg-emerald-50/40">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h4 className="text-sm font-bold text-slate-900">{currentConfig.name} Verified</h4>
              <p className="text-xs text-slate-600 max-w-sm mx-auto">
                Your submission has been reviewed and approved{currentStepData?.reviewedBy ? ` by ${currentStepData.reviewedBy}` : ''}.
              </p>
              {currentStepData?.referenceNumber && (
                <div className="text-xs font-medium text-slate-600">
                  Reference: <span className="font-mono font-semibold">{currentStepData.referenceNumber}</span>
                </div>
              )}
              {currentStepData?.documentUrl && (
                <a
                  href={currentStepData.documentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline pt-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{currentStepData.documentName || 'View Verified Document'}</span>
                </a>
              )}
              {currentStepData?.reviewedAt && (
                <div className="text-[11px] text-slate-400 pt-1">
                  Verified on: {new Date(currentStepData.reviewedAt).toLocaleDateString()}
                </div>
              )}
            </div>
          )}

          {/* Pending Review State */}
          {currentStatus === 'pending' && (
            <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Awaiting Admin / Staff Approval</span>
              </div>
              <p className="text-xs text-amber-800 leading-relaxed">
                Your {currentConfig.name.toLowerCase()} details have been submitted and are queued for verification by our staff or admin team.
              </p>
              <div className="bg-white/80 rounded-xl p-3 border border-amber-100 space-y-1.5 text-xs">
                {currentStepData?.referenceNumber && (
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Reference No:</span>
                    <span className="font-mono font-semibold text-slate-800">{currentStepData.referenceNumber}</span>
                  </div>
                )}
                {currentStepData?.documentUrl && (
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-slate-500">Submitted File:</span>
                    <a
                      href={currentStepData.documentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline truncate max-w-[220px]"
                    >
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      <span className="truncate">{currentStepData.documentName || 'View Document'}</span>
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Rejected Notice */}
          {currentStatus === 'rejected' && (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-rose-800">
                <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Submission Declined — Please Re-submit</span>
              </div>
              <p className="text-xs text-rose-700 leading-relaxed pl-6">
                {currentStepData?.reviewNotes || 'Please upload a clearer document or verify your reference number and submit again.'}
              </p>
            </div>
          )}

          {/* Upload / Submit Form for Required or Rejected steps */}
          {showSubmissionForm && (
            <form onSubmit={handleSubmitStep} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {currentConfig.refLabel}
                </label>
                <input
                  type="text"
                  value={refInputs[activeStep]}
                  onChange={(e) =>
                    setRefInputs((prev) => ({ ...prev, [activeStep]: e.target.value }))
                  }
                  placeholder={currentConfig.refPlaceholder}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                />
              </div>

              <div className="border-2 border-dashed border-slate-200 rounded-2xl p-6 text-center space-y-3 bg-slate-50/40 hover:bg-slate-50 transition-colors">
                <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-900">Upload supporting document</h4>
                <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                  {currentConfig.uploadHint}
                </p>

                <div className="pt-1">
                  <label className="inline-block px-5 py-2 rounded-full bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold shadow-xs cursor-pointer transition-colors">
                    {selectedFiles[activeStep] ? 'Change File' : 'Select Image or PDF'}
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        setSelectedFiles((prev) => ({ ...prev, [activeStep]: file }));
                      }}
                    />
                  </label>
                </div>

                {selectedFiles[activeStep] && (
                  <div className="p-2.5 bg-teal-50 text-teal-800 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 mt-1">
                    <CheckCircle2 className="w-4 h-4 text-teal-600" />
                    <span>Ready to upload: {selectedFiles[activeStep]?.name}</span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 px-5 rounded-xl bg-[#0D9488] hover:bg-[#0b7970] text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {isSubmitting
                    ? 'Uploading & Submitting...'
                    : currentStatus === 'rejected'
                    ? `Re-submit ${currentConfig.name}`
                    : `Submit ${currentConfig.name} for Review`}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default CaregiverVerification;
