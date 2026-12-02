import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  Check,
  GraduationCap,
  Plus,
  Sparkles,
  Target,
  UserRound,
  X,
} from "lucide-react";
import { apiClient, errorMessage } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { Button, Card, Field, Input, ProgressBar, Select, Textarea, cn } from "@/components/ui";

const onboardingSchema = z.object({
  full_name: z.string().min(2, "Enter your name"),
  phone: z.string().max(30).optional().or(z.literal("")),
  education_qualification: z.string().min(1, "Select your qualification"),
  degree: z.string().max(150).optional().or(z.literal("")),
  specialization: z.string().max(150).optional().or(z.literal("")),
  college_name: z.string().max(200).optional().or(z.literal("")),
  graduation_year: z.coerce.number<number>().min(1950).max(2040),
  cgpa: z.coerce.number<number>().min(0).max(10).optional(),
  backlog_status: z.string().max(100).optional().or(z.literal("")),
  skills: z.array(z.string()).min(1, "Add at least one skill"),
  preferred_roles: z.array(z.string()).min(1, "Add at least one preferred role"),
  preferred_locations: z.array(z.string()),
  work_mode: z.enum(["remote", "hybrid", "onsite"]),
  expected_salary: z.string().max(100).optional().or(z.literal("")),
  government_jobs: z.boolean(),
  banking_jobs: z.boolean(),
  internship_experience: z.string().max(4000).optional().or(z.literal("")),
});

type OnboardingForm = z.infer<typeof onboardingSchema>;

const STEPS = [
  { label: "About you", icon: UserRound },
  { label: "Education", icon: GraduationCap },
  { label: "Skills & goals", icon: Target },
  { label: "Preferences", icon: BriefcaseBusiness },
];

