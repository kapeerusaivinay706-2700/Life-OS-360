export type NavSectionId =
  | 'dashboard'
  | 'aria'
  | 'life'
  | 'health'
  | 'education'
  | 'gate'
  | 'career'
  | 'skills'
  | 'finance'
  | 'growth'
  | 'projects'
  | 'automation'
  | 'settings';

export type AriaState =
  | 'offline'
  | 'ready'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'error';

export type AriaAvatarMode = '3d' | 'portrait';

export type SupportedLanguage = 'en-IN' | 'te-IN';

export type AutomationPlanStatus =
  | 'planned'
  | 'awaiting_approval'
  | 'running'
  | 'completed_verified'
  | 'failed'
  | 'cancelled';

export type AllowlistedActionType =
  | 'create_folder'
  | 'create_note'
  | 'organize_notes'
  | 'list_files'
  | 'add_task'
  | 'add_reminder'
  | 'delete_item';

export interface AutomationStep {
  id: string;
  action: AllowlistedActionType;
  label: string;
  targetPath?: string;
  content?: string;
  metadata?: Record<string, string>;
  requiresApproval: boolean;
  riskLevel: 'low' | 'medium' | 'high';
  status: AutomationPlanStatus;
  verificationDetail?: string;
  error?: string;
}

export interface AutomationPlan {
  id: string;
  command: string;
  intent: string;
  summary: string;
  createdAt: string;
  status: AutomationPlanStatus;
  steps: AutomationStep[];
}

export interface ExecutionLog {
  id: string;
  planId: string;
  command: string;
  action: AllowlistedActionType;
  target?: string;
  status: AutomationPlanStatus;
  verified: boolean;
  detail: string;
  timestamp: string;
}

export interface SandboxFileItem {
  name: string;
  relativePath: string;
  type: 'folder' | 'file';
  size: number;
  modifiedAt: string;
}

export interface AriaMessage {
  id: string;
  role: 'user' | 'aria';
  text: string;
  language: 'en' | 'te';
  timestamp: string;
  inputMode?: 'text' | 'voice' | 'file';
  engine?: string;
  intent?: string;
  planId?: string;
}

export interface LifeTask {
  id: string;
  title: string;
  category: 'Study' | 'Health' | 'Career' | 'Personal' | 'Project';
  priority: 'high' | 'medium' | 'low';
  dueDate: string;
  completed: boolean;
  horizon: 'daily' | 'weekly' | 'monthly';
}

export interface HabitItem {
  id: string;
  name: string;
  category: string;
  targetDays: number;
  streak: number;
  completedToday: boolean;
}

export interface GoalItem {
  id: string;
  title: string;
  area: string;
  progress: number;
  targetDate: string;
}

export interface ReminderItem {
  id: string;
  title: string;
  time: string;
  category: 'Task' | 'Study' | 'Habit' | 'Health';
  enabled: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  type: 'Class' | 'Exam' | 'Workout' | 'Deadline' | 'Review';
}

export interface HealthRoutine {
  id: string;
  title: string;
  category:
    | 'Workout'
    | 'Yoga'
    | 'Mobility'
    | 'Skincare'
    | 'Dental'
    | 'Eye & Ear'
    | 'Speech & Voice';
  schedule: string;
  durationMin: number;
  completedToday: boolean;
}

export interface NutritionLog {
  id: string;
  meal: string;
  calories: number;
  proteinGrams: number;
  time: string;
}

export interface HealthState {
  waterMl: number;
  waterGoalMl: number;
  sleepHours: number;
  sleepGoalHours: number;
  strengthScore: number;
  staminaScore: number;
  fitnessGoal: string;
  routines: HealthRoutine[];
  nutritionLogs: NutritionLog[];
}

export interface StudyUnit {
  id: string;
  title: string;
  topics: string[];
  completed: boolean;
}

export interface SemesterCourse {
  id: string;
  code: string;
  name: string;
  credits: number;
  units: StudyUnit[];
  linkedGateTopic?: string;
}

export interface StudyNote {
  id: string;
  courseId: string;
  title: string;
  content: string;
  sourceName: string;
  updatedAt: string;
}

export interface AssignmentItem {
  id: string;
  courseId: string;
  title: string;
  kind: 'Assignment' | 'Lab' | 'Exam';
  dueDate: string;
  status: 'pending' | 'in_progress' | 'submitted';
}

