import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  History,
  Lightbulb,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  WandSparkles,
} from "lucide-react";
import { apiClient, errorMessage, formatDate } from "@/lib/api";
import { useToast } from "@/hooks/useToast";
import { Badge, Button, Card, EmptyState, ErrorState, Field, PageHeader, ProgressBar, Select, Spinner } from "@/components/ui";
import type { ResumeAnalysis, ResumeRecord } from "@/types";

function ScoreRing({ score }: { score: number }) {
  const tone = score >= 75 ? "#48D6A0" : score >= 55 ? "#F4B860" : "#FF647C";
  return (
    <div className="relative flex h-28 w-28 items-center justify-center">
      <svg viewBox="0 0 120 120" className="absolute h-full w-full -rotate-90">
        <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="9" />
        <circle
          cx="60" cy="60" r="52" fill="none" stroke={tone} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={`${(score / 100) * 326.7} 326.7`}
        />
      </svg>
      <div className="text-center">
        <p className="text-2xl font-bold" style={{ color: tone }}>{score}</p>
        <p className="text-[10px] uppercase tracking-widest text-muted">/ 100</p>
      </div>
    </div>
  );
}

function AnalysisPanel({ analysis }: { analysis: ResumeAnalysis }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5">
        <ScoreRing score={analysis.score} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="primary">{analysis.provider === "gemini" ? "Gemini analysis" : "Rules-engine analysis"}</Badge>
            <span className="text-xs text-muted">{formatDate(analysis.created_at, true)}</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {analysis.provider === "gemini"
              ? "Structured ATS feedback generated server-side with your extracted resume text."
              : "Deterministic ATS feedback generated locally. Add a Gemini key for deeper language refinement."}
          </p>
        </div>
      </div>

      {analysis.summary_suggestion && (
        <div className="rounded-xl border border-primary/20 bg-primary/[0.05] p-5">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><Sparkles className="h-4 w-4 text-primary" /> Suggested summary</p>
          <p className="text-sm leading-relaxed text-text/90">{analysis.summary_suggestion}</p>
          <p className="mt-2 text-[11px] text-warning">Review and edit this suggestion. Never include claims you cannot verify.</p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-success/15 bg-success/[0.03] p-4">
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-success"><CheckCircle2 className="h-4 w-4" /> Strengths</p>
          <ul className="space-y-2 text-sm leading-relaxed text-muted">
            {analysis.strengths.map((item, index) => <li key={index} className="flex gap-2"><span className="text-success">✓</span>{item}</li>)}
          </ul>
        </div>
        <div className="rounded-xl border border-warning/15 bg-warning/[0.03] p-4">
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-warning"><AlertTriangle className="h-4 w-4" /> Issues to fix</p>
          <ul className="space-y-2 text-sm leading-relaxed text-muted">
            {analysis.issues.length ? analysis.issues.map((item, index) => <li key={index} className="flex gap-2"><span className="text-warning">›</span>{item}</li>) : <li>No major issues detected.</li>}
          </ul>
        </div>
      </div>

      <div className="rounded-xl border border-white/[0.06] p-4">
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold"><Lightbulb className="h-4 w-4 text-primary" /> Recommendations</p>
        <ul className="space-y-2 text-sm leading-relaxed text-muted">
          {analysis.recommendations.map((item, index) => (
            <li key={index} className="flex gap-2.5"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">{index + 1}</span>{item}</li>
          ))}
        </ul>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-white/[0.06] p-4">
          <p className="mb-3 text-sm font-semibold">ATS tips</p>
          <ul className="space-y-2 text-sm leading-relaxed text-muted">
            {analysis.ats_tips.map((item, index) => <li key={index} className="flex gap-2"><span className="text-accent">›</span>{item}</li>)}
          </ul>
        </div>
        <div className="rounded-xl border border-white/[0.06] p-4">
          <p className="mb-3 text-sm font-semibold">Skill gaps</p>
          <div className="flex flex-wrap gap-2">
            {analysis.missing_skills.length ? analysis.missing_skills.map((skill) => (
              <span key={skill} className="rounded-md bg-warning/10 px-2 py-1 text-[11px] text-warning">{skill}</span>
            )) : <span className="text-sm text-muted">No gaps detected against your target.</span>}
          </div>
        </div>
      </div>

      {Object.keys(analysis.score_breakdown).length > 0 && (
        <div className="rounded-xl border border-white/[0.06] p-4">
          <p className="mb-3 text-sm font-semibold">Score breakdown</p>
          <div className="space-y-3">
            {Object.entries(analysis.score_breakdown).map(([key, value]) => (
              <div key={key}>
                <div className="mb-1 flex justify-between text-xs"><span className="capitalize text-muted">{key.replace("_", " ")}</span><span>{Math.round(value)}</span></div>
                <ProgressBar value={value} />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-3 rounded-xl border border-warning/20 bg-warning/[0.04] p-4 text-xs leading-relaxed text-muted">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
        AI-generated suggestions must be reviewed by you. CareerPilot does not guarantee ATS performance, interviews or employment.
      </div>
    </div>
  );
}

export function ResumePage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [dragOver, setDragOver] = useState(false);
  const [selectedResume, setSelectedResume] = useState<ResumeRecord | null>(null);
  const [targetOpportunity, setTargetOpportunity] = useState("");
  const [activeAnalysis, setActiveAnalysis] = useState<ResumeAnalysis | null>(null);

  const history = useQuery({ queryKey: ["resume-history"], queryFn: apiClient.resumeHistory });
  const opportunities = useQuery({ queryKey: ["opportunities", "resume-target"], queryFn: () => apiClient.opportunities({ page_size: 50 }) });

  const upload = useMutation({
    mutationFn: (file: File) => apiClient.uploadResume(file),
    onSuccess: (result) => {
      setSelectedResume(result.resume);
      setActiveAnalysis(null);
      toast(`Uploaded ${result.resume.filename}. Run analysis next.`, "success");
      void queryClient.invalidateQueries({ queryKey: ["resume-history"] });
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const analyze = useMutation({
    mutationFn: (resumeId: string) => apiClient.analyzeResume(resumeId, targetOpportunity || undefined),
    onSuccess: (result) => {
      setActiveAnalysis(result.analysis);
      toast(`Analysis complete — score ${result.analysis.score}/100`, "success");
      void queryClient.invalidateQueries({ queryKey: ["resume-history"] });
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiClient.deleteResume(id),
    onSuccess: (_data, id) => {
      if (selectedResume?.id === id) {
        setSelectedResume(null);
        setActiveAnalysis(null);
      }
      toast("Resume deleted", "success");
      void queryClient.invalidateQueries({ queryKey: ["resume-history"] });
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!/\.(pdf|docx)$/i.test(file.name)) {
      toast("Only PDF and DOCX files are accepted", "error");
      return;
    }
    upload.mutate(file);
  };

  return (
    <>
      <PageHeader
        eyebrow="Resume intelligence"
        title="Make your resume recruiter-ready"
        description="Upload a PDF or DOCX, get transparent ATS feedback and tailored suggestions. Your file is stored on the backend; AI analysis is always optional."
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_1.4fr]">
        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <h2 className="font-semibold">Upload a resume</h2>
            <p className="mt-1 text-xs text-muted">PDF or DOCX · up to 8 MB · magic-byte validated</p>
            <div
              role="button"
              tabIndex={0}
              onClick={() => fileRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") fileRef.current?.click();
              }}
              onDragOver={(event) => {
                event.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragOver(false);
                handleFile(event.dataTransfer.files[0]);
              }}
              className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
                dragOver ? "border-primary bg-primary/[0.06]" : "border-white/10 hover:border-primary/40 hover:bg-white/[0.02]"
              }`}
            >
              {upload.isPending ? (
                <Loader2 className="mb-3 h-8 w-8 animate-spin text-primary" />
              ) : (
                <UploadCloud className="mb-3 h-8 w-8 text-primary" />
              )}
              <p className="text-sm font-semibold">{upload.isPending ? "Uploading and extracting…" : "Drop your resume here"}</p>
              <p className="mt-1 text-xs text-muted">or click to browse</p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={(event) => {
                handleFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <p className="mt-3 flex gap-2 text-[11px] leading-relaxed text-muted">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
              Files stay on your backend. When you run AI analysis, extracted text is sent to Gemini only if configured.
            </p>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-semibold"><History className="h-4 w-4 text-primary" /> Resume history</h2>
              {history.data?.items.length ? <Badge>{history.data.items.length}</Badge> : null}
            </div>
            {history.isLoading ? (
              <Spinner label="Loading resumes…" />
            ) : history.isError ? (
              <ErrorState message={errorMessage(history.error)} retry={() => void history.refetch()} />
            ) : !history.data?.items.length ? (
              <p className="mt-4 text-sm text-muted">No resumes uploaded yet.</p>
            ) : (
              <div className="mt-4 space-y-2">
                {history.data.items.map(({ resume, latest_analysis }) => (
                  <div key={resume.id} className={`rounded-xl border p-3 transition ${selectedResume?.id === resume.id ? "border-primary/30 bg-primary/[0.05]" : "border-white/[0.06]"}`}>
                    <div className="flex items-center gap-3">
                      <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => { setSelectedResume(resume); setActiveAnalysis(latest_analysis); }}>
                        <FileText className="h-4 w-4 shrink-0 text-primary" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{resume.filename}</span>
                          <span className="block text-[10px] text-muted">{formatDate(resume.created_at)} · {(resume.file_size / 1024).toFixed(0)} KB</span>
                        </span>
                        {latest_analysis && <Badge tone={latest_analysis.score >= 70 ? "success" : "warning"}>{latest_analysis.score}</Badge>}
                      </button>
                      <button aria-label="Delete resume" onClick={() => remove.mutate(resume.id)} className="rounded-lg p-2 text-muted transition hover:bg-danger/10 hover:text-danger">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {selectedResume && (
            <Card className="p-5 sm:p-6">
              <h2 className="font-semibold">Analyse {selectedResume.filename}</h2>
              <Field label="Target opportunity (optional)" className="mt-4" hint="Tailors missing-skill and alignment feedback.">
                <Select value={targetOpportunity} onChange={(event) => setTargetOpportunity(event.target.value)}>
                  <option value="">General analysis</option>
                  {(opportunities.data?.items || []).map((item) => (
                    <option key={item.id} value={item.id}>{item.title} · {item.organization}</option>
                  ))}
                </Select>
              </Field>
              <Button className="mt-4 w-full" loading={analyze.isPending} onClick={() => analyze.mutate(selectedResume.id)}>
                <WandSparkles className="h-4 w-4" /> Run resume analysis
              </Button>
            </Card>
          )}
        </div>

        <Card className="p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-semibold">Analysis</h2>
              <p className="text-xs text-muted">Actionable, evidence-based feedback</p>
            </div>
            <Badge tone="primary"><Sparkles className="h-3 w-3" /> AI-assisted</Badge>
          </div>
          {analyze.isPending ? (
            <Spinner label="Reading your resume and scoring ATS readiness…" />
          ) : activeAnalysis ? (
            <AnalysisPanel analysis={activeAnalysis} />
          ) : (
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="No analysis selected"
              description="Upload a resume or choose one from history, then run analysis to see your score, strengths, gaps and ATS tips."
            />
          )}
        </Card>
      </div>
    </>
  );
}