function ChipInput({
  values,
  onChange,
  placeholder,
  suggestions = [],
}: {
  values: string[];
  onChange: (values: string[]) => void;
  placeholder: string;
  suggestions?: string[];
}) {
  const [draft, setDraft] = useState("");
  const add = (value: string) => {
    const clean = value.trim();
    if (clean && !values.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      onChange([...values, clean]);
    }
    setDraft("");
  };
  return (
    <div>
      <div className="flex flex-wrap gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
        {values.map((value) => (
          <span key={value} className="badge border-primary/25 bg-primary/10 text-primary">
            {value}
            <button type="button" aria-label={`Remove ${value}`} onClick={() => onChange(values.filter((item) => item !== value))}>
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              add(draft);
            }
          }}
          onBlur={() => draft && add(draft)}
          placeholder={values.length ? "Add another…" : placeholder}
          className="min-w-[150px] flex-1 bg-transparent py-1 text-sm text-text outline-none placeholder:text-muted/60"
        />
      </div>
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {suggestions
            .filter((item) => !values.some((value) => value.toLowerCase() === item.toLowerCase()))
            .slice(0, 8)
            .map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => add(item)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/[0.07] px-2 py-1 text-[11px] text-muted transition hover:border-primary/30 hover:text-text"
              >
                <Plus className="h-3 w-3" /> {item}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

export function OnboardingPage() {
  const [step, setStep] = useState(0);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { refresh } = useAuth();
  const { toast } = useToast();
  const profile = useQuery({ queryKey: ["profile"], queryFn: apiClient.profile });
  const skillsCatalog = useQuery({ queryKey: ["skills", "catalog"], queryFn: () => apiClient.skills() });

  const form = useForm<OnboardingForm>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      full_name: "",
      phone: "",
      education_qualification: "",
      degree: "",
      specialization: "",
      college_name: "",
      graduation_year: new Date().getFullYear() + 1,
      skills: [],
      preferred_roles: [],
      preferred_locations: [],
      work_mode: "hybrid",
      government_jobs: false,
      banking_jobs: false,
      internship_experience: "",
    },
  });

  const current = profile.data;
  if (current && !form.formState.isDirty && !form.getValues("full_name") && current.full_name) {
    form.reset({
      full_name: current.full_name || "",
      phone: current.phone || "",
      education_qualification: current.education_qualification || "",
      degree: current.degree || "",
      specialization: current.specialization || "",
      college_name: current.college_name || "",
      graduation_year: current.graduation_year || new Date().getFullYear() + 1,
      cgpa: current.cgpa || undefined,
      skills: current.skills || [],
      preferred_roles: current.preferred_roles || [],
      preferred_locations: current.preferred_locations || [],
      work_mode: (current.work_mode as OnboardingForm["work_mode"]) || "hybrid",
      government_jobs: current.government_jobs,
      banking_jobs: current.banking_jobs,
      internship_experience: current.internship_experience || "",
    });
  }

  const save = useMutation({
    mutationFn: async (payload: OnboardingForm) => {
      const cleaned = Object.fromEntries(
        Object.entries(payload).map(([key, value]) => [key, value === "" ? undefined : value]),
      );
      return apiClient.updateProfile({ ...cleaned, onboarding_completed: true } as Partial<ReturnType<typeof apiClient.profile> extends Promise<infer T> ? T : never>);
    },
    onSuccess: async () => {
      await refresh();
      await queryClient.invalidateQueries();
      toast("Profile ready — welcome to CareerPilot AI", "success");
      navigate("/dashboard", { replace: true });
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const next = async () => {
    const fieldsByStep: Array<Array<keyof OnboardingForm>> = [
      ["full_name", "phone"],
      ["education_qualification", "graduation_year", "cgpa"],
      ["skills", "preferred_roles"],
      [],
    ];
    const valid = await form.trigger(fieldsByStep[step]);
    if (!valid) {
      toast("Please complete the highlighted fields", "error");
      return;
    }
    if (step < STEPS.length - 1) setStep(step + 1);
    else await save.mutateAsync(form.getValues());
  };

  const suggestions = (skillsCatalog.data?.catalog || []).slice(0, 30).map((item) => item.name);

  return (
    <div className="min-h-screen bg-ink bg-hero-glow px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary shadow-glow">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="font-display font-bold">CareerPilot <span className="text-primary">AI</span></p>
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted">Profile setup</p>
          </div>
        </div>

        <Card className="p-6 sm:p-8">
          <div className="mb-8">
            <div className="mb-3 flex items-center justify-between text-xs text-muted">
              <span>Step {step + 1} of {STEPS.length}</span>
              <span>{Math.round(((step + 1) / STEPS.length) * 100)}%</span>
            </div>
            <ProgressBar value={((step + 1) / STEPS.length) * 100} />
            <div className="mt-5 flex flex-wrap gap-2">
              {STEPS.map((item, index) => (
                <div
                  key={item.label}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs",
                    index === step
                      ? "border-primary/30 bg-primary/10 text-text"
                      : index < step
                        ? "border-success/20 bg-success/5 text-success"
                        : "border-white/[0.06] text-muted/60",
                  )}
                >
                  <item.icon className="h-3.5 w-3.5" />
                  {item.label}
                  {index < step && <Check className="h-3 w-3" />}
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={(event) => event.preventDefault()}>
            {step === 0 && (
              <div className="space-y-5">
                <h2 className="text-xl font-bold">Let's start with the basics</h2>
                <p className="text-sm text-muted">This information stays private and powers personalised matching.</p>
                <Field label="Full name" hint={form.formState.errors.full_name?.message}>
                  <Input {...form.register("full_name")} placeholder="Your full name" autoFocus />
                </Field>
                <Field label="Phone (optional)">
                  <Input {...form.register("phone")} placeholder="+91 98765 43210" />
                </Field>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                <h2 className="text-xl font-bold">Your education</h2>
                <p className="text-sm text-muted">Qualification and graduation year are required for honest eligibility checks.</p>
                <Field label="Highest qualification" hint={form.formState.errors.education_qualification?.message}>
                  <Select {...form.register("education_qualification")} defaultValue="">
                    <option value="">Select qualification</option>
                    <option>High School</option>
                    <option>Diploma</option>
                    <option>Bachelor's degree</option>
                    <option>Master's degree</option>
                    <option>PhD / Doctorate</option>
                    <option>Other</option>
                  </Select>
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Degree / course">
                    <Input {...form.register("degree")} placeholder="B.Tech, BCA, B.Com…" />
                  </Field>
                  <Field label="Specialization">
                    <Input {...form.register("specialization")} placeholder="Computer Science" />
                  </Field>
                  <Field label="College / university">
                    <Input {...form.register("college_name")} placeholder="Your institution" />
                  </Field>
                  <Field label="Graduation year" hint={form.formState.errors.graduation_year?.message}>
                    <Input {...form.register("graduation_year")} type="number" min={1950} max={2040} />
                  </Field>
                  <Field label="CGPA (optional)">
                    <Input {...form.register("cgpa")} type="number" step="0.01" min={0} max={10} placeholder="7.5" />
                  </Field>
                  <Field label="Backlog status (optional)">
                    <Input {...form.register("backlog_status")} placeholder="None / 1 active" />
                  </Field>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <h2 className="text-xl font-bold">Skills & career goals</h2>
                <p className="text-sm text-muted">Press Enter after each entry. These fields drive relevance scores.</p>
                <Field label="Your skills" hint={form.formState.errors.skills?.message}>
                  <ChipInput values={form.watch("skills")} onChange={(values) => form.setValue("skills", values, { shouldValidate: true })} placeholder="e.g. Python, SQL" suggestions={suggestions} />
                </Field>
                <Field label="Preferred roles" hint={form.formState.errors.preferred_roles?.message}>
                  <ChipInput
                    values={form.watch("preferred_roles")}
                    onChange={(values) => form.setValue("preferred_roles", values, { shouldValidate: true })}
                    placeholder="e.g. Data Analyst"
                    suggestions={["Data Analyst", "Software Engineer", "Frontend Developer", "Business Analyst", "Intern", "Government Officer", "Bank Officer"]}
                  />
                </Field>
                <Field label="Internship / project experience (optional)">
                  <Textarea {...form.register("internship_experience")} placeholder="Briefly describe relevant experience…" />
                </Field>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <h2 className="text-xl font-bold">Preferences</h2>
                <p className="text-sm text-muted">Used only for ranking. You can change these later in Settings.</p>
                <Field label="Preferred locations">
                  <ChipInput
                    values={form.watch("preferred_locations")}
                    onChange={(values) => form.setValue("preferred_locations", values)}
                    placeholder="e.g. Hyderabad"
                    suggestions={["Remote", "Hyderabad", "Bengaluru", "Mumbai", "Delhi", "Pune"]}
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Work mode">
                    <Select {...form.register("work_mode")}>
                      <option value="remote">Remote</option>
                      <option value="hybrid">Hybrid</option>
                      <option value="onsite">On-site</option>
                    </Select>
                  </Field>
                  <Field label="Expected salary (optional)">
                    <Input {...form.register("expected_salary")} placeholder="₹6–9 LPA" />
                  </Field>
                </div>
                <div className="flex flex-wrap gap-5">
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
                    <input type="checkbox" {...form.register("government_jobs")} className="h-4 w-4 accent-[#7788FF]" />
                    Interested in government opportunities
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
                    <input type="checkbox" {...form.register("banking_jobs")} className="h-4 w-4 accent-[#7788FF]" />
                    Interested in banking opportunities
                  </label>
                </div>
                <div className="rounded-xl border border-primary/20 bg-primary/[0.05] p-4 text-sm text-muted">
                  <p className="font-semibold text-text">A note on honesty</p>
                  <p className="mt-1 leading-relaxed">
                    Eligibility is inferred from the profile details you provide and the official notification text.
                    Always confirm every criterion on the official source before applying.
                  </p>
                </div>
              </div>
            )}

            <div className="mt-8 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-6">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setStep((value) => Math.max(0, value - 1))}
                disabled={step === 0 || save.isPending}
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
              <Button type="button" onClick={() => void next()} loading={save.isPending}>
                {step === STEPS.length - 1 ? "Finish setup" : "Continue"}
                {step < STEPS.length - 1 && <ArrowRight className="h-4 w-4" />}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