export interface QuizQuestion {
  id: string;
  courseId: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface EducationState {
  currentSemester: string;
  program: string;
  courses: SemesterCourse[];
  notes: StudyNote[];
  assignments: AssignmentItem[];
  quizzes: QuizQuestion[];
}

export interface GateTopic {
  id: string;
  subject: string;
  topic: string;
  mastery: number;
  pyqSolved: number;
  linkedCourse?: string;
  needsRevision: boolean;
}

export interface GateFormula {
  id: string;
  subject: string;
  title: string;
  expression: string;
  note: string;
}

export interface GateMockTest {
  id: string;
  name: string;
  date: string;
  score: number;
  maxScore: number;
  accuracyPct: number;
}

export interface GateState {
  targetExam: string;
  topics: GateTopic[];
  formulas: GateFormula[];
  mockTests: GateMockTest[];
}

export interface SkillTrack {
  id: string;
  name: string;
  group: 'Languages' | 'CS Core' | 'AI & ML' | 'Tooling';
  proficiency: number;
  targetHours: number;
  loggedHours: number;
  nextMilestone: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  domain: string;
  techStack: string[];
  status: 'planning' | 'active' | 'completed';
  progress: number;
  repoUrl: string;
  milestones: { id: string; title: string; done: boolean }[];
}

export interface OpportunityItem {
  id: string;
  title: string;
  org: string;
  kind: 'Internship' | 'Hackathon';
  deadline: string;
  status: 'Researching' | 'Applied' | 'Shortlisted' | 'Submitted';
}

export interface CareerState {
  resumeHeadline: string;
  portfolioUrl: string;
  githubHandle: string;
  skills: SkillTrack[];
  projects: ProjectItem[];
  opportunities: OpportunityItem[];
  interviewTopics: { id: string; topic: string; confidence: number }[];
}

export interface FinanceTransaction {
  id: string;
  title: string;
  amount: number;
  type: 'income' | 'expense';
  category: 'Education' | 'Food' | 'Tech' | 'Transport' | 'Allowance' | 'Freelance' | 'Other';
  date: string;
}

export interface SavingsGoal {
  id: string;
  title: string;
  saved: number;
  target: number;
}

export interface FinanceState {
  monthlyBudget: number;
  transactions: FinanceTransaction[];
  savingsGoals: SavingsGoal[];
}

export interface GrowthEntry {
  id: string;
  title: string;
  kind: 'Journal' | 'English' | 'Telugu' | 'Reading' | 'Video' | 'GK';
  content: string;
  date: string;
}

export interface GrowthState {
  disciplineScore: number;
  readingBook: string;
  readingProgressPct: number;
  entries: GrowthEntry[];
}

export interface InAppNotification {
  id: string;
  title: string;
  message: string;
  category: 'Task' | 'Study' | 'Health' | 'Automation' | 'System';
  timestamp: string;
  read: boolean;
}

export interface UserSettings {
  userName: string;
  todayFocus: string;
  preferredLanguage: SupportedLanguage;
  voiceOutputEnabled: boolean;
  browserNotificationsEnabled: boolean;
  ollamaEndpoint: string;
  ollamaModel: string;
  avatarMode: AriaAvatarMode;
  pomodoroSessionsCompleted?: number;
  onboardingCompleted?: boolean;
}

export interface LifeOSState {
  version: number;
  lastUpdated: string;
  settings: UserSettings;
  memories: string[];
  conversations: AriaMessage[];
  tasks: LifeTask[];
  habits: HabitItem[];
  goals: GoalItem[];
  reminders: ReminderItem[];
  calendar: CalendarEvent[];
  reflections: { id: string; date: string; summary: string; mood: string }[];
  health: HealthState;
  education: EducationState;
  gate: GateState;
  career: CareerState;
  finance: FinanceState;
  growth: GrowthState;
  automationPlans: AutomationPlan[];
  executionLogs: ExecutionLog[];
  notifications: InAppNotification[];
}

export interface AIEngineStatus {
  ollamaReachable: boolean;
  ollamaModelAvailable: boolean;
  ollamaEndpoint: string;
  ollamaModel: string;
  geminiConfigured: boolean;
  activeEngine: 'ollama' | 'gemini' | 'offline';
}
